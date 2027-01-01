"""Loopback-only host; catalog-allowlisted game DAT reads, never game writes."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
import subprocess, ctypes
import threading, time, urllib.request, webbrowser, sys, os, json, secrets, hmac
from urllib.parse import urlsplit, unquote

ROOT = Path(sys.executable if getattr(sys,'frozen',False) else __file__).resolve().parent / 'web'
HOST, PORT = '127.0.0.1', (18847 if '--test-port' in sys.argv else 18761)
ORIGIN = f'http://{HOST}:{PORT}'
VERSION = b'FFXI-FITTING-ROOM-1.4.0'
TOKEN = secrets.token_urlsafe(32)
ALLOWED_DATS = frozenset(json.loads((ROOT.parent / 'allowed-dats.json').read_text(encoding='utf-8')))
MAX_DAT_BYTES = 16 * 1024 * 1024

def find_game():
    candidates = []
    config = ROOT.parent / 'local-settings.json'
    if config.is_file():
        try: candidates.append(Path(json.loads(config.read_text(encoding='utf-8'))['game_path']))
        except (ValueError, KeyError, TypeError): pass
    try:
        import winreg
        for key in (r'SOFTWARE\WOW6432Node\PlayOnline\InstallFolder', r'SOFTWARE\PlayOnline\InstallFolder', r'SOFTWARE\WOW6432Node\PlayOnlineUS\InstallFolder'):
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, key) as handle:
                    candidates.append(Path(winreg.QueryValueEx(handle, '0001')[0]))
            except OSError: pass
    except ImportError: pass
    candidates.append(Path(os.environ.get('ProgramFiles(x86)', r'C:\Program Files (x86)')) / 'PlayOnline/SquareEnix/FINAL FANTASY XI')
    for path in candidates:
        if path.is_absolute() and (path / 'ROM').is_dir() and (path / 'FTABLE.DAT').is_file(): return path.resolve()
    return None

GAME = find_game()

def read_game_dat(relative):
    # Both a fixed catalog allowlist and canonical-root containment are required.
    if GAME is None or relative not in ALLOWED_DATS: raise FileNotFoundError()
    file = (GAME / relative).resolve()
    if not file.is_relative_to(GAME) or not file.is_file(): raise FileNotFoundError()
    with file.open('rb') as stream:
        data = stream.read(MAX_DAT_BYTES + 1)
    if len(data) > MAX_DAT_BYTES: raise ValueError('DAT too large')
    return data
TABLES = ('ROM/0/7.DAT','ROM/118/109.DAT','ROM/0/6.DAT','ROM/118/108.DAT',
          'ROM/286/72.DAT','ROM/286/73.DAT')
def game_file(name):
    if not GAME: raise FileNotFoundError()
    path = (GAME / name).resolve()
    if not path.is_relative_to(GAME) or not path.is_file(): raise FileNotFoundError()
    return path

def signature():
    result = []
    for name in (*TABLES, 'FTABLE.DAT', 'VTABLE.DAT'):
        try:
            st = game_file(name).stat()
            result.append(f'{st.st_size}-{st.st_mtime_ns}')
        except OSError:
            result.append('-')
    return ':'.join(result)

def equipment_table(index):
    # Only expose fixed-size item headers, short names and icon references.
    count = (6144,6656,5632)[index//2]
    with game_file(TABLES[index]).open('rb') as stream:
        raw = stream.read(count * 5120 + 1)
    if len(raw)!=count * 5120: raise ValueError('Unsupported item table size')
    return b''.join(raw[i:i+192]+raw[i+653:i+661] for i in range(0,len(raw),5120))

def revisions():
    # A directory listing is cheaper than 23,000 individual stat calls.
    folders = {}
    for name in ALLOWED_DATS:
        folder, file = name.rsplit('/',1)
        folders.setdefault(folder,{})[file.lower()] = name
    out = {}
    for folder, names in folders.items():
        directory = (GAME/folder).resolve()
        if not directory.is_relative_to(GAME): raise ValueError()
        if not directory.is_dir(): continue
        with os.scandir(directory) as entries:
            for entry in entries:
                name = names.get(entry.name.lower())
                if name and entry.is_file(follow_symlinks=False):
                    st = entry.stat(follow_symlinks=False)
                    out[name] = f'{st.st_size}-{st.st_mtime_ns}'
    if not out: raise ValueError()
    return out

def equipment_icons():
    # Fixed item tables only. Send ID, BGRA palette and indexed pixels.
    if not GAME:
        raise FileNotFoundError()
    decode = bytes(((i >> 5) | (i << 3)) & 255 for i in range(256))
    result = bytearray()
    for name, first, count in [('ROM/0/7.DAT',10240,6144), ('ROM/0/6.DAT',16384,6656),
                               ('ROM/286/72.DAT',23040,5632)]:
        path = (GAME / name).resolve()
        if not path.is_relative_to(GAME) or not path.is_file():
            continue
        with path.open('rb') as stream:
            for expected in range(first, first + count):
                record = stream.read(5120)
                if len(record) != 5120:
                    break
                data = record[:2749].translate(decode)
                if (int.from_bytes(data[:4], 'little') == expected and
                        data[661:677] == bytes.fromhex('28000000200000002000000001000800')):
                    result.extend(data[:2])
                    result.extend(data[701:])
    if not result:
        raise FileNotFoundError()
    return result

CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"
# Snapshot allowlist: never turn an arbitrary URL into a filesystem path.
FILES = {}
for file in ROOT.rglob('*'):
    if file.is_file() and file.suffix in ('.html', '.js', '.mjs', '.css', '.png', '.wasm', '.onnx'):
        resolved = file.resolve()
        if resolved.is_relative_to(ROOT.resolve()):
            FILES['/' + file.relative_to(ROOT).as_posix()] = resolved
last_access = time.monotonic()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def valid(self):
        return (self.headers.get('Host') == f'{HOST}:{PORT}'
                and self.headers.get('Origin', ORIGIN) == ORIGIN
                and self.headers.get('Sec-Fetch-Site', 'none') in ('none', 'same-origin'))
    def reply(self, code, body=b'', content_type='text/plain; charset=utf-8'):
        self.send_response(code)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Content-Security-Policy', CSP)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try: self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError): pass
    def do_GET(self):
        global last_access
        if not self.valid(): return self.reply(403)
        if self.path == '/alive':
            last_access = time.monotonic()
            return self.reply(200, VERSION)
        if self.path == '/session.js':
            return self.reply(200, ('export const token='+json.dumps(TOKEN)+';').encode(), 'text/javascript; charset=utf-8')
        if self.path.startswith('/api/'):
            if not hmac.compare_digest(self.headers.get('X-Fitting-Token', ''), TOKEN): return self.reply(403)
            if self.path == '/api/revisions' and GAME:
                try: data = json.dumps(revisions()).encode()
                except (OSError, ValueError): return self.reply(409)
                return self.reply(200, data, 'application/json')
            if self.path in {f'/api/table/{i}' for i in range(len(TABLES))}:
                try: data = equipment_table(int(self.path[-1]))
                except (OSError, ValueError): return self.reply(409)
                return self.reply(200, data, 'application/octet-stream')
            if self.path == '/api/icons':
                try: icons = equipment_icons()
                except OSError: return self.reply(404)
                return self.reply(200, icons, 'application/octet-stream')
            if self.path == '/api/status':
                return self.reply(200, json.dumps({'signature': signature(), 'available': GAME is not None, 'path': str(GAME) if GAME else None}, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8')
            url = urlsplit(self.path)
            if url.query or url.fragment or not url.path.startswith('/api/dat/'): return self.reply(404)
            relative = unquote(url.path[len('/api/dat/'):])
            try: data = read_game_dat(relative)
            except (OSError, ValueError): return self.reply(404)
            last_access = time.monotonic()
            return self.reply(200, data, 'application/octet-stream')
        route = '/index.html' if self.path == '/' else self.path
        file = FILES.get(route)
        if not file: return self.reply(404)
        last_access = time.monotonic()
        mime = {
            '.png': 'image/png',
            '.html': 'text/html; charset=utf-8',
            '.js': 'text/javascript; charset=utf-8',
            '.mjs': 'text/javascript; charset=utf-8',
            '.css': 'text/css; charset=utf-8',
            '.wasm': 'application/wasm',
            '.onnx': 'application/octet-stream',
        }[file.suffix]
        self.reply(200, file.read_bytes(), mime)
    def do_POST(self):
        if not self.valid() or self.headers.get('Origin') != ORIGIN: return self.reply(403)
        if self.path != '/stop': return self.reply(405)
        self.reply(200, b'stopped')
        threading.Thread(target=self.server.shutdown, daemon=True).start()

def message(text):
    ctypes.windll.user32.MessageBoxW(0, text, 'FFXI Vana Fitting Room', 0x40)

def main():
    test = '--test-port' in sys.argv
    desktop = '--browser' not in sys.argv and '--no-browser' not in sys.argv
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        if test: raise
        message('Close any other fitting room first. ほかの試着室を終了してから開いてください。')
        return 1

    def expire():
        while True:
            time.sleep(30)
            if time.monotonic()-last_access > 300:
                server.shutdown()
                return
    try:
        if not desktop:
            threading.Thread(target=expire, daemon=True).start()
            if '--browser' in sys.argv: webbrowser.open(ORIGIN)
            server.serve_forever(poll_interval=0.2)
            return 0
        worker = threading.Thread(target=server.serve_forever, args=(0.1,), daemon=True)
        worker.start()
        try:
            window = subprocess.Popen([str(ROOT.parent/'desktop'/'RoomWindow.exe'),
                                       str(os.getpid()), 'test' if test else 'app'])
            while worker.is_alive() and window.poll() is None:
                worker.join(0.15)
            if not worker.is_alive(): return 0
            status = window.returncode
        except OSError:
            status = 2
        finally:
            if worker.is_alive(): server.shutdown()
        if status and not test:
            message('Check WebView2 Runtime and the desktop folder. WebView2 ランタイムと desktop フォルダーをご確認ください。')
        return status
    finally:
        server.server_close()

if __name__ == '__main__': sys.exit(main())
