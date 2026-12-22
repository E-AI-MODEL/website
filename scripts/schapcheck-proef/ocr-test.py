from pathlib import Path
import threading, json, os
from collections import defaultdict
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).parent
hits = []
class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=root, **kwargs)
    def log_message(self, fmt, *args): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        # Applied to workers too; no non-local traffic permitted.
        self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; worker-src 'self'; connect-src 'self'")
        super().end_headers()
    def do_GET(self):
        hits.append((self.command, self.path, self.headers.get('Content-Length', '0')))
        return super().do_GET()
    def do_POST(self):
        hits.append((self.command, self.path, self.headers.get('Content-Length', '0')))
        self.send_error(405)

server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
listen='http://127.0.0.1:'+str(server.server_port)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    ctx=browser.new_context()
    requests=[]
    ctx.on('request',lambda r: requests.append((r.method,r.url,r.post_data)))
    page=ctx.new_page()
    page.goto(listen+'/ocr-test.html')
    page.wait_for_function('!!window.runOCRCase')
    cases={}
    for key in ['loyalty','plain','multipack','angle','glare','clipped','uncertain']:
        cases[key]=page.evaluate('(key) => window.runOCRCase(key)',key)
    before=list(hits)
    error=page.evaluate('window.runOCRError()')
    assert error
    assert hits==before, (before,hits)
    assert all(r[0]=='GET' and r[1].startswith(listen+'/') and not r[2] for r in requests),requests
    assert all(method=='GET' and not urlparse(path).query and length=='0' for method,path,length in hits),hits
    assert all(path.startswith('/ocr-assets/') or path in ('/ocr-test.html','/ocr-test.mjs','/ocr.mjs','/favicon.ico') for _,path,_ in hits),hits
    await_assets={path: (root / path.lstrip('/')).stat().st_size for _,path,_ in hits if path.startswith('/ocr-assets/')}
    assert any('nld.traineddata.gz' in path for path in await_assets)
    print(json.dumps({'chromium':browser.version,'cases':cases,'invalidImageError':error,
                      'requests':hits,'loaded_asset_bytes':await_assets,'loaded_assets_total':sum(await_assets.values())},
                     indent=2,ensure_ascii=False))
    page.evaluate('window.closeTagReader()')
    browser.close()
