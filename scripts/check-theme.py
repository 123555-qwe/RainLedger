"""Theme contracts and visual evidence, using isolated synthetic ledger data."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch()
    root=Path(__file__).resolve().parents[1]
    for width in (320,412,419,1280):
        page=browser.new_page(viewport={"width":width,"height":915},reduced_motion="reduce")
        page.set_default_timeout(5000)
        # Keep the second-day expenses posted even when tests run on the first.
        page.clock.set_fixed_time("2026-12-18T04:00:00Z")
        page.goto((root/"dist/index.html").as_uri())
        page.evaluate("""()=>{
          const now=new Date(),month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
          const records=[{id:'income',date:month+'-01',type:'income',category:'工资',amount:500000}];
          ['餐饮','购物','交通'].forEach((category,index)=>records.push({id:'e'+index,date:month+'-02',type:'expense',category,amount:[63000,37800,25200][index],note:'模拟数据'}));
          localStorage.setItem('visual_ledger_v1',JSON.stringify({version:2,records,budgetHistory:{[month]:130000},categorySettings:{income:['工资'],expense:['餐饮','购物','交通']}}));
        }""")
        page.reload()
        def radius(selector, expected):
            values=page.locator(selector).evaluate_all("els=>els.filter(e=>e.getClientRects().length).map(e=>[e.id||e.className,getComputedStyle(e).borderRadius])")
            assert values, "Missing visible theme target: "+selector
            assert all(value==expected for _,value in values), (selector,values)
        for name in ("overview","details","stats","data"):
            page.locator("#nav-"+name).click()
            if width<=900:
                brand=page.locator(".head-band .lockup-zh")
                assert brand.inner_text()=="雨夜终端"
                assert brand.evaluate("el=>getComputedStyle(el,'::before').content==='none'")
            if name in ("details","stats","data"):
                assert page.locator(".view:not([hidden])").evaluate("(e)=>getComputedStyle(e,'::before').display==='none'")
                if width<=900:
                    assert page.locator(".stage").evaluate("e=>getComputedStyle(e).backgroundImage.includes('url(')")
            else:
                assert page.locator(".view:not([hidden])").evaluate("(e)=>getComputedStyle(e,'::before').display!='none'")
            assert page.evaluate("document.documentElement.scrollWidth")<=width
            assert page.locator('.nav-solid:visible').count()==1
            assert page.locator('.nav-outline:visible').count()==3
            assert page.locator('#nav-'+name+' .nav-solid').is_visible()
            if name=="overview":
                radius("#view-overview .hero", "2px")
                assert page.locator('.home-budget-console .ring').is_visible()
                assert page.locator('#dialTicks line').count()==60
                assert page.locator('#dialTicks line[y2="18"]').count()==12
                assert '1,300.00' in page.locator('#dialTotal').inner_text()
                assert page.locator('#ringPct').is_visible()
                point=page.locator('#dialPoint')
                assert point.is_visible()
                angle=point.evaluate('dot=>dot.transform.baseVal.getItem(0).angle')
                assert abs(angle-360*126000/130000)<.001
                assert page.locator('.hero-money').evaluate("e=>getComputedStyle(e).borderTopWidth")=="0px"
                assert page.evaluate("()=>{const s=getComputedStyle(document.body,'::before');return s.position==='fixed'&&s.backgroundImage.includes('data:image/jpeg')&&parseFloat(s.height)+parseFloat(s.top)>=innerHeight-1}")
                assert page.locator('.hero-main').evaluate("e=>getComputedStyle(e).backgroundImage")=="none"
                assert page.locator('.hero-main .home-budget-console').count()==1
                if width<=900:
                    assert page.locator('.head-band .lockup-zh').is_visible()
                    assert page.locator('.hero-money').bounding_box()['y']<160
                    assert page.locator('#statusLine').is_hidden()
                assert page.locator('.hero-rain').evaluate("e=>getComputedStyle(e).display!='none'&&getComputedStyle(e).backgroundRepeat.split(',').every(v=>v.trim()==='no-repeat')")
                assert set(page.locator('#recentList .row-cat').all_text_contents())=={'餐饮','购物','交通'}
                assert page.locator(".lockup-zh" if width<=900 else ".brand-name").is_visible()
                assert page.locator(".lockup-zh" if width<=900 else ".brand-name").inner_text()=="雨夜终端"
            elif name=="details":
                radius("#filterChips .chip,#clearSearch,#moreDetailFilters,.detail-totals", "2px")
                chip_tops=page.locator('#filterChips .chip').evaluate_all('els=>els.map(e=>e.getBoundingClientRect().top)')
                assert max(chip_tops)-min(chip_tops)<1, ('Wrapped filter group',chip_tops)
            elif name=="stats":
                radius(".stats-jump .btn", "2px")
                gap=page.evaluate("()=>document.querySelector('.stats-jump').getBoundingClientRect().top-document.querySelector('#report-stats').getBoundingClientRect().bottom")
                assert gap>=15, ("Stats destination gap",gap)
                assert page.locator('#report-stats .month-row:visible').count()==3
                assert page.locator('#month-segments circle').count()==3
                assert page.evaluate("""()=>[...document.querySelectorAll('#month-segments circle')].every((arc,i)=>
                  getComputedStyle(arc).stroke===getComputedStyle(document.querySelectorAll('.month-share i')[i]).backgroundColor)""")
                page.locator(".month-link").click()
                page.locator("#extra-stats > summary").click()
                radius(".monthly-analysis", "2px")
                radius(".chart-alternative", "2px")
                assert page.locator(".monthly-analysis").evaluate("e=>getComputedStyle(e).borderTopWidth")=="0px"
                assert page.locator('#report-stats [data-rp=cat]').count()==3
                assert page.locator('.monthly-analysis .card-head').first.evaluate("e=>getComputedStyle(e).borderBottomWidth")=="0px"
                page.locator('[data-rp=fullMonth][data-value=no]').click()
            elif name=="data":
                radius(".management-destinations>.btn", "2px")
                assert page.locator('.management-destinations>.btn').first.evaluate("e=>getComputedStyle(e).backgroundColor")!="rgba(0, 0, 0, 0)"
        page.locator("#nav-details").click()
        assert page.locator("#filterSearch").get_attribute("aria-label")
        page.locator("#filterSearch").fill("餐饮")
        field=page.locator("#filterSearch").bounding_box()
        clear=page.locator("#clearSearch").bounding_box()
        assert field["x"]+field["width"]<=clear["x"]-7
        assert abs(field["y"]+field["height"]/2-clear["y"]-clear["height"]/2)<1
        prompt=page.locator(".search-line>.term-prefix")
        assert prompt.is_visible() and prompt.get_attribute("aria-hidden")=="true"
        assert page.locator("label[for=filterSearch]").is_visible()
        inset = page.locator("#filterSearch").evaluate("el=>parseFloat(getComputedStyle(el).paddingLeft)")
        assert field["x"] <= prompt.bounding_box()["x"]
        assert prompt.bounding_box()["x"]+prompt.bounding_box()["width"] <= field["x"]+inset
        page.locator("#nav-stats").click()
        matches=page.evaluate("""()=>{
          const color=hex=>'rgb('+hex.replace('#','').match(/../g).map(s=>parseInt(s,16)).join(', ')+')';
          return Array.from(document.querySelectorAll('.split-row')).every(row=>{
            const category=row.dataset.cat;
            const segment=Array.from(document.querySelectorAll('.donut-seg')).find(e=>e.dataset.cat===category);
            return segment&&color(segment.getAttribute('stroke'))===getComputedStyle(row.querySelector('.bar-fill')).backgroundColor;
          });
        }""")
        assert matches
        page.locator("#navAdd" if width<=900 else "#btnAdd").click()
        page.locator("#fAmount").fill("0")
        page.locator("#addSave").click()
        assert "大于 0" in page.locator(".form-feedback").inner_text()
        page.locator("#fAmount").fill("10")
        page.locator("#addSave").click()
        assert page.locator("#toast").inner_text().startswith("[OK]")
        page.locator("#mobileCommand" if width<=900 else "#btnCommand").click()
        page.locator("#toolsCommand").click()
        assert page.locator('#termDb').inner_text()=='本机存储 : 可写'
        assert 'ONLINE' not in page.locator('.term-status').inner_text()
        page.evaluate("""()=>{
          const ledger=JSON.parse(localStorage.getItem('visual_ledger_v1'));
          ledger.records=[];
          localStorage.setItem('visual_ledger_v1',JSON.stringify(ledger));
        }""")
        page.reload()
        assert page.locator('#ringPct').inner_text()=='0%'
        assert page.locator('#dialPoint').is_hidden()
        page.close()
        print(str(width)+"px theme contracts passed",flush=True)
    browser.close()
