"""Regression cases for expense aliases, report formatting and the Android entry sheet."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
dest=root/'artifacts'/'ledger-drawer'
dest.mkdir(exist_ok=True,parents=True)
def row(i,category,amount,kind='expense',date='2026-12-17'):
    return dict(id=str(i),date=date,type=kind,category=category,amount=amount,note='',account='默认账户',toAccount='')
records=[row(i,'其他支出',i*100+10) for i in range(1,6)]
records.extend([row('d','其他',87000),row('m','餐饮',11940),row('u','其他支出',200000,'income'),row('x','洗澡',1230,date='2026-11-01'),row('i','薪资',160000,'income','2026-11-02')])
ledger=dict(version=2,amountUnit='cent',records=records,categorySettings=dict(expense=['居住','餐饮','交通','购物','娱乐','学习','医疗','通讯','其他','其他支出'],income=['薪资','其他支出']),budgetHistory={},categoryBudgets={'其他':{'2026-08':60000,'2026-12':0},'其他支出':{'2026-10':2500,'2026-11':2000}},recurring=[dict(row('r','其他支出',300,date='2027-01-01'),anchor=1)])
raw=json.dumps(ledger,ensure_ascii=False)
errors=[]
with sync_playwright() as w:
    b=w.chromium.launch()
    def fresh(width=412,height=915):
        p=b.new_page(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True,reduced_motion='reduce')
        p.clock.set_fixed_time('2026-12-19T04:00:00Z')
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(5000)
        p.goto((root/'dist/index.html').as_uri())
        return p
    def shot(key):
        p.wait_for_timeout(100)
        p.screenshot(path=dest/f'{key}-{width}.png')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),key
    def read():
        return p.evaluate('JSON.parse(localStorage.visual_ledger_v1)')
    def migration():
        current=read()
        assert len(current['records'])==len(records)
        assert current['records']==[dict(r,category='其他') if r['category']=='其他支出' and r['type']=='expense' else r for r in records]
        assert current['categorySettings']['expense']==ledger['categorySettings']['expense'][:-1]
        assert current['categorySettings']['income']==ledger['categorySettings']['income']
        assert current['recurring'][0]['category']=='其他'
        assert current['categoryBudgets']=={'其他':{'2026-08':60000,'2026-10':62500,'2026-11':62000,'2026-12':2000}}
    for width,height in [(412,915),(320,720),(390,844)]:
        p=fresh(width,height)
        p.evaluate('raw=>localStorage.setItem("visual_ledger_v1",raw)',raw)
        p.reload()
        migration()
        p.reload()
        migration()
        assert p.evaluate('localStorage.visual_ledger_v1_before_expense_alias_v1')==raw
        shot('overview')
        p.tap('#navAdd')
        assert p.locator('#quickCats button').all_text_contents()==ledger['categorySettings']['expense'][:-1]
        shot('entry')
        assert abs(p.locator('#panelAdd').evaluate('el=>el.getBoundingClientRect().bottom-innerHeight'))<=1
        assert p.locator('.seg button.is-active').evaluate('el=>getComputedStyle(el).backgroundColor')!=p.locator('#quickCats [aria-pressed=true]').evaluate('el=>getComputedStyle(el).backgroundColor')
        p.set_viewport_size(dict(width=width,height=410))
        p.fill('#fAmount','26.80')
        shot('keyboard')
        assert p.locator('#addSave').evaluate('el=>el.getBoundingClientRect().bottom<=innerHeight')
        p.set_viewport_size(dict(width=width,height=height))
        p.keyboard.press('Escape')
        p.tap('#nav-details')
        shot('details')
        assert p.locator('.month-group-head time').first.inner_text()=='12.17'
        assert p.locator('#detailList .row+.row').first.evaluate("el=>parseFloat(getComputedStyle(el,'::before').width)>100")
        p.tap('#nav-stats')
        shot('stats')
        assert p.locator('#statsMonth option:checked').inner_text()=='2026年12月（本月）'
        p.tap('.month-link')
        assert '12.01 – 12.19' in p.locator('#report-stats').inner_text()
        p.tap('.rp-up')
        assert p.locator('.month-row [data-value="洗澡"],.month-row[data-value="洗澡"]').count()==0
        assert p.locator('.month-row b').all_inner_texts()==['¥885.50','¥119.40']
        p.tap('[data-open-stat-page=history]')
        shot('history')
        assert p.locator('button.rp-history').first.locator('span').nth(1).inner_text()=='2,000.00'
        assert '2026.11.01 – 2026.12.17' in p.locator('#report-history').inner_text()
        p.tap('#nav-stats')
        p.tap('[data-open-stat-page=budget]')
        p.tap('[data-rp=limit]')
        p.wait_for_timeout(180)
        p.set_viewport_size(dict(width=width,height=380))
        p.wait_for_timeout(240)
        shot('budget-keyboard')
        assert p.evaluate("""()=>{
          const field=document.getElementById("budgetInput").getBoundingClientRect();
          return field.top>=0 && field.bottom<document.querySelector('.nav').getBoundingClientRect().top;
        }""")
        p.press('#budgetInput','Enter')
        p.wait_for_timeout(150)
        assert p.evaluate("document.querySelector('#monthlyBudgetError').getBoundingClientRect().bottom<document.querySelector('.nav').getBoundingClientRect().top")
        p.fill('#budgetInput','1')
        p.fill('#budgetInput','')
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(220)
        shot('budget')
        top=p.locator('#budgetInput').bounding_box()['y']
        p.tap('#btnBudget')
        shot('invalid')
        assert p.locator('#budgetInput').get_attribute('aria-invalid')=='true'
        assert p.locator('#budgetInput').get_attribute('aria-describedby')=='monthlyBudgetError'
        assert p.locator('#monthlyBudgetError').inner_text()=='请输入月度额度'
        assert p.locator('.form-feedback:visible,#toast:visible,#persistentFeedback:visible').count()==0
        assert abs(p.locator('#budgetInput').bounding_box()['y']-top)<1
        assert p.evaluate("document.querySelector('#monthlyBudgetError').getBoundingClientRect().bottom<document.querySelector('.nav').getBoundingClientRect().top")
        for value in ['-1','0','12.005','1e3']:
            p.fill('#budgetInput',value)
            p.tap('#btnBudget')
            assert p.locator('#budgetInput').get_attribute('aria-invalid')=='true'
            assert read()['budgetHistory']=={}
        p.fill('#budgetInput','1028.06')
        assert p.locator('#monthlyBudgetError').inner_text()==''
        p.press('#budgetInput','Enter')
        assert read()['budgetHistory']=={'2026-12':102806}
        p.tap('#nav-data')
        p.tap('[aria-controls=management-backups]')
        for method in ('replace','merge'):
            p.select_option('#importMode',method)
            p.locator('#fileInput').set_input_files(dict(name='old.json',mimeType='application/json',buffer=raw.encode()))
            p.tap('#confirmOk')
            migration()
        assert p.evaluate('localStorage.visual_ledger_v1_before_expense_alias_v1')==raw
        p.close()
        print(width,'migration, import, drawer, reports, budget passed',flush=True)
    p=fresh()
    p.evaluate("""raw=>{
        localStorage.setItem('visual_ledger_v1',raw)
    }""",raw)
    p.add_init_script("""const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k==='visual_ledger_v1_before_expense_alias_v1')throw new DOMException('full','QuotaExceededError');
        return original.call(this,k,v);
      }""")
    p.reload()
    assert p.evaluate('localStorage.visual_ledger_v1')==raw
    p.close()
    print('Original ledger preserved when the pre-migration copy cannot be written')
    assert not errors,errors
    b.close()
