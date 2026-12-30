"""Mobile detail screen reference and interaction checks, isolated from app data."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ENTRY = (ROOT / "dist/index.html").as_uri()
OUT = ROOT / "artifacts"
OUT.mkdir(exist_ok=True)
DATA = [
    dict(id="t3", date="2026-12-23", type="transfer", category="转账",
         account="现金", toAccount="银行卡", amount=5000),
    dict(id="t2", date="2026-12-23", type="income", category="薪资", amount=560000),
    dict(id="t1", date="2026-12-23", type="expense", category="餐饮", note="午餐", amount=1234),
    dict(id="y2", date="2026-12-22", type="expense", category="交通", amount=800),
    dict(id="y1", date="2026-12-22", type="expense", category="购物", amount=3600),
    dict(id="prior", date="2026-11-12", type="expense", category="餐饮", amount=1600),
]

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(reduced_motion="reduce", timezone_id="Asia/Shanghai")
    page.set_default_timeout(4000)
    page.clock.set_fixed_time("2026-12-23T04:00:00Z")
    page.goto(ENTRY)
    page.evaluate("""records=>localStorage.setItem('visual_ledger_v1',
      JSON.stringify({version:2, records, budgetHistory:{},
       categorySettings:{income:['薪资'],expense:['餐饮','购物','交通']}}))""", DATA)
    page.reload()
    for width in (412, 320, 390, 430, 1280):
        page.set_viewport_size({"width":width, "height":856})
        page.click("#nav-details")
        page.click("#filterMonthCurrent")
        page.click('[data-month="2026-12"]')
        assert page.inner_text("#filterMonthCurrent") == "2026年12月"
        rows = page.locator("#detailList .row")
        assert rows.count() == 5
        assert rows.first.locator(".row-route").inner_text() == "现金 → 银行卡"
        assert rows.locator(".row-edit svg").count() == 5
        assert "¥56.34" in page.inner_text("#detailSummary")
        assert "¥5,600.00" in page.inner_text("#detailSummary")
        # Hit the category through the full-row edit button.
        cat = page.locator('#detailList [data-id="t1"] .row-cat').bounding_box()
        page.mouse.click(cat["x"] + 8, cat["y"] + 12)
        assert page.input_value("#fAmount") == "12.34"
        page.keyboard.press("Escape")
        page.mouse.move(0,0)
        assert page.locator('#detailList [data-id="t1"] .row-edit:focus').count()==1
        page.click('#detailList [data-id="t1"] .row-edit')
        page.click('#addClose')
        page.hover('#detailList [data-id="t1"] .row-edit')
        page.screenshot(path=OUT / f"detail-terminal-{width}.png")
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        assert rows.evaluate_all("""els=>els.every((row,i)=>{
            const box=sel=>row.querySelector(sel).getBoundingClientRect();
            const a=box('.row-amount'), b=box('.row-edit'), c=box('.row-main'), p=box('.row-edit svg');
            return b.height>=48 && b.width>=48 && a.right<=p.left && c.right<=a.left+1 &&
              Math.abs(a.right-els[0].querySelector('.row-amount').getBoundingClientRect().right)<1 &&
              (!i || b.top-els[i-1].querySelector('.row-edit').getBoundingClientRect().bottom>=7.99);
        })""")
        for term in ("午餐","12.34","现金","银行卡","购物"):
            page.fill("#filterSearch", term)
            assert rows.count()==1, (width,term)
            assert page.locator(".search-label").is_visible()
            page.click("#clearSearch")
            assert rows.count()==5 and page.evaluate("document.activeElement.id")=="filterSearch"
        for key,count in (("income",1),("expense",3),("transfer",1),("all",5)):
            page.click(f'#filterChips [data-type="{key}"]')
            assert rows.count()==count
            assert page.locator('#filterChips [aria-pressed="true"]').count()==1
        page.click("#moreDetailFilters > summary")
        page.click("#filterCatLabel")
        page.click('#catMenuList [data-cat="餐饮"]')
        assert rows.count()==1
        page.click("#nav-overview")
        page.click("#nav-details")
        assert rows.count()==1
        page.click('[data-clear-filter="category"]')
        assert rows.count()==5
        print(width, "detail screen passed", flush=True)
    browser.close()
