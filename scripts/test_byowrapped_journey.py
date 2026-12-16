"""Exercise the published editor and a truly offline export with browser controls."""
import base64
import functools
import http.server
import io
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import threading
import wave

from playwright.sync_api import expect, sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def run(base, out, engine):
    png = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8"
        "/x8AAwMCAO+aIn0AAAAASUVORK5CYII="
    )
    audio = io.BytesIO()
    with wave.open(audio, "wb") as track:
        track.setnchannels(1)
        track.setsampwidth(2)
        track.setframerate(8000)
        track.writeframes(b"\x08\x00" * 8000)
    browser_errors = []
    with sync_playwright() as pw:
        exe = os.environ.get("CHROMIUM_BIN") if engine == "chromium" else None
        browser = getattr(pw, engine).launch(**({"executable_path": exe} if exe else {}))
        desktop = browser.new_page(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        desktop.set_default_timeout(7000)
        desktop.on("pageerror", lambda error: browser_errors.append(str(error)))
        desktop.on("dialog", lambda dialog: dialog.accept())
        requests = []
        desktop.on("request", lambda request: requests.append(request.url) if
                   request.url.startswith(("http://", "https://")) else None)
        assert desktop.goto(base + "/byowrapped/").ok
        assets = desktop.locator('head link[rel="stylesheet"], head script[src]').evaluate_all(
            "(nodes) => nodes.map(n => n.getAttribute('href') || n.getAttribute('src'))"
        )
        expected_assets = {"studio.css", "player.css", "studio.js", "player.js"}
        assert len(assets) == 4 and {a.split("?")[0] for a in assets} == expected_assets, assets
        assert all(re.fullmatch(r"(?:studio|player)\.(?:css|js)\?v=[0-9a-f]{12}", a) for a in assets), assets
        allowed = {base + "/byowrapped/", *(base + "/byowrapped/" + a for a in assets)}
        expect(desktop.locator(".template")).to_have_count(3)
        expect(desktop.get_by_role("heading", name="Maak je eigen Wrapped.")).to_be_visible()
        desktop.get_by_role("button", name="Projectresultaten").click()
        expect(desktop.locator("#still")).to_have_class("bw-stage theme-gold")
        desktop.get_by_label("Stijl", exact=True).select_option("citrus")
        expect(desktop.locator("#still")).to_have_attribute("data-look", "project")
        expect(desktop.locator("#still")).to_have_class("bw-stage theme-citrus")
        desktop.locator("#scene-list button").nth(1).click()
        expect(desktop.locator("#still .bw-road li")).to_have_count(3)
        desktop.get_by_role("button", name="Dupliceer scène").click()
        expect(desktop.locator("#scene-list button")).to_have_count(6)
        desktop.get_by_role("button", name="Verwijder scène").click()
        desktop.locator("#scene-list button").first.click()
        expect(desktop.locator("#still h2")).to_have_text("Een tweede ronde voor kapotte spullen")
        desktop.get_by_role("button", name="‹ Sjablonen").click()
        desktop.screenshot(path=out / ("byo-start-" + engine + ".png"), full_page=True)
        desktop.get_by_role("button", name="Jaaroverzicht").click()
        expect(desktop.locator("#still")).to_have_attribute("data-look", "year")
        expect(desktop.locator("#still")).to_have_class("bw-stage theme-ink")
        expect(desktop.locator("#still .bw-year")).to_have_text("2026")
        desktop.locator("#scene-list button").nth(2).click()
        expect(desktop.locator("#still .bw-tiles li")).to_have_count(3)
        desktop.locator("#scene-list button").first.click()
        expect(desktop.locator("#scene-list li")).to_have_count(6)
        payload = 'Terugblik </script><b> veilig & eigen'
        desktop.get_by_label("Kop", exact=True).fill(payload)
        desktop.get_by_label("Duur in seconden").fill("2")
        desktop.get_by_label("Duur in seconden").press("Tab")
        expect(desktop.locator("#still h2")).to_have_text(payload)
        desktop.locator("#scene-list button").nth(4).click()
        desktop.get_by_label("Foto (jpg, png of webp)").set_input_files(
            {"name": "foto.png", "mimeType": "image/png", "buffer": png}
        )
        expect(desktop.locator("#still .bw-photo-img")).to_be_visible()
        desktop.wait_for_function("document.querySelector('#still .bw-photo-img').naturalWidth > 0")
        desktop.get_by_role("button", name="↑ Eerder").click()
        expect(desktop.locator("#scene-list button").nth(3)).to_have_attribute("aria-current", "true")
        desktop.locator("#scene-list button").last.click()
        desktop.get_by_role("button", name="Verwijder scène").click()
        expect(desktop.locator("#scene-list li")).to_have_count(5)
        desktop.locator("#add-kind").select_option("quote")
        desktop.get_by_role("button", name="Voeg toe").click()
        desktop.get_by_label("Kop", exact=True).fill("Zelf toegevoegd")
        expect(desktop.locator("#scene-list li")).to_have_count(6)
        expect(desktop.get_by_role("heading", name="Stijl, logo en muziek")).to_be_visible()
        desktop.get_by_label("Naam van je Wrapped").fill("Geoefend verhaal")
        desktop.get_by_label("Stijl", exact=True).select_option("violet")
        desktop.get_by_label("Eigen logo").set_input_files(
            {"name": "logo.png", "mimeType": "image/png", "buffer": png}
        )
        expect(desktop.locator("#still .bw-logo")).to_be_visible()
        desktop.get_by_label("Eigen muziek").set_input_files(
            {"name": "test.wav", "mimeType": "audio/wav", "buffer": audio.getvalue()}
        )
        expect(desktop.locator("#media-state")).to_contain_text("muziek toegevoegd")
        desktop.get_by_role("button", name="Afspelen", exact=True).click()
        expect(desktop.locator("#player .bw-scene:not(.bw-outgoing) h2")).to_have_text(payload)
        expect(desktop.locator("#player .bw-number")).to_be_visible(timeout=5000)
        expect(desktop.locator("#player .bw-value")).to_have_text("12", timeout=4000)
        desktop.get_by_role("button", name="Pauze").click()
        expect(desktop.locator("#player .bw-stage")).to_have_attribute("data-paused", "true")
        desktop.get_by_role("slider", name="Tijd in presentatie").fill("8.5")
        expect(desktop.locator("#player .bw-tiles li")).to_have_count(3)
        expect(desktop.locator("#player .bw-stage")).to_have_attribute("data-motion", "steps")
        desktop.get_by_role("button", name="Sluit voorbeeld").click()

        with desktop.expect_download() as save:
            desktop.get_by_role("button", name="Bewaar project").click()
        project = out / (engine + ".wrapped.json")
        save.value.save_as(project)
        content = json.loads(project.read_text())
        assert [s["kind"] for s in content["scenes"]] == ["cover", "number", "metrics", "photo", "ranking", "quote"]
        assert content["look"] == "year" and content["scenes"][2]["transition"] == "wipe"
        assert content["scenes"][0]["seconds"] == 2 and content["scenes"][0]["title"] == payload
        desktop.locator("#project-file").set_input_files(project)
        expect(desktop.locator("#studio-title")).to_have_text("Geoefend verhaal")
        with desktop.expect_download() as exported:
            desktop.get_by_role("button", name="Download HTML").click()
        exported_path = out / (engine + ".html")
        exported.value.save_as(exported_path)
        raw = exported_path.read_text()
        assert raw.lower().count("</script>") == 1
        assert "data:audio/wav;base64," in raw and "data:image/png;base64," in raw
        assert "emmaus" not in raw.lower() and "mp4" not in raw.lower()
        assert set(requests) <= allowed, requests

        offline = browser.new_page(viewport={"width": 1920, "height": 1080})
        offline.on("pageerror", lambda error: browser_errors.append(str(error)))
        external = []
        offline.route("http**", lambda route: (external.append(route.request.url), route.abort()))
        offline.goto(exported_path.resolve().as_uri())
        expect(offline.locator("h2")).to_have_text(payload)
        assert offline.title() == "Geoefend verhaal"
        offline.locator("#presentation").focus()
        offline.keyboard.press("ArrowRight")
        expect(offline.locator(".bw-value")).to_have_text("12")
        for _ in range(2):
            offline.get_by_role("button", name="Volgende").click()
        offline.wait_for_function("document.querySelector('.bw-photo-img').naturalWidth > 0")
        offline.screenshot(path=out / ("byo-offline-" + engine + ".png"))
        offline.get_by_role("slider", name="Tijd in presentatie").fill("8.5")
        expect(offline.locator(".bw-tiles li")).to_have_count(3)
        assert not external, external

        mobile = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, accept_downloads=True)
        mobile.set_default_timeout(7000)
        mobile.on("pageerror", lambda error: browser_errors.append(str(error)))
        assert mobile.goto(base + "/byowrapped/").ok
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
        mobile.get_by_role("button", name="Een evenement").tap()
        expect(mobile.locator("#still")).to_have_class("bw-stage theme-petrol")
        mobile.get_by_label("Stijl", exact=True).select_option("citrus")
        expect(mobile.locator("#still")).to_have_attribute("data-look", "event")
        expect(mobile.locator("#still")).to_have_class("bw-stage theme-citrus")
        mobile.locator("#scene-list button").nth(3).tap()
        mobile.get_by_label("Eén regel per item (max. 28)").fill("\n".join(
            f"Deelnemer {n} internationale samenwerking en jaarlijkse projecten"[:60] for n in range(1,29)))
        expect(mobile.locator("#still .bw-frame")).to_have_count(28)
        mobile.get_by_label("Overgang naar deze scène").select_option("none")
        expect(mobile.locator("#still")).to_have_attribute("data-transition", "none")
        expect(mobile.locator("#still")).to_have_attribute("data-motion", "steps")
        mobile.get_by_label("Overgang naar deze scène").select_option("wipe")
        expect(mobile.locator("#scene-list li")).to_have_count(5)
        assert mobile.locator("#scene-list").evaluate("""list => {
            const box = list.getBoundingClientRect();
            const rows = [...list.querySelectorAll("button")].map(b => b.getBoundingClientRect());
            return list.scrollWidth <= list.clientWidth && rows.every((r,i) =>
                r.left >= box.left - 1 && r.right <= box.right + 1 && r.height >= 44 &&
                (!i || r.top >= rows[i - 1].bottom));
        }""")
        mobile.locator("#scene-list button").last.tap()
        expect(mobile.locator("#still h2")).to_have_text("Volgend jaar weer?")
        mobile.locator("#scene-list button").first.tap()
        expect(mobile.get_by_label("Eigen muziek")).to_be_visible()
        mobile.get_by_label("Kop", exact=True).fill("Ook op een klein scherm")
        expect(mobile.locator("#still h2")).to_have_text("Ook op een klein scherm")
        assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
        mobile.screenshot(path=out / ("byo-mobile-" + engine + ".png"), full_page=True)
        with mobile.expect_download() as film_download:
            mobile.get_by_role("button", name="Download HTML").tap()
        film_path = out / (engine + "-event.html")
        film_download.value.save_as(film_path)
        offline.goto(film_path.resolve().as_uri())
        offline.get_by_role("slider", name="Tijd in presentatie").fill("18.5")
        expect(offline.locator(".bw-frame")).to_have_count(28)
        offline.get_by_role("button", name="Afspelen").click()
        sizes = offline.locator(".bw-track").evaluate("""track => {
            track.getAnimations()[0].finish();
            const film = track.parentElement.getBoundingClientRect();
            const last = track.lastElementChild.getBoundingClientRect();
            return {left: last.left - film.left, right: last.right - film.right};
        }""")
        assert sizes["left"] >= -1 and sizes["right"] <= 1, sizes
        assert not external, external
        # Reduced motion keeps all 28 wrapped names inside the static film viewport.
        reduced_film = browser.new_page(viewport={"width":1920,"height":1080}, reduced_motion="reduce")
        reduced_film.route("http**", lambda route: route.abort())
        reduced_film.goto(film_path.resolve().as_uri())
        reduced_film.get_by_role("slider", name="Tijd in presentatie").fill("18.5")
        reduced_film.get_by_role("button", name="Afspelen").click()
        assert reduced_film.locator(".bw-track").evaluate("""track => {
            const cards=[...track.children], film=track.parentElement.getBoundingClientRect();
            return cards.length===28 && track.getAnimations().length===0 &&
                cards.every(card=>{
                    const rect=card.getBoundingClientRect();
                    const range=document.createRange();range.selectNodeContents(card);
                    const text=range.getBoundingClientRect();
                    return rect.bottom<=film.bottom+1 && rect.right<=film.right+1 &&
                           text.bottom<=rect.bottom+1 && text.right<=rect.right+1;
                });
        }""")
        reduced_film.close()

        # While an outgoing number is still on screen, only the incoming number ticks.
        numbers = browser.new_page()
        numbers.goto(base + "/byowrapped/")
        numbers.locator("#project-file").set_input_files({
            "name": "teller.wrapped.json", "mimeType": "application/json",
            "buffer": json.dumps({"format":"byowrapped-1","title":"Twee tellers",
                "theme":"ink","transition":"preset","scenes":[
                    {"kind":"number","value":"12","title":"Eerste cijfer","seconds":2},
                    {"kind":"number","value":"99","title":"Tweede cijfer","seconds":3,
                     "transition":"fade","transitionSeconds":1.3}]}).encode(),
        })
        numbers.get_by_role("button", name="Afspelen", exact=True).click()
        numbers.wait_for_function("""() => {
            const outgoing=document.querySelector('#player .bw-outgoing .bw-value');
            const incoming=document.querySelector('#player .bw-scene:not(.bw-outgoing) .bw-value');
            return outgoing?.textContent === '12' && /^[0-9]+$/.test(incoming?.textContent)
                   && Number(incoming.textContent) < 99;
        }""", timeout=3800)
        expect(numbers.locator("#player .bw-scene:not(.bw-outgoing) .bw-value")).to_have_text("99")
        # After a long gap between frames the last slide must be fully visible.
        suspended = browser.new_page(reduced_motion="no-preference")
        suspended.add_init_script("""(() => {
            const queued = new Map(); let id = 0;
            window.requestAnimationFrame = cb => (queued.set(++id, cb), id);
            window.cancelAnimationFrame = handle => queued.delete(handle);
            window.advanceTestFrame = at => {
                const frame = [...queued.values()]; queued.clear();
                frame.forEach(cb => cb(at));
            };
        })();""")
        suspended.goto(base + "/byowrapped/")
        suspended.locator("#project-file").set_input_files({
            "name": "frames.wrapped.json", "mimeType": "application/json",
            "buffer": json.dumps({"format":"byowrapped-1","title":"Test einde",
                "theme":"ink","transition":"fade","scenes":[
                    {"kind":"cover","title":"Begin","seconds":2},
                    {"kind":"quote","title":"Laatste tekst","seconds":2}]}).encode(),
        })
        suspended.get_by_role("button", name="Afspelen", exact=True).click()
        suspended.evaluate("advanceTestFrame(100); advanceTestFrame(10100)")
        expect(suspended.get_by_role("button", name="Opnieuw")).to_be_visible()
        final_title = suspended.locator("#player .bw-scene h2")
        expect(final_title).to_have_text("Laatste tekst")
        assert final_title.evaluate("""el => {
            return Number(getComputedStyle(el).opacity) > .99
                && Number(getComputedStyle(el.parentElement).opacity) > .99;
        }"""), "the final slide is rendered but its CSS keeps the text hidden"
        suspended.close()
        # Projects saved before the template update still open without migration.
        legacy = browser.new_page(reduced_motion="reduce")
        legacy.goto(base + "/byowrapped/")
        legacy.locator("#project-file").set_input_files({
            "name": "oud.wrapped.json", "mimeType": "application/json",
            "buffer": json.dumps({"format":"byowrapped-1","title":"Oud project",
                "theme":"citrus","transition":"fade","scenes":[
                    {"kind":"cover","title":"Mijn oude dia","seconds":5}]}).encode(),
        })
        expect(legacy.locator("#still")).to_have_attribute("data-look", "classic")
        expect(legacy.locator("#still h2")).to_have_text("Mijn oude dia")
        legacy.get_by_role("button", name="Afspelen", exact=True).click()
        expect(legacy.locator("#player .bw-scene h2")).to_have_text("Mijn oude dia")
        assert legacy.locator("#player .bw-scene").evaluate(
            "(el) => el.getAnimations({subtree:true}).length") == 0
        browser.close()
    assert not browser_errors, browser_errors
    print(f"{engine}: sjablonen, aanpassen, media, regie, mobiel en offline export geslaagd")


if __name__ == "__main__":
    root = Path(sys.argv[1] if len(sys.argv)>1 else "site-build").resolve()
    engine = os.environ.get("BYO_BROWSER", "chromium")
    with tempfile.TemporaryDirectory(prefix="byowrapped-test-") as tmp:
        output = Path(os.environ.get("BYO_RESULTS", tmp))
        output.mkdir(parents=True, exist_ok=True)
        live = os.environ.get("BYO_LIVE_URL")
        if live:
            run(live.rstrip("/"), output, engine)
        else:
            handler = functools.partial(QuietHandler, directory=root)
            with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                try:
                    run(f"http://127.0.0.1:{server.server_port}", output, engine)
                finally:
                    server.shutdown()
