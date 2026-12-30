"""Regression checks for the revised Android ledger interaction rules, using isolated data."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ENTRY=(Path(__file__).resolve().parents[1]/"dist"/"index.html").as_uri()
with sync_playwright() as p:
 browser=p.chromium.launch()
 page=browser.new_page(viewport={"width":412,"height":915},reduced_motion="reduce")
 page.set_default_timeout(5000)
 page.goto(ENTRY)
 page.locator("#navAdd").click()
 page.locator("#fAmount").fill("-1")
 assert page.locator("#fAmount").get_attribute("aria-invalid")=="true"
 page.locator("#fAmount").fill("19")
 page.locator("#recordExtra summary").click()
 page.locator("#fNote").fill("draft\nsecond line")
 assert "23" in page.locator("#fNoteCount").inner_text()
 page.keyboard.press("Escape")
 page.locator("#navAdd").click()
 assert page.locator("#fAmount").input_value()=="19"
 assert page.locator("#fNote").input_value()=="draft\nsecond line"
 page.locator("#addSave").click()
 assert len(page.evaluate("JSON.parse(localStorage.visual_ledger_v1).records"))==1
 page.locator("#navAdd").click()
 assert page.locator("#fAmount").input_value()==""
 page.keyboard.press("Escape")
 page.locator("#nav-details").click()
 assert page.locator("#filterSearch").evaluate("(e)=>e.labels.length>0")
 page.locator("#filterSearch").fill("nothing-matches")
 page.locator("[data-empty-clear]").click()
 assert page.locator("#filterSearch").input_value()==""
 assert page.locator("#filterSearch").evaluate("(e)=>document.activeElement===e")
 page.locator("[data-type=expense]").click()
 page.locator("[data-clear-filter=type]").click()
 assert page.locator("#filterSearch").evaluate("(e)=>document.activeElement===e")
 page.locator("#nav-data").click()
 destination=page.locator(".management-nav").get_by_role("button",name="备份恢复",exact=True)
 if not destination.is_visible():
     back=page.locator('#ledgerBack')
     if back.is_visible(): back.click()
 if destination.is_visible(): destination.click()
 with page.expect_download() as event:
  page.locator("#btnExport").click()
 backup=Path(event.value.path()).read_bytes()
 assert len(json.loads(backup)["records"])==1
 page.evaluate("""()=>{
 const descriptor=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');window.taskMessages=[];
 Object.defineProperty(Node.prototype,'textContent',{...descriptor,set(value){if(this.id==='dataTaskStatus')window.taskMessages.push(value);descriptor.set.call(this,value);}});
 }""")
 page.locator("#fileInput").set_input_files({"name":"confirm.json","mimeType":"application/json","buffer":backup})
 page.locator("#confirmOk").click()
 assert "已取消导入" not in page.evaluate("window.taskMessages")
 page.locator('#ledgerBack').click()
 assert page.locator('#accountOpeningForm').is_hidden()
 page.locator('#navAdd').click()
 page.locator('#fAmount').fill('1.001')
 page.locator('#addSave').click()
 assert page.locator('#fAmount').get_attribute('aria-invalid')=='true'
 assert '两位小数' in page.locator('#ledger-form-error').inner_text()
 assert len(page.evaluate('JSON.parse(localStorage.visual_ledger_v1).records'))==1
 page.keyboard.press('Escape')
 destination=page.locator(".management-nav").get_by_role("button",name="备份恢复",exact=True)
 if not destination.is_visible():
     back=page.locator('#ledgerBack')
     if back.is_visible(): back.click()
 if destination.is_visible(): destination.click()

 page.locator("#fileInput").set_input_files({"name":"invalid.json","mimeType":"application/json","buffer":b'{"amountUnit":"cent","records":[{"date":"bad","amount":100}]}'})
 page.locator("#retryTask").wait_for()
 assert "导入失败" in page.locator("#dataTaskStatus").inner_text()
 assert "正在" not in page.locator("#dataTaskStatus").inner_text()
 page.locator("#retryTask").click()
 page.get_by_text("导入失败：文件里没有可用的记录，请检查文件后重试。",exact=True).first.wait_for()
 assert len(page.evaluate("JSON.parse(localStorage.visual_ledger_v1).records"))==1
 assert page.locator("#dataTaskStatus").get_attribute("aria-busy") is None
 page.locator("#fileInput").set_input_files({"name":"test.json","mimeType":"application/json","buffer":backup})
 page.locator("#confirmCancel").click()
 assert "已取消导入" in page.locator("#dataTaskStatus").inner_text()
 assert len(page.evaluate("JSON.parse(localStorage.visual_ledger_v1).records"))==1
 page.evaluate("""()=>{
 const records=Array.from({length:60},(_,i)=>({id:'scroll-'+i,date:'2026-12-01',type:'expense',category:'餐饮',amount:100,note:'长列表测试'}));
 localStorage.setItem('visual_ledger_v1',JSON.stringify(records));
 }""")
 page.reload()
 page.locator("#nav-details").click()
 page.evaluate("()=>new Promise(requestAnimationFrame)")
 page.evaluate("window.scrollTo(0,350)")
 position=page.evaluate("window.scrollY")
 assert position>100
 page.locator("#nav-data").click()
 page.locator("#nav-details").click()
 page.wait_for_function("(position)=>Math.abs(window.scrollY-position)<2",arg=position)
 page.locator("#detailList .row-edit").first.click()
 page.locator("#fAmount").fill("77")
 page.keyboard.press("Escape")
 page.locator("#detailList .row-edit").first.click()
 assert page.locator("#fAmount").input_value()=="77"
 page.locator("#editDelete").click()
 page.locator("#confirmOk").click()
 assert page.locator("#detailList .row-edit:focus").count()==1
 page.locator("#toastAct").focus()
 page.wait_for_timeout(6200)
 assert page.locator("#toastAct").is_visible()
 assert page.locator("#toastAct").evaluate("(e)=>document.activeElement===e")
 page.locator("#toastAct").click()
 assert page.locator("#detailList .row-edit:focus").count()==1
 # Test the native JS bridge contracts without claiming Android device coverage.
 native=browser.new_context(viewport={"width":412,"height":915},reduced_motion="reduce")
 native.add_init_script("""window.__saved=[];window.__cancel=true;
 window.Capacitor={isNativePlatform:()=>true,Plugins:{
 App:{addListener:(name,fn)=>{window.__back=fn;},exitApp:()=>{window.__exited=true;}},
 LedgerBackup:{backupStatus:async()=>({enabled:false}),save:async(args)=>{
   window.__saved.push(args);return {cancelled:window.__cancel};
 }}
 }};""")
 app=native.new_page();app.goto(ENTRY);app.set_default_timeout(5000)
 app.locator("#nav-data").click()
 destination=app.locator(".management-nav").get_by_role("button",name="备份恢复",exact=True)
 if not destination.is_visible():
     back=app.locator('#ledgerBack')
     if back.is_visible(): back.click()
 if destination.is_visible(): destination.click()
 app.locator("#btnExport").click()
 app.get_by_text("已取消导出",exact=True).wait_for()
 app.evaluate("()=>{window.Capacitor.Plugins.LedgerBackup.save=async()=>{throw Error('test failure')};}")
 app.locator("#btnExport").click()
 app.locator("#retryTask").wait_for()
 assert app.locator("#persistentMessage p").count()==1
 app.evaluate("()=>{window.__cancel=false;window.Capacitor.Plugins.LedgerBackup.save=async()=>({cancelled:false});}")
 app.locator("#retryTask").click()
 app.get_by_text("文件已写入 · 0 笔",exact=True).first.wait_for()
 assert app.locator("#persistentFeedback").is_hidden()
 app.locator("#navAdd").click()
 app.locator("#fAmount").fill("42")
 app.evaluate("window.__back()")
 assert app.locator("#overlay").is_hidden()
 app.locator("#navAdd").click()
 assert app.locator("#fAmount").input_value()=="42"
 app.evaluate("window.__back()")
 app.evaluate("window.__back()")
 assert app.locator(".management-nav").is_visible()
 app.evaluate("window.__back()")
 assert app.locator("#view-overview").is_visible()
 app.evaluate("window.__back()")
 assert app.evaluate("window.__exited")
 native.close()
 failed=browser.new_page()
 failed.goto(ENTRY)
 failed.evaluate("localStorage.setItem('visual_ledger_v1','broken-json')")
 failed.reload()
 assert failed.locator("#mExpenseBig").inner_text()=="无法读取"
 assert failed.locator("#recentList [data-empty-retry]").count()==1
 failed.locator("#nav-stats").click()
 assert failed.locator("#view-stats .read-failure").is_visible()
 assert failed.locator("#statsMonthIncome").is_hidden()
 assert failed.locator("#statsMonthIncome").inner_text()=="无法读取"
 failed.locator("#nav-data").click()
 destination=failed.locator(".management-nav").get_by_role("button",name="分类管理",exact=True)
 if not destination.is_visible():
     back=failed.locator('#ledgerBack')
     if back.is_visible(): back.click()
 if destination.is_visible(): destination.click()
 assert failed.locator("[data-remove-category]").first.is_disabled()
 failed.locator("#categorySettingsType").select_option("income")
 assert failed.locator("[data-remove-category]").first.is_disabled()
 failed.close()
 page.close()
 browser.close()
 print("Draft, inline validation, counters, search, focus, import/export, cancel, failure state and native-back contracts passed")
