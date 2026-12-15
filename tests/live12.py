import subprocess,sys,time,urllib.request,socket
from pathlib import Path
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:18847'
with socket.socket() as sock:
 assert sock.connect_ex(('127.0.0.1',18847))!=0
program=[sys.argv[1]] if len(sys.argv)>1 else [sys.executable,'launcher.pyw']
proc=subprocess.Popen(program+['--no-browser','--test-port'],creationflags=subprocess.CREATE_NO_WINDOW)
try:
 for _ in range(50):
  try:
   assert urllib.request.urlopen(url+'/alive').read().endswith(b'1.2.1');break
  except OSError:time.sleep(.25)
 else:raise RuntimeError('startup failed')
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',headless=True,args=['--enable-unsafe-swiftshader'])
  p=b.new_page(locale='ja-JP',viewport={'width':1440,'height':960})
  p.set_default_timeout(15000)
  p.on('pageerror',lambda e:print('Page error',e))
  p.on('console',lambda m:print(m.text[:180]) if m.type in ['error','warning'] and 'WebGL' not in m.text else None)
  p.goto(url)
  p.fill('#search','オロールダブレット')
  p.wait_for_selector('#results canvas')
  p.locator('.result').first.click()
  p.wait_for_selector('#viewport[data-pose]:not([data-meshes="0"])')
  p.wait_for_selector('.result[title*="3D："]')
  print('Aurore',p.locator('.result').first.get_attribute('title'),flush=True)
  assert '3D：桃' in p.locator('.result').first.get_attribute('title')
  p.select_option('#match',index=2)
  p.click('#palette [aria-label="桃"]')
  assert p.locator('.result').count()==1
  p.click('#reset-colors')
  p.click('#save')
  p.click('#settings-toggle')
  with p.expect_download() as download:
   p.click('#export-presets')
  p.evaluate("localStorage.removeItem('ffxi-fitting-presets-v1')")
  p.set_input_files('#outfit-file',str(download.value.path()))
  p.wait_for_function("document.querySelector('#transfer-result').textContent.includes('1件')")
  p.click('#equipment-refresh')
  p.wait_for_selector('#equipment-refresh:enabled',timeout=60000)
  print(p.inner_text('#equipment-status'),flush=True)
  assert '今回追加' in p.inner_text('#equipment-status')
  assert p.locator('#palette button').count()==15
  assert p.locator('#unresolved-list').text_content()
  p.click('#equipment-refresh')
  p.wait_for_selector('#equipment-refresh:enabled',timeout=60000)
  assert '今回追加 0' in p.inner_text('#equipment-status')
  p.click('#settings-toggle')
  p.click('#language')
  p.click('#settings-toggle')
  print(p.inner_text('#equipment-status'))
  p.reload()
  p.wait_for_selector('#results canvas')
  p.click('#settings-toggle')
  print('cached',p.inner_text('#equipment-status'))
  assert 'Last scan' in p.inner_text('#equipment-status')
  p.click('#settings-toggle')
  p.click('.preset-load')
  assert p.input_value('#slot-3')=='13760'
  p.evaluate("""()=>{let key=Object.keys(localStorage).find(k=>k.startsWith('ffxi-equipment-'));
    let data=JSON.parse(localStorage[key]);data.stamp='simulated older version';localStorage[key]=JSON.stringify(data)}""")
  p.reload()
  p.wait_for_selector('#settings-toggle.changed')
  p.click('#settings-toggle')
  assert 'Game data changed' in p.inner_text('#equipment-status')
  p.route('**/api/table/1',lambda route:route.fulfill(status=200,body=b'broken'))
  p.click('#equipment-refresh')
  p.wait_for_selector('#equipment-refresh:enabled',timeout=60000)
  assert 'Update failed' in p.inner_text('#equipment-status')
  assert p.evaluate("()=>Object.entries(localStorage).some(([k,v])=>k.startsWith('ffxi-equipment-')&&JSON.parse(v).stamp==='simulated older version')")
  p.unroute('**/api/table/1')
  p.click('#equipment-refresh')
  p.wait_for_selector('#equipment-refresh:enabled',timeout=60000)
  assert 'No table changes' in p.inner_text('#equipment-status')
  p.click('#settings-toggle')
  p.click('#language')
  p.fill('#search','オロールダブレット')
  for race in [7,2,3,4,5,6,8,1]:
   p.select_option('#race',str(race))
   p.wait_for_selector('.result[title*="3D："]')
   title=p.locator('.result').first.get_attribute('title')
   print(race,title,flush=True)
   assert '3D：桃' in title
  assert p.evaluate('document.documentElement.scrollHeight<=innerHeight')
  p.click('.preset-load')
  p.fill('#search','ＡＵベレー')
  row=p.locator('.result').first
  row.click()
  assert p.input_value('#slot-2')=='26712' and p.input_value('#slot-3')=='13760'
  row.click()
  assert not p.input_value('#slot-2') and p.input_value('#slot-3')=='13760'
  for width in [960,1440]:
   p.set_viewport_size({'width':width,'height':900})
   for i in range(2):
    assert p.evaluate('''()=>{const s=document.querySelector('#settings-toggle');s.classList.add('changed');
      return s.scrollWidth<=s.clientWidth && s.offsetHeight<=document.querySelector('#stop').offsetHeight+1}''')
    p.click('#settings-toggle')
  p.click('#stop')
  p.wait_for_selector('#closed-room:modal')
  proc.wait(timeout=10)
  assert '試着室を終了しました' in p.inner_text('#closed-room')
  b.close()
finally:
 if proc.poll() is None:
  urllib.request.urlopen(urllib.request.Request(url+'/stop',method='POST',headers={'Origin':url})).close()
 proc.wait(timeout=10)


