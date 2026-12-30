"""Offline checks with a fresh browser profile and a frozen reporting date."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
records = []
def add(date, category, amount, note='', typ='expense', account='银行卡', to=''):
    records.append(dict(id=str(len(records)+1),date=date,category=category,amount=amount*100,
                        note=note,type=typ,account=account,toAccount=to))

add('2025-12-01','薪资',6000,typ='income')
add('2025-12-01','餐饮',1500)
add('2025-12-27','购物',8000)
add('2026-01-01','医疗',200)
add('2026-11-13','薪资',5000,typ='income')
add('2026-11-14','餐饮',500)
add('2026-11-29','购物',1000)
add('2026-12-01','居住',1200,'房租')
add('2026-12-01','薪资',8500,typ='income')
add('2026-12-14','餐饮',1500)
add('2026-12-15','购物',300,'#一次性')
add('2026-12-15','转账',600,typ='transfer',to='钱包')
add('2026-12-30','居住',999,'预记 #固定')

with sync_playwright() as w:
    browser=w.chromium.launch()
    p=browser.new_page(viewport=dict(width=360,height=850),reduced_motion='reduce')
    p.clock.set_fixed_time('2026-12-15T04:00:00Z')
    p.set_default_timeout(3500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("localStorage.setItem('visual_ledger_v1',JSON.stringify("+json.dumps(records)+"));")
    p.goto((ROOT/'dist/index.html').as_uri())
    def click(selector):
        p.locator(selector).first.click()
    def expect(selector,*snips):
        txt=' '.join(p.locator(selector).inner_text().split())
        assert all(s in txt for s in snips),(selector,snips,txt)
    def count(n):
        assert p.locator('#detailList .row').count()==n,p.locator('#detailList').inner_text()
    def back():
        click('#statsCategoryBack')
    click('#nav-stats')
    # Count only posted expenses. The dial and legend represent the same cents.
    expect('#report-stats','3,000.00')
    assert p.locator('#report-stats .rp-cents').inner_text()=='.00'
    assert p.locator('#report-stats .month-dial b').inner_text()=='3'
    assert p.locator('.month-name').all_text_contents()==['餐饮','居住','购物']
    arcs=p.locator('#month-segments circle').evaluate_all("nodes=>nodes.map(n=>parseFloat(n.getAttribute('stroke-dasharray')))")
    assert len(arcs)==3 and all(abs(a/sum(arcs)-r)<1e-6 for a,r in zip(arcs,[.5,.4,.1]))
    click('.month-row[data-value="居住"]')
    count(1)
    back()
    assert p.locator('.month-row[data-value="居住"]').evaluate('el=>el===document.activeElement')
    click('.month-link')
    # The seven dates end today. Transfers and future entries are excluded.
    strip=p.locator('#report-stats .rp-daily')
    assert strip.locator('.rp-day > span').all_text_contents()==['09','10','11','12','13','14','15']
    assert strip.locator('.rp-day i').evaluate_all('nodes=>nodes.map(n=>parseFloat(n.style.height))')==[0,0,0,0,0,100,20]
    assert '14 日 ¥1,500.00' in strip.get_attribute('aria-label')
    assert '15 日 ¥300.00' in strip.get_attribute('aria-label')
    expect('#report-stats','3,000.00','收支变动提醒','餐饮比上月同期增加 ¥1,000','收入比上月同期增加 ¥3,500','月度小结','餐饮占支出 50%')
    click('[data-rp=monthTab][data-value=大额消费]')
    expect('#report-stats','支出前三笔')
    click('[data-rp=expenses]')
    count(3)
    expect('#detailSummary','3,000.00')
    click('#scopeToggle')
    count(4)
    assert p.locator('time[aria-current="date"]').get_attribute('datetime')=='2026-12-15'
    assert p.locator('time[datetime="2026-12-30"] + .day-label').inner_text()=='预记'
    assert p.locator('time[datetime="2026-12-14"] + .day-label').inner_text()=='昨天'
    assert p.locator('time[datetime="2026-12-01"] + .day-label').inner_text()=='周二'
    expect('#detailSummary','3,999.00')
    back()
    click('[data-rp=monthTab][data-value=分类对比]')
    for v,n in [('固定','1,200'),('日常','1,500'),('一次性','300')]:
        click('[data-rp=kind][data-value="'+v+'"]')
        count(1)
        expect('#detailSummary',n+'.00')
        back()
    click('[data-rp=monthTab][data-value=账户收支]')
    expect('#report-stats','转入 ¥600','转出 ¥600','净流入 ¥4,900')
    click('[data-rp=account][data-value="钱包"]')
    count(1)
    expect('#detailSummary','¥0.00')
    back()
    click('[data-rp=monthTab][data-value=分类对比]')
    click('[data-rp=cat][data-value="居住"]')
    count(1)
    back()
    click('[data-rp=fullMonth][data-value=no]')
    print('Reconciliation, fixed costs, transfers, monthly summary and alerts passed',flush=True)
    click('[data-open-stat-page=trend]')
    p.select_option('[data-range]','12')
    for width in (320,360,412):
        p.set_viewport_size(dict(width=width,height=840))
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert p.locator('.rp-scroll g rect').first.bounding_box()['width']>=48
    click('g[data-value="2026-11"]')
    expect('#report-trend','1,500.00')
    click('[data-rp=unit][data-value="日"]')
    expect('#report-trend','12.15支出','300.00')
    click('[data-rp=records]')
    count(1)
    back()
    click('[data-rp=unit][data-value="周"]')
    expect('#report-trend','12.14 – 12.15','1,800.00')
    click('[data-rp=records]')
    count(2)
    back()
    click('[data-rp=unit][data-value="月"]')
    click('[data-rp=metric][data-value="net"]')
    expect('#report-trend','5,500.00')
    click('[data-rp=calendar]')
    click('[data-rp=day][data-value="2026-12-15"]')
    click('[data-rp=dayRecords]')
    count(1)
    back()
    click('#view-trend [data-back-stat-page]')
    click('#view-trend [data-back-stat-page]')
    print('Tap targets, daily/weekly/monthly trends and calendar passed',flush=True)
    click('[data-open-stat-page=history]')
    click('[data-rp=group][data-value=季度]')
    click('[data-rp=quarter][data-value="4"]')
    assert p.locator('button.rp-history').count()==2
    click('[data-rp=report][data-value="2026-11"]')
    expect('#rp-month','月度详报')
    p.select_option('#statsMonth','2026-12')
    expect('#rp-month','月度详报')
    click('.rp-up')
    assert p.evaluate("document.activeElement.dataset.value")=='2026-11'
    assert p.locator('#view-history').is_visible()
    click('[data-rp=group][data-value="年度"]')
    expect('#report-history','2026 年度账单','13,500','4,700','8,800','125%','2025 年同期','年度支出前五')
    p.select_option('[data-year]','2025')
    expect('#report-history','2025 年度账单','9,500','去年同期无记录')
    click('#view-history [data-back-stat-page]')
    click('[data-open-stat-page=budget]')
    click('[data-rp=limit]')
    p.fill('#budgetInput','4000')
    click('#btnBudget')
    click('.rp-projection summary')
    expect('#report-budget','预算已用','75%','¥0.06','待付 ¥999','预计月底支出 ¥5,599','预计超支 ¥1,599')
    assert not errors,errors
    click('[data-rp=limit]')
    p.fill('#budgetInput','1080')
    click('#rp-editor-0 [data-rp=cancelCap]')
    assert p.input_value('#budgetInput')=='4000.00'
    click('[data-rp=category]')
    p.select_option('#categoryBudgetName',label='餐饮')
    p.fill('#categoryBudgetAmount','1300')
    click('#categoryBudgetForm [type=submit]')
    expect('.cap-row','餐饮','超支 ¥200')
    click('.cap-row')
    assert p.input_value('#categoryBudgetAmount')=='1300.00'
    p.fill('#categoryBudgetAmount','1700')
    click('#categoryBudgetForm [type=submit]')
    expect('.cap-row','剩余 ¥200')
    assert not errors,errors
    print('Annual comparisons, year report, budget forecast and reserved cash passed')
    # Same-month scheduled payments and future entries must not be double counted.
    def scenario(date, entries, plans):
        page=browser.new_page(viewport=dict(width=360,height=850),reduced_motion='reduce')
        page.clock.set_fixed_time(date+'T04:00:00Z')
        page.set_default_timeout(3000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        ledger=dict(version=2,records=entries,recurring=plans,budgetHistory={date[:7]:400000},
                    categorySettings=dict(income=['薪资'],expense=['居住','餐饮','购物','通讯']))
        page.add_init_script("localStorage.setItem('visual_ledger_v1',JSON.stringify("+json.dumps(ledger)+"));")
        page.goto((ROOT/'dist/index.html').as_uri())
        return page
    rent=dict(records[7],note='房租')
    variable=dict(records[9],amount=180000)
    p=scenario('2026-12-15',[rent,variable],[])
    click('#nav-stats')
    click('[data-open-stat-page=budget]')
    click('.rp-projection summary')
    expect('#report-budget','¥62.50','预计月底支出 ¥4,920','预计超支 ¥920')
    p.close()
    bill=dict(id='plan',date='2026-12-20',anchor=20,type='expense',category='通讯',amount=5000,account='钱包')
    duplicate=dict(bill,id='reserved',note='#固定')
    upcoming=dict(bill,id='plan2',date='2026-12-25',anchor=25,amount=7000)
    p=scenario('2026-12-15',[rent,variable,duplicate],[bill,upcoming])
    click('#nav-stats')
    click('[data-open-stat-page=budget]')
    click('.rp-projection summary')
    expect('#report-budget','待付 ¥120','预计月底支出 ¥5,040','¥55.00')
    p.close()
    p=scenario('2024-02-29',[dict(variable,date='2024-02-29',amount=290000)],[])
    click('#nav-stats')
    click('.month-link')
    expect('#report-stats','日均支出','¥100','暂无对比')
    click('[data-rp=fullMonth][data-value=no]')
    click('[data-open-stat-page=history]')
    expect('#report-history','结余率','—','−¥2,900')
    click('#view-history [data-back-stat-page]')
    click('[data-open-stat-page=budget]')
    expect('#report-budget','月末剩余','1,100.00','时间已过 100%')
    assert '预计月底支出' not in p.locator('#report-budget').inner_text()
    assert not errors,errors
    print('Recurring bills, one-time costs, leap day, zero income and month-end passed')
    p.close()
    # Long amounts and the grouped tail must remain readable and navigable.
    cats=['超长的自定义分类名称','餐饮','购物','交通','娱乐','通讯','医疗']
    sample=[dict(variable,id=str(i+1),category=cat,amount=n)
            for i,(cat,n) in enumerate(zip(cats,[91239876543,50000,40000,30000,20000,2000,1]))]
    p=scenario('2026-12-15',sample,[])
    p.set_viewport_size(dict(width=320,height=780))
    click('#nav-stats')
    assert p.locator('#report-stats .month-dial b').inner_text()=='7'
    assert p.locator('.month-row').count()==6
    expect('.month-row:last-child','其余 2 类','¥20.01')
    assert p.locator('.month-row b,.month-balance b,.month-readout strong').evaluate_all(
        'els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)')
    click('.month-row[data-value=groups]')
    assert p.evaluate('document.activeElement.dataset.value')=='通讯'
    assert p.locator('#report-stats [data-rp=cat]').count()==7
    click('[data-rp=fullMonth][data-value=no]')
    p.evaluate("document.documentElement.style.fontSize='32px'")
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print('Long amounts, grouped categories and large text passed')
    browser.close()
