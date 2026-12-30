"""Layout regression using synthetic records. No user-profile access."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={"width":412,"height":915},reduced_motion="reduce")
    page.set_default_timeout(5000)
    page.goto((Path(__file__).resolve().parents[1]/"dist/index.html").as_uri())
    page.evaluate("""()=>{
      const n=new Date(),m=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0');
      const records=[{id:'salary',date:m+'-01',type:'income',category:'工资',amount:500000,note:''}];
      ['交通','餐饮','购物','居住','餐饮'].forEach((category,i)=>records.push({id:'e'+i,date:m+'-0'+(5-i),type:'expense',category,amount:[600,3800,12800,32000,76800][i],note:'模拟账目'}));
      records.push({id:'past',date:(n.getFullYear()-1)+'-01-01',type:'income',category:'工资',amount:10000,note:''});
      localStorage.setItem('visual_ledger_v1',JSON.stringify({version:2,records,budgetHistory:{[m]:130000},categorySettings:{income:['工资'],expense:['交通','餐饮','购物','居住']}}));
    }""")
    page.reload()
    def full_rows(selector):
        page.evaluate("()=>new Promise(requestAnimationFrame)")
        return page.locator(selector).evaluate_all("""els=>{
          const bottom=document.querySelector('.nav').getBoundingClientRect().top;
          return els.filter(e=>e.getBoundingClientRect().top>=0&&e.getBoundingClientRect().bottom<=bottom).length;
        }""")
    assert full_rows("#recentList .row")>=3
    assert page.locator("#ringPct").inner_text()=="97%"
    assert page.locator('#homeBudgetAmount').evaluate("e=>getComputedStyle(e).color")=='rgb(255, 189, 118)'
    page.locator('#nav-overview').dblclick()
    assert page.locator('#fAmount').is_visible()
    page.keyboard.press('Escape')
    page.locator('#mobileCommand').click()
    page.locator('#toolsHelp').click()
    assert page.locator('#quickHelp').is_visible()
    page.keyboard.press('Escape')
    assert page.evaluate('document.activeElement.id')=='mobileCommand'
    for button,panel in [('toolsSettings','categories'),('toolsData','backups')]:
        page.locator('#mobileCommand').click()
        page.locator('#'+button).click()
        assert page.locator('#management-'+panel).is_visible()
    page.locator('#ledgerBack').click()
    page.locator('#nav-overview').click()
    assert page.locator('#overlay').is_hidden()
    page.locator("#linkBudget").click()
    assert page.locator("#view-budget").is_visible()
    page.locator("#nav-details").click()
    assert full_rows("#detailList .row")>=4
    assert page.locator("#filterChips").is_visible()
    assert page.locator("#filterCatLabel").is_hidden()
    page.locator("#moreDetailFilters > summary").click()
    assert page.locator("#filterCatLabel").is_visible()
    page.locator("#nav-stats").click()
    assert full_rows("#report-stats .month-row")==4
    assert full_rows(".stats-jump .btn")==3
    assert page.locator("#report-stats .month-dial b").inner_text()=="5"
    page.locator("#report-stats .month-link").click()
    assert page.locator(".chart-alternative").evaluate("(e)=>!e.open")
    assert page.locator("#statsCats .split-row").count()==4
    page.locator("#extra-stats > summary").click()
    page.locator(".chart-alternative > summary").click()
    assert page.locator(".chart-alternative .donut-wrap").is_visible()
    previous=page.locator("#statsMonth option").last.get_attribute("value")
    page.locator("#statsMonth").select_option(previous)
    assert page.locator(".chart-alternative").is_hidden()
    assert page.locator('.rp-up').is_visible()
    page.locator('.rp-up').click()
    assert page.locator("#report-stats .month-dial b").inner_text()=="0"
    assert page.locator("#month-segments circle").count()==0
    current=page.locator("#statsMonth option").first.get_attribute("value")
    page.locator("#statsMonth").select_option(current)
    assert page.locator("#month-segments circle").count()==4
    assert page.locator(".chart-alternative .donut-wrap").count()==1
    page.locator("#nav-data").click()
    assert page.locator("#accountBalances").is_hidden() and page.locator(".management-nav button:visible").count()==4
    assert page.locator("#accountOpeningForm").is_hidden()
    page.locator(".management-nav").get_by_role("button",name="周期账单",exact=True).click()
    assert page.locator("#recurringList").is_visible()
    assert page.locator("#recurringForm").is_hidden()
    page.locator("#recurringForm").locator("..").locator("summary").first.click()
    assert page.locator("#recurringAmount").is_visible()
    page.locator('#ledgerBack').click()
    assert page.locator("#accountBalances").is_hidden() and page.locator(".management-nav button:visible").count()==4
    assert page.locator("#recurringForm").is_hidden()
    # Long real-world values must wrap within their own columns at large fonts.
    page.evaluate("""()=>{
      const n=new Date(),m=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0');
      localStorage.setItem('visual_ledger_v1',JSON.stringify({version:2,budgetHistory:{},categorySettings:{income:['工资'],expense:['长期设备及生活用品采购']},records:[{
        id:'long-layout',date:m+'-02',type:'expense',category:'长期设备及生活用品采购',
        account:'个人日常与家庭共同账户',amount:9999999999,note:'长备注 <img src=x> 应作为文字展示，并允许自然换行'
      }]}));
    }""")
    page.reload()
    for width in (320,412):
        page.set_viewport_size({'width':width,'height':915})
        for scale in (1,2):
            page.evaluate('(s)=>document.documentElement.style.fontSize=(s*16)+"px"',scale)
            page.locator('#nav-details').click()
            row=page.locator('#detailList .row').first
            assert row.locator('.row-account').count()==0
            assert '长期设备及生活用品采购' in row.locator('.row-edit').get_attribute('aria-label')
            assert row.locator('img').count()==0
            assert '<img src=x>' in row.locator('.row-note').inner_text()
            assert page.evaluate('document.documentElement.scrollWidth')<=width
            assert row.evaluate("""e=>{
              const main=e.querySelector('.row-main').getBoundingClientRect();
              const amount=e.querySelector('.row-amount').getBoundingClientRect();
              const edit=e.querySelector('.row-edit').getBoundingClientRect();
              // Narrow layouts may put the full amount on a second line.
              const separate=main.right<=amount.left+1||main.bottom<=amount.top+1;
              const pencil=e.querySelector('.row-edit svg').getBoundingClientRect();
              return separate&&edit.left<=main.left&&edit.right>=amount.right&&edit.height>=48&&
                pencil.width>=20&&pencil.left>=amount.right&&pencil.left>=main.right;
            }""")
    browser.close()
    print("First-screen density, budget access, filters, chart, management and long-value font scaling passed")
