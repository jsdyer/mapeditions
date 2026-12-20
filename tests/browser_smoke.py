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
        if w == 365:
            assert not p.is_visible('#options')
            p.click('#filter')
            assert p.is_visible('#sheet') and p.is_visible('#scope')
            p.click('#filter')
        p.locator('#stage').scroll_into_view_if_needed()
        p.screenshot(path=screens/f'viewer-{w}.png')
        p.locator('#split').press('ArrowRight')
        assert p.locator('#split').input_value()=='51'
        p.click('#more')
        p.locator('#stage').press('ArrowRight')
        # Section links and expanding the map keep the selected view.
        view = p.url
        p.click('a[href="#sources"]')
        assert p.url == view and p.locator('#sources').evaluate('el => el === document.activeElement')
        p.click('a[href="#viewer"]')
        # The enlarged stage should grow in both dimensions.
        old_height = p.locator('#stage').bounding_box()['height']
        p.click('#expand')
        assert p.locator('#expanded #stage').is_visible()
        assert p.locator('#stage').bounding_box()['height'] > old_height
        assert p.url == view and p.locator('#split').input_value() == '51'
        assert p.evaluate('document.querySelector("#expanded").scrollWidth<=innerWidth')
        p.locator('#split').press('ArrowLeft')
        p.keyboard.press('Escape')
        p.wait_for_selector('#viewer #stage')
        assert p.locator('#split').input_value() == '50'
        assert p.locator('#expand').evaluate('el => el === document.activeElement')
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
        assert p.is_visible('#sheet')
        assert p.locator('#place').inner_text()=='Barrie'
        assert p.locator('#load').is_visible()
        assert p.locator('#links a').count()==2
        if w == 365:
            p.locator('#q').press('Enter')
            assert not p.is_visible('#options')
            assert p.locator('#viewer').evaluate('el => el === document.activeElement')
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
