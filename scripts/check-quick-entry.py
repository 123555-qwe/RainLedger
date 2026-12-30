from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as w:
 b=w.chromium.launch()
 for width in [390,320,430]:
  p=b.new_page(viewport=dict(width=width,height=844 if width!=320 else 640),reduced_motion='reduce')
  p.set_default_timeout(2500)
  errors=[]
  p.on('pageerror',lambda e:errors.append(e))
  p.goto((root/'dist/index.html').as_uri())
  def shot(name):
   p.wait_for_timeout(180)
   p.screenshot(path=str(root/f'artifacts/new-{name}-{width}.png'))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  def rows():return p.evaluate('JSON.parse(localStorage.visual_ledger_v1).records')
  p.click('#navAdd')
  shot('add')
  assert p.is_hidden('#fAccount') and p.is_visible('#quickCats')
  p.fill('#fAmount','12.345')
  p.click('#addSave')
  assert p.is_visible('#panelAdd')
  p.fill('#fAmount','12.34')
  p.locator('#quickCats button',has_text='餐饮').click()
  p.click('#addClose')
  p.click('#navAdd')
  assert p.input_value('#fAmount')=='12.34'
  assert p.locator('#quickCats [aria-pressed=true]').inner_text()=='餐饮'
  p.click('#addSave')
  assert rows()[0]['amount']==1234 and rows()[0]['category']=='餐饮'
  p.click('#navAdd')
  p.click('#typeIncome')
  p.fill('#fAmount','5600')
  p.press('#fAmount','Enter')
  assert any(r['amount']==560000 and r['type']=='income' for r in rows())
  p.click('#navAdd')
  p.click('#typeTransfer')
  p.fill('#fToAccount','银行卡')
  p.fill('#fAmount','50')
  p.click('#addSave')
  assert len(rows())==3
  p.reload()
  for k in ['overview','stats','data','details']:
   p.click('#nav-'+k)
   shot(k)
  p.locator('#detailList .row',has_text='餐饮').locator('.row-edit').click()
  p.fill('#fAmount','15')
  p.click('#addSave')
  assert len(rows())==3 and any(r['amount']==1500 for r in rows())
  assert p.is_hidden('#overlay')
  p.click('#navAdd')
  p.click('#typeTransfer')
  assert p.is_hidden('#addNext')
  p.click('#typeExpense')
  p.locator('#quickCats button',has_text='医疗').click()
  p.click('#recordExtraLabel')
  today=p.input_value('#fDate')
  p.fill('#fDate','2025-06-01')
  p.fill('#fNote','首笔备注')
  p.fill('#fAmount','12.345')
  p.click('#addNext')
  assert len(rows())==3
  p.fill('#fAmount','12.34')
  p.click('#addNext')
  assert len(rows())==4 and rows()[0]['note']=='首笔备注'
  assert p.input_value('#fAmount')==p.input_value('#fNote')==''
  assert p.locator('#fAmount:focus').count()==1
  assert p.input_value('#fDate')=='2025-06-01'
  assert p.locator('#quickCats [aria-pressed=true]').inner_text()=='医疗'
  p.fill('#fAmount','0.01')
  p.press('#fAmount','Shift+Enter')
  assert len(rows())==5 and rows()[0]['amount']==1 and rows()[0]['note']==''
  assert rows()[0]['date']=='2025-06-01' and rows()[0]['category']=='医疗'
  p.click('#addClose')
  p.click('#navAdd')
  assert p.input_value('#fDate')==today
  p.click('#typeIncome')
  p.fill('#fAmount','77')
  p.click('#addNext')
  assert len(rows())==6 and rows()[0]['type']=='income'
  p.fill('#fAmount','23')
  p.press('#fAmount','Enter')
  assert p.is_hidden('#overlay') and len(rows())==7
  assert not errors,errors
  print(width,'OK')
 p=b.new_page(viewport=dict(width=320,height=640),reduced_motion='reduce')
 p.set_default_timeout(3000)
 p.goto((root/'dist/index.html').as_uri())
 p.evaluate("""() => {
   const cats=Array.from({length:12},(_,i)=>'自定义'+i)
   localStorage.setItem('visual_ledger_v1', JSON.stringify({version:2,budgetHistory:{},records:[
    {id:'old',type:'expense',category:'历史类别',date:'2026-01-02',note:'旧备注',amount:12345,account:'旧银行卡'}],
    categorySettings:{income:['工资'],expense:cats},openingBalances:{'旧银行卡':98765}}))
 }""")
 p.reload()
 p.click('#nav-details')
 p.click('#detailList .row-edit')
 p.wait_for_selector('#panelAdd')
 assert p.input_value('#fCategory')=='历史类别'
 assert p.locator('#quickCats [aria-pressed=true]').inner_text()=='历史类别'
 p.fill('#fAmount','25.60')
 p.click('#addSave')
 old=rows()[0]
 assert (old['account'],old['category'],old['amount'],old['note'])==('旧银行卡','历史类别',2560,'旧备注')
 assert p.evaluate("JSON.parse(localStorage.visual_ledger_v1).openingBalances['旧银行卡']")==98765
 p.click('#nav-data')
 p.click('#navAdd')
 assert p.is_hidden('#fCategory') and p.locator('#quickCats button').count()==10
 p.click('#moreCats')
 assert p.locator('#moreCats').get_attribute('aria-expanded')=='true'
 p.locator('#quickCats button').get_by_text('自定义11',exact=True).click()
 assert p.locator('#moreCats').get_attribute('aria-expanded')=='false'
 assert p.locator('#quickCats [aria-pressed=true]').inner_text()=='自定义11'
 p.fill('#fAmount','0.01')
 p.click('#addSave')
 assert any(r['amount']==1 and r['category']=='自定义11' for r in rows())
 print('Custom categories, legacy record and cent precision passed')


 p=b.new_page(viewport=dict(width=360,height=780),is_mobile=True,has_touch=True)
 p.set_default_timeout(3000)
 p.goto((root/'dist/index.html').as_uri())
 p.tap('#navAdd')
 p.set_viewport_size(dict(width=360,height=410))
 p.fill('#fAmount','28.80')
 assert p.locator('#quickCats').evaluate("grid=>grid.getBoundingClientRect().bottom<=document.querySelector('#panelAdd .panel-actions').getBoundingClientRect().top")
 p.locator('#quickCats button',has_text='医疗').tap()
 p.screenshot(path=str(root/'artifacts/keyboard-preview.png'))
 p.tap('#addSave')
 assert rows()[0]['amount']==2880 and rows()[0]['category']=='医疗'
 print('Compact touch layout passed')
