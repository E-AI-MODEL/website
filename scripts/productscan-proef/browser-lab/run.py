import json,os,sys
from playwright.sync_api import sync_playwright
route=sys.argv[1]
device=sys.argv[2] if len(sys.argv)>2 else 'wasm'
source=sys.argv[3] if len(sys.argv)>3 else 'synthetic'
protocol=sys.argv[4] if len(sys.argv)>4 else 'current'
with sync_playwright() as pw:
    args=['--no-sandbox']
    if device=='webgpu': args+=['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--use-angle=swiftshader']
    profile=os.environ.get('BROWSER_PROFILE')
    if profile:
        ctx=pw.chromium.launch_persistent_context(profile,executable_path=os.environ.get('BROWSER_BIN'),args=args)
        browser=ctx.browser
        page=ctx.pages[0] if ctx.pages else ctx.new_page()
    else:
        browser=pw.chromium.launch(executable_path=os.environ.get('BROWSER_BIN'),args=args)
        page=browser.new_page()
    requests=[]; failures=[]
    page.on('request',lambda r:requests.append(dict(url=r.url,method=r.method,post_data=bool(r.post_data))))
    page.on('requestfailed',lambda r: failures.append((r.url,r.failure)))
    page.on('pageerror',lambda e: print('page error:',e,flush=True))
    page.goto('http://127.0.0.1:8766/trial.html?route='+route+'&device='+device+'&source='+source+'&protocol='+protocol)
    page.wait_for_timeout(500)
    before=list(requests)
    page.get_by_role('button').click()
    try:
        page.locator('#result[data-done=yes]').wait_for(timeout=200000)
        result=json.loads(page.locator('#result').inner_text())
    except Exception as e: result={'error':str(e)}
    after=requests[len(before):]
    receipt={**result,'before':before,'after':after,'failed':failures,'browser':browser.version}
    open('result-'+route+'-'+device+'-'+source+'.json','w').write(json.dumps(receipt,ensure_ascii=False,indent=2))
    print(json.dumps({**result,'browser':browser.version,'before':len(before),'after':len(after),'external':sum(not r['url'].startswith(('http://127.0.0.1:8766/','blob:','data:')) for r in requests),'posted':sum(r['post_data'] for r in requests),'failed':failures},ensure_ascii=False),flush=True)
