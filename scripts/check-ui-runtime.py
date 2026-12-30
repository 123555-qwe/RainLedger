"""Checks built UI labels, input sizes, touch targets, and overflow using isolated Chrome."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

CHECK = r"""() => {
 const issues=[];
 for(const el of document.querySelectorAll('input,select,textarea')){
  if(!el.getClientRects().length||el.disabled||el.type==='hidden')continue;
  if(!el.labels?.length&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby'))issues.push('Unnamed '+el.id);
  if(parseFloat(getComputedStyle(el).fontSize)<16)issues.push('Small font '+el.id);
  if(el.getBoundingClientRect().height<56)issues.push('Short input '+el.id);
 }
 for(const el of document.querySelectorAll('button,a,summary,[role=button]')){
  if(!el.getClientRects().length||el.disabled)continue;
  const r=el.getBoundingClientRect();
  if(r.width<48||r.height<48)issues.push('Small target '+(el.id||el.textContent.trim()));
 }
 for(const parent of document.querySelectorAll('body *')){
  const controls=Array.from(parent.children).filter(e=>e.matches('button,input,select,textarea,a')&&e.getClientRects().length&&!e.disabled);
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
   const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect();
   const verticalOverlap=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
   const horizontalOverlap=Math.min(a.right,b.right)-Math.max(a.left,b.left);
   const x=Math.max(a.left,b.left)-Math.min(a.right,b.right);
   const y=Math.max(a.top,b.top)-Math.min(a.bottom,b.bottom);
   if(verticalOverlap>1&&x>=0&&x<7.9||horizontalOverlap>1&&y>=0&&y<7.9){
    issues.push('Gap '+x.toFixed(1)+','+y.toFixed(1)+' Tight controls '+(controls[i].id||controls[i].textContent.trim())+' / '+(controls[j].id||controls[j].textContent.trim()));
   }
  }
 }
 const parseColor=value=>(value.match(/[\d.]+/g)||[]).map(Number);
 const luminance=color=>color.slice(0,3).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
 const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
 for(const panel of document.querySelectorAll('.hero-money,.lockup-name')){
  if(!panel.getClientRects().length)continue;
  const background=parseColor(getComputedStyle(panel).backgroundColor);
  if(background.length<3){issues.push('Unknown image text background');continue;}
  const alpha=background[3]??1;
  // A white image is the brightest possible background under these dark overlays.
  let imageBrightest=[255,255,255];
  // The open hero uses one shared scrim behind both its brand and its readout.
  // Verify every gradient endpoint against a white image, then compose the panel.
  const scrim=panel.closest('.hero-main');
  if(scrim){
   const colors=Array.from(getComputedStyle(scrim).backgroundImage.matchAll(/rgba?[(][^)]*[)]/g),m=>parseColor(m[0]));
   if(colors.length)imageBrightest=[0,1,2].map(i=>Math.max(...colors.map(c=>c[i]*(c[3]??1)+255*(1-(c[3]??1)))));
  }
  const brightest=background.slice(0,3).map((value,i)=>value*alpha+imageBrightest[i]*(1-alpha));
  for(const text of panel.querySelectorAll('*')){
   if(!text.getClientRects().length||!Array.from(text.childNodes).some(node=>node.nodeType===3&&node.textContent.trim()))continue;
   const style=getComputedStyle(text),color=parseColor(style.color);
   const textAlpha=color[3]??1;
   const foreground=color.slice(0,3).map((value,index)=>value*textAlpha+brightest[index]*(1-textAlpha));
   const size=parseFloat(style.fontSize),weight=Number(style.fontWeight);
   const minimum=size>=24||size>=18.667&&weight>=700?3:4.5;
   if(contrast(foreground,brightest)<minimum)issues.push('Image text contrast '+(text.id||text.className));
  }
 }

 const mix=(color,back)=>color.slice(0,3).map((v,i)=>v*(color[3]??1)+back[i]*(1-(color[3]??1)));
 const backgroundCache=new WeakMap();
 function backgroundBounds(el){
  if(el&&backgroundCache.has(el))return backgroundCache.get(el);
  if(!el)return {low:[255,255,255],high:[255,255,255]};
  const parent=backgroundBounds(el.parentElement),style=getComputedStyle(el);
  const base=parseColor(style.backgroundColor);
  let low=mix(base,parent.low),high=mix(base,parent.high);
  const colors=Array.from(style.backgroundImage.matchAll(/rgba?[(][^)]*[)]/g),m=>parseColor(m[0]));
  if(style.backgroundImage.includes('url(')){low=[0,0,0];high=[255,255,255];}
  if(colors.length){
   const lows=colors.map(color=>mix(color,low)),highs=colors.map(color=>mix(color,high));
   low=[0,1,2].map(i=>Math.min(...lows.map(c=>c[i])));
   high=[0,1,2].map(i=>Math.max(...highs.map(c=>c[i])));
  }
  const result={low,high};backgroundCache.set(el,result);
  return result;
 }
 for(const control of document.querySelectorAll('button,a,summary,input,select,textarea')){
  if(!control.getClientRects().length||control.disabled||control.closest('[inert]'))continue;
  const style=getComputedStyle(control),foreground=parseColor(style.color);
  if(foreground.length<3)continue;
  const backgrounds=backgroundBounds(control);
  const low=contrast(mix(foreground,backgrounds.low),backgrounds.low);
  const high=contrast(mix(foreground,backgrounds.high),backgrounds.high);
  const size=parseFloat(style.fontSize),minimum=size>=24||size>=18.667&&Number(style.fontWeight)>=700?3:4.5;
  if(Math.min(low,high)<minimum)issues.push('Control contrast '+(control.id||control.textContent.trim())+' '+Math.min(low,high).toFixed(2)+' bounds='+JSON.stringify(backgrounds));
 }

 for(const control of document.querySelectorAll('input,select,textarea,:focus-visible')){
  if(!control.getClientRects().length||control.disabled||control.closest('[inert]'))continue;
  const style=getComputedStyle(control);
  if(control.matches('input,select,textarea')){
   const surface=backgroundBounds(control),edge=parseColor(style.borderTopColor);
   if(parseFloat(style.borderTopWidth)>0&&edge.length>=3){
    const low=contrast(mix(edge,surface.low),surface.low);
    const high=contrast(mix(edge,surface.high),surface.high);
    if(Math.min(low,high)<3)issues.push('Input boundary contrast '+control.id+' '+Math.min(low,high).toFixed(2));
   }
  }
  if(control.matches(':focus-visible')){
   const outline=parseColor(style.outlineColor),surface=backgroundBounds(control.parentElement);
   if(style.outlineStyle==='none'||parseFloat(style.outlineWidth)<3){
    issues.push('Missing 3px focus '+(control.id||control.className));
   }else if(outline.length>=3){
    const ratio=Math.min(contrast(mix(outline,surface.low),surface.low),contrast(mix(outline,surface.high),surface.high));
    if(ratio<3)issues.push('Focus contrast '+(control.id||control.className)+' '+ratio.toFixed(2)+' outline='+style.outlineColor+' background='+JSON.stringify(surface));
   }
  }
 }
 for(const chip of document.querySelectorAll('#filterChips .chip')){
  if(!chip.getClientRects().length)continue;
  const range=document.createRange();range.selectNodeContents(chip);
  const text=range.getBoundingClientRect(),box=chip.getBoundingClientRect();
  if(range.getClientRects().length!==1||text.left<box.left||text.right>box.right)issues.push('Wrapped filter chip '+chip.textContent.trim());
 }
 for(const row of document.querySelectorAll('.row')){
  if(!row.getClientRects().length)continue;
  const date=row.querySelector('.row-log'),main=row.querySelector('.row-main');
  if(date&&main){
   const range=document.createRange();range.selectNodeContents(date);
   const a=range.getBoundingClientRect(),b=main.getBoundingClientRect();
   if(Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1&&a.right>b.left+1)issues.push('Ledger date overlaps category');
  }
  const edit=row.querySelector('.row-edit');
  if(edit){
   const range=document.createRange();range.selectNodeContents(edit);
   if(range.getClientRects().length!==1)issues.push('Wrapped ledger edit action');
  }
 }
 for(const button of document.querySelectorAll('button')){
  if(button.getClientRects().length&&/保存|添加|新增|确认替换/.test(button.textContent))issues.push('Non-terminal button wording '+button.id);
 }
 if(document.documentElement.scrollWidth>innerWidth)issues.push('Overflow: '+Array.from(document.querySelectorAll('body *')).filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+1).slice(-8).map(e=>e.id||e.className).join(', '));
 return issues;
}"""
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--font-scale",type=float,default=1.0)
parser.add_argument("--states",action="store_true",help="Check hover and focus contrast using CDP forced pseudo states")
args=parser.parse_args()
if args.font_scale<=0:
 parser.error("--font-scale must be positive")

with sync_playwright() as p:
 browser=p.chromium.launch(timeout=12000)
 entry=(Path(__file__).resolve().parents[1]/"dist"/"index.html").as_uri()
 for width in (320,412,419,1280):
  page=browser.new_page(viewport={"width":width,"height":915},reduced_motion="reduce")
  page.set_default_timeout(5000)
  page.goto(entry)
  page.evaluate("""() => {
    const records=[];
    const now=new Date();
    for(let index=0;index<12;index++){
      const date=new Date(now.getFullYear(),now.getMonth()-index,1);
      const month=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
      records.push({id:'income-'+index,date:month+'-01',type:'income',category:'工资',amount:200000,note:'模拟收入'});
      records.push({id:'expense-'+index,date:month+'-02',type:'expense',category:'餐饮',amount:120000,note:'模拟支出'});
    }
    localStorage.setItem('visual_ledger_v1',JSON.stringify(records));
  }""")
  page.reload()
  page.evaluate("(scale)=>document.documentElement.style.fontSize=(16*scale)+'px'",args.font_scale)
  page.keyboard.press("Tab")
  assert page.locator(".skip-link").evaluate("(e)=>document.activeElement===e")
  page.keyboard.press("Enter")
  assert page.locator("#mainContent").evaluate("(e)=>document.activeElement===e")
  session=page.context.new_cdp_session(page)
  session.send("DOM.enable")
  session.send("CSS.enable")
  def check(label):
   issues=page.evaluate(CHECK)
   assert not issues,(width,label,issues)
   if not args.states:
    return
   controls=page.locator("button:visible,a:visible,input:visible,select:visible,textarea:visible,summary:visible")
   for index in range(controls.count()):
    control=controls.nth(index)
    if control.is_disabled() or control.evaluate("(e)=>!!e.closest('[inert]')"):
     continue
    marker="state-probe-"+str(index)
    control.evaluate("(e,value)=>e.setAttribute('data-state-probe',value)",marker)
    root=session.send("DOM.getDocument")["root"]["nodeId"]
    node=session.send("DOM.querySelector",{"nodeId":root,"selector":'[data-state-probe="'+marker+'"]'})["nodeId"]
    try:
     for pseudo in ("hover","focus-visible","active"):
      session.send("CSS.forcePseudoState",{"nodeId":node,"forcedPseudoClasses":["focus","focus-visible"] if pseudo=="focus-visible" else ["hover","active"] if pseudo=="active" else [pseudo]})
      control.evaluate("(e)=>e.getAnimations().forEach(animation=>{if(Number.isFinite(animation.effect.getComputedTiming().endTime))animation.finish();})")
      issues=page.evaluate(CHECK)
      assert not issues,(width,label,pseudo,control.get_attribute("id"),issues)
    finally:
     session.send("CSS.forcePseudoState",{"nodeId":node,"forcedPseudoClasses":[]})
     control.evaluate("(e)=>e.removeAttribute('data-state-probe')")
  for name in ("overview","details","stats","data"):
   page.locator("#nav-"+name).click()
   check(name)
  for subpage in ("trend","history","budget"):
   page.locator("#nav-stats").click()
   page.locator('#view-stats [data-open-stat-page="'+subpage+'"]').first.click()
   page.evaluate("document.querySelectorAll('.view:not([hidden]) details').forEach(e=>e.open=true)")
   check(subpage)
  page.locator("#nav-data").click()
  for label in ("周期账单","分类管理","备份恢复","其他设置"):
   destination=page.locator(".management-nav").get_by_role("button",name=label,exact=True)
   if not destination.is_visible():
       back=page.locator('#ledgerBack')
       if back.is_visible(): back.click()
   destination.click()
   page.evaluate("document.querySelectorAll('.management-panel:not([hidden]) details').forEach(e=>e.open=true)")
   check(label)
  page.locator("#btnReset").click()
  assert page.locator("#panelConfirm").get_attribute("aria-describedby")=="confirmDesc"
  assert "替换" in page.locator("#confirmDesc").inner_text() or "顶替" in page.locator("#confirmDesc").inner_text()
  check("destructive confirmation")
  page.locator("#confirmCancel").click()
  page.locator("#navAdd" if width<=900 else "#btnAdd").click()
  check("record dialog")
  assert page.locator("#fAmount").evaluate("(e)=>document.activeElement===e")
  assert page.locator(".shell").evaluate("(e)=>e.inert")
  page.locator("#addSave").focus()
  page.keyboard.press("Tab")
  assert page.locator("#addClose").evaluate("(e)=>document.activeElement===e")
  page.locator("#addSave").click()
  assert page.locator("#fAmount").get_attribute("aria-invalid") == "true"
  description=page.locator("#fAmount").get_attribute("aria-describedby")
  assert page.locator("#"+description).is_visible()
  page.locator("#fAmount").fill("10")
  assert page.locator("#fAmount").get_attribute("aria-invalid") is None
  assert page.locator(".form-feedback").count()==0
  page.keyboard.press("Escape")
  assert not page.locator(".shell").evaluate("(e)=>e.inert")
  assert page.locator("#navAdd" if width<=900 else "#btnAdd").evaluate("(e)=>document.activeElement===e")
  page.locator("#mobileCommand" if width<=900 else "#btnCommand").click()
  check("terminal menu")
  page.locator("#toolsCommand").click()
  check("command dialog")
  page.locator("#cmdInput").focus()
  assert page.locator("#cmdInput").evaluate("(e)=>parseFloat(getComputedStyle(e).outlineWidth)>=3")
  assert page.locator("#cmdInput").evaluate("(e)=>getComputedStyle(e).outlineStyle!='none'")
  page.close()
  print(str(width)+"px runtime checks passed",flush=True)
 browser.close()
