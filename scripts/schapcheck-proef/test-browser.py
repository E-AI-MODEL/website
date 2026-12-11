"""Browser smoke test with real OCR assets and two synthetic shelf tickets."""
import contextlib
import base64
import os
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).parent
def tag(page, key):
    encoded = page.evaluate("""async key => {
      const {draw} = await import('./ocr-test.mjs');
      return draw(key).toDataURL('image/jpeg', 0.88).split(',')[1];
    }""", key)
    return {"name": "schapkaart.jpg", "mimeType": "image/jpeg", "buffer": base64.b64decode(encoded)}

handler = partial(SimpleHTTPRequestHandler, directory=root)
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = "http://127.0.0.1:%s" % server.server_port
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"), args=["--no-sandbox"])
        for width in (320, 390, 1280):
            p = browser.new_page(viewport={"width": width, "height": 844})
            seen, errors = [], []
            p.on("request", lambda r: seen.append((r.method, r.url, r.post_data)))
            p.on("pageerror", lambda e: errors.append(str(e)))
            p.goto(origin, wait_until="networkidle")
            t = time.monotonic()
            p.locator("#first").set_input_files(tag(p, "loyalty"))
            p.locator("#second").set_input_files(tag(p, "plain"))
            try:
                p.get_by_role("heading", name="Foto 2 is goedkoper").wait_for(timeout=4500)
            except Exception:
                print(p.locator("#status").text_content(),repr(p.locator("#raw-a").input_value()),repr(p.locator("#raw-b").input_value()),errors,flush=True)
                raise
            seconds = time.monotonic() - t
            p.get_by_role("button", name="En als ik er twee neem?").click()
            assert "5,38" in p.locator("#sum-b").inner_text()
            p.get_by_role("button", name="En met klantenkaart?").click()
            assert "4,00" in p.locator("#sum-a").inner_text()
            assert p.locator("#winner").inner_text() == "Foto 1 is goedkoper"
            p.get_by_role("button", name="Per kilo of liter?").click()
            assert "5,38" in p.locator("#sum-b").inner_text()
            assert p.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            p.locator("#first").set_input_files(tag(p, "comparator"))
            p.locator("#second").set_input_files(tag(p, "clipped"))
            p.get_by_text("maak een nieuwe foto.", exact=False).wait_for(timeout=10000)
            assert p.locator("#preview-b").is_visible()
            assert p.locator("#raw-b").get_attribute("readonly") is not None
            assert not p.locator("#answer").is_visible()
            p.get_by_role("button", name="Opnieuw vergelijken", exact=True).click()
            assert not p.locator("#answer").is_visible(), "No-op must not approve clipped €3"
            assert p.locator("#preview-b").is_visible()
            p.locator("#second").set_input_files(tag(p, "recovered"))
            p.get_by_role("heading", name="Foto 1 is goedkoper").wait_for(timeout=10000)
            p.locator("#second").set_input_files({"name":"broken.png","mimeType":"image/png","buffer":b"not an image"})
            p.get_by_text("Dat kaartje kon ik niet lezen.", exact=False).wait_for(timeout=15000)
            assert not p.locator("#answer").is_visible()
            p.get_by_role("button", name="Opnieuw", exact=True).click()
            assert not p.locator("#correction").is_visible()
            assert not errors, errors
            assert all(m == "GET" and url.startswith((origin + "/", "blob:" + origin + "/")) and body is None and "?" not in url for m, url, body in seen), seen
            print(f"{width}px: capture, scenarios, corrupt image, reset, no outgoing payload after {seconds:.2f}s")
            p.close()
        browser.close()
    with contextlib.suppress(Exception):
        server.shutdown()
