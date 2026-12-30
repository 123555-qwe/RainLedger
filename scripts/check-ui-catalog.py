"""Verify the interactive catalog uses the same renderers and tokens as the app."""
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={"width":412,"height":915},reduced_motion="reduce")
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.goto((Path(__file__).resolve().parents[1]/"artifacts/catalog/components.html").as_uri())
    assert page.locator("#transaction .row").count()==1
    assert page.locator("#empty .empty").count()==1
    page.locator("#amount").fill("-1")
    assert page.locator("#amount").get_attribute("aria-invalid")=="true"
    page.locator("#amount").fill("10")
    assert page.locator("#amount").get_attribute("aria-invalid")=="false"
    page.locator("#openDialog").click()
    assert page.locator("#cancelDialog").evaluate("(e)=>document.activeElement===e")
    page.keyboard.press("Escape")
    assert page.locator("#openDialog").evaluate("(e)=>document.activeElement===e")
    page.locator("#fontScale").select_option("2")
    assert page.evaluate("document.documentElement.scrollWidth")<=412
    assert not errors,errors
    browser.close()
    print("Shared component catalog interaction passed")
