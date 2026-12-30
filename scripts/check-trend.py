from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch()
 for width in (320,412,419):
  page=b.new_page(viewport={"width":width,"height":915},reduced_motion="reduce")
  page.goto((Path(__file__).resolve().parents[1]/"dist/index.html").as_uri())
  page.evaluate("""localStorage.setItem('visual_ledger_v1',JSON.stringify([
  {id:'a',date:'2026-07-01',type:'income',category:'工资',amount:20000},
  {id:'b',date:'2026-07-02',type:'expense',category:'餐饮',amount:119900},
  {id:'c',date:'2026-11-01',type:'income',category:'工资',amount:208060},
  {id:'d',date:'2026-11-02',type:'expense',category:'餐饮',amount:100000},
  {id:'zero',date:'2026-06-01',type:'expense',category:'餐饮',amount:10000},
  {id:'boundary-in',date:'2026-04-01',type:'income',category:'工资',amount:20000},
  {id:'boundary-out',date:'2026-04-02',type:'expense',category:'餐饮',amount:100000}
  ]))""")
  page.reload();page.locator("#nav-stats").click()
  page.locator('#view-stats [data-open-stat-page="trend"]').first.click()
  page.locator("#extra-trend > summary").click()
  page.locator("#trendRange").select_option("12")
  page.locator("#view-trend details").evaluate_all("(els)=>els.forEach(e=>e.open=true)")
  assert page.locator("#trendRows tr").count()==4
  assert page.locator("#trendRows tr").filter(has_text="2026.07").locator("td").nth(4).inner_text()=="—"
  assert page.locator("#trendRows tr").filter(has_text="2026.06").locator("td").nth(4).inner_text()=="—"
  assert page.locator("#trendRows tr").filter(has_text="2026.04").locator("td").nth(4).inner_text()=="-400.0%"
  assert page.locator("#trendRows tr").filter(has_text="2026.11").locator("td").nth(4).inner_text()=="51.9%"
  assert "-499.5%" not in page.locator("#trendRows").inner_text()
  for element in page.locator("#trendMetrics b").all():
   assert element.evaluate("(e)=>e.scrollWidth<=e.clientWidth"),element.inner_text()
  assert page.locator("#view-trend details").first.evaluate("(e)=>getComputedStyle(e,'::before').display==='none'")
  print(width,"trend KPI, disclosure decoration and small-base rate passed",flush=True)
  page.close()
