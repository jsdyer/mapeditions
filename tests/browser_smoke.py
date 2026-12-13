"""Verify both the generated app and its embedded images without contacting OCUL."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
screens = root/'browser-checks'
screens.mkdir(exist_ok=True)
server = ThreadingHTTPServer(('127.0.0.1',0), partial(SimpleHTTPRequestHandler, directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
base = os.environ.get('EDITION_URL', f'http://127.0.0.1:{server.server_port}/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('EDITION_CHROME'),
        proxy={'server':os.environ['HTTPS_PROXY']} if base.startswith('https') and os.environ.get('HTTPS_PROXY') else None)
    for w in (1250,365):
        p = browser.new_page(viewport={'width':w,'height':880},ignore_https_errors=True)
        if base.startswith('https'):
            p.route('**/*',lambda r:r.continue_() if r.request.method=='GET' and r.request.url.startswith('https://coolcode.ca/') else r.abort())
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(65000)
        p.goto(base,wait_until='domcontentloaded')
        p.wait_for_selector('#right img')
        assert p.locator('#place').inner_text()=='Toronto'
        assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
        p.screenshot(path=screens/f'home-{w}.png')
        p.locator('#stage').scroll_into_view_if_needed()
        p.screenshot(path=screens/f'viewer-{w}.png')
        p.locator('#split').press('ArrowRight')
        assert p.locator('#split').input_value()=='51'
        p.click('#more')
        p.locator('#stage').press('ArrowRight')
        p.click('#fit')
        p.click('#reset')
        p.click('#tours button:text("Niagara")')
        p.wait_for_selector('#right img')
        assert p.locator('#place').inner_text()=='Niagara'
        a=p.url
        p.reload(wait_until='domcontentloaded')
        p.wait_for_selector('#right img')
        assert p.url==a
        p.fill('#q','Barrie')
        assert p.locator('#place').inner_text()=='Barrie'
        assert p.locator('#load').is_visible()
        assert p.locator('#links a').count()==2
        p.fill('#q','missing example <>')
        assert p.locator('#empty').is_visible()
        p.click('#clear')
        p.click('#tours button:text("Waterloo")')
        p.wait_for_selector('#right img')
        assert p.locator('#a').input_value().endswith('1969TIFF')
        assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
        assert not errors,errors
        print('Passed',base,w,flush=True)
        p.close()
    browser.close()
server.shutdown()
