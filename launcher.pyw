"""Loopback-only host; catalog-allowlisted game DAT reads, never game writes."""
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
import threading, time, urllib.request, webbrowser, sys, os, json, secrets, hmac
from urllib.parse import urlsplit, unquote

ROOT = Path(sys.executable if getattr(sys,'frozen',False) else __file__).resolve().parent / 'web'
HOST, PORT = '127.0.0.1', (18847 if '--test-port' in sys.argv else 18761)
ORIGIN = f'http://{HOST}:{PORT}'
VERSION = b'FFXI-FITTING-ROOM-1.0.0'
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

CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"
# Snapshot allowlist: never turn an arbitrary URL into a filesystem path.
FILES = {}
for file in ROOT.rglob('*'):
    if file.is_file() and file.suffix in ('.html', '.js', '.css', '.png'):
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
            if self.path == '/api/icons':
                try: icons = equipment_icons()
                except OSError: return self.reply(404)
                return self.reply(200, icons, 'application/octet-stream')
            if self.path == '/api/status':
                return self.reply(200, json.dumps({'available': GAME is not None, 'path': str(GAME) if GAME else None}, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8')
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
        mime = {'.png':'image/png','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}[file.suffix]
        self.reply(200, file.read_bytes(), mime)
    def do_POST(self):
        if not self.valid() or self.headers.get('Origin') != ORIGIN: return self.reply(403)
        if self.path != '/stop': return self.reply(405)
        self.reply(200, b'stopped')
        threading.Thread(target=self.server.shutdown, daemon=True).start()

def main():
    try:
        server = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError:
        if '--test-port' in sys.argv: raise
        try:
            with urllib.request.urlopen(ORIGIN+'/alive', timeout=2) as response:
                existing = response.read()
                if existing not in (b'FFXI-FITTING-ROOM-0.1', b'FFXI-FITTING-ROOM-0.2', b'FFXI-FITTING-ROOM-0.3', b'FFXI-FITTING-ROOM-0.4', b'FFXI-FITTING-ROOM-0.5', VERSION): raise RuntimeError()
            if existing != VERSION:
                request = urllib.request.Request(ORIGIN+'/stop', method='POST', headers={'Origin': ORIGIN})
                urllib.request.urlopen(request, timeout=2).close()
                time.sleep(0.7)
                return main()
            webbrowser.open(ORIGIN)
            return
        except Exception:
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, 'Port 18761 is in use. ポート18761が使用中です。既存の試着室を終了してから再度開いてください。', 'FFXI 試着室', 0)
            return
    def expire():
        while True:
            time.sleep(30)
            if time.monotonic()-last_access > 300:
                server.shutdown()
                return
    threading.Thread(target=expire, daemon=True).start()
    if '--no-browser' not in sys.argv: webbrowser.open(ORIGIN)
    try: server.serve_forever(poll_interval=0.3)
    finally: server.server_close()

if __name__ == '__main__': main()
