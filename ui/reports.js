// Monetary values stay in integer cents through all aggregations.
window.createLedgerReports = function({state, $, esc, yuan, money, dateStr, monthKey, fmtMonth, pad, icon, openRecords, setPage, edit, budgetAt, posted, failed}) {
  const pages=['stats','trend','history','budget'];
  const editors=[];
  const ui={fullMonth:false,monthTab:'分类对比',fromHistory:false,quarter:0,unit:'月',intervals:{日:7,周:8},metric:'expense',span:6,group:'月度',year:'',selected:'',day:'',calendar:false,expanded:false};
  const labels={expense:'支出',income:'收入',net:'结余'};
  const currency=n=>(n<0?'−':'')+yuan(n);
  const date=NightLedgerUI.displayDate;
  const range=(a,b)=>date(a)+' – '+date(b);
  const amount=n=>currency(n).replace('¥','');
  const days=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate();
  const shift=(m,n)=>monthKey(new Date(+m.slice(0,4),+m.slice(5)-1+n,1));
  const mm=m=>m.slice(5)+'月';
  const pct=x=>esc(NightLedgerUI.percentage(x));
  const blank=(title,hint,kind='period',add=false)=>NightLedgerUI.emptyHTML(title,hint,kind)+
    (add?'<button type="button" class="btn empty-action" data-empty-add>记一笔</button>':'');
  const empty=blank('这段时间没有记录','换一个时间范围查看。');
  // Keep amounts exact. Only suppress the *rate* for changes of 1000% or more.
  const extreme=(delta,base)=>base>0&&Math.abs(delta)>=10*base;
  const previous=base=>'<span class="rp-prior">上期 '+currency(base)+'</span>';
  const meter=(ratio,alert=false)=>'<span class="rp-meter"><i style="width:'+Math.max(0,Math.min(100,100*ratio))+'%;background-color:'+(alert?'#ff8996':'#72eade')+'"></i></span>';
  const button=(action,value,body,cls='')=>`<button type="button" class="${cls}" data-rp="${action}" data-value="${esc(String(value))}">${body}</button>`;
  const head=(a,b='')=>`<div class="rp-head"><h2>${a}</h2>${b}</div>`;
  const hero=(caption,n)=>`<div class="rp-muted">${caption}</div><strong class="rp-number" style="--digits:${n.replace(/<[^>]*>/g,'').length}">${n}</strong>`;
  const tile=(caption,value,cls='')=>`<div><span class="rp-muted">${caption}</span><b class="${cls}">${value}</b></div>`;
  const options=(values,selected,format=x=>x)=>values.map(x=>`<option value="${x}" ${x===selected?'selected':''}>${format(x)}</option>`).join('');
  function sum(rows){
    let income=0,expense=0;
    const cats=new Map(), daily=new Map();
    for(const r of rows){
      if(r.type==='income') income+=r.amount;
      if(r.type!=='expense') continue;
      expense+=r.amount;
      cats.set(r.category,(cats.get(r.category)||0)+r.amount);
      daily.set(r.date,(daily.get(r.date)||0)+r.amount);
    }
    return {income,expense,net:income-expense,cats,daily,count:rows.length};
  }
  let today,cur,rows,months;
  function refresh(){
    today=dateStr(new Date()); cur=today.slice(0,7);
    rows=state.records.filter(r=>posted(r,today));
    months=new Map();
    for(const r of rows){
      const m=r.date.slice(0,7);
      if(!months.has(m)) months.set(m,[]);
      months.get(m).push(r);
    }
  }
  function report(m){
    const data=months.get(m)||[], prev=months.get(shift(m,-1))||[];
    const elapsed=m===cur?Number(today.slice(8)):days(m);
    const prior=sum(prev.filter(r=>m!==cur||+r.date.slice(8)<=elapsed));
    return {...sum(data),m,prior,elapsed,data};
  }
  function change(d,k,withAmount=false){
    if(!d.count||!d.prior.count) return '暂无对比';
    const delta=d[k]-d.prior[k];
    if(!delta)return '持平';
    if(d.prior[k]<=0||extreme(delta,d.prior[k])){
      return (withAmount?(delta>0?'多 ':'少 ')+currency(Math.abs(delta))+' · ':'')+previous(d.prior[k]);
    }
    return `<span class="${(delta>0)===(k==='expense')?'rp-red':'rp-green'}">${delta>0?'↑':'↓'} ${pct(Math.abs(delta)/d.prior[k])}</span>`;
  }
  function record(r,title){
    return button('edit',r.id,icon(r)+`<span>${esc(title||r.note||r.category)}<small>${esc(r.category)} · ${date(r.date.slice(5))}</small></span><b class="${r.type==='income'?'rp-green':''}">${r.type==='income'?'+':'−'}${yuan(r.amount)}</b>`,'rp-item');
  }
  function kind(r){
    if(r.type!=='expense')return '';
    const note=r.note||'';
    if(note.includes('#日常'))return '日常';
    if(note.includes('#一次性'))return '一次性';
    if(note.includes('#固定')||String(r.id).startsWith('monthly:')||/房租|房贷|车贷|租金/.test(r.category+' '+note))return '固定';
    return '日常';
  }
  function split(d){
    const totals={'固定':0,'日常':0,'一次性':0};
    for(const r of d.data)if(r.type==='expense')totals[kind(r)]+=r.amount;
    return totals;
  }
  function forecast(d){
    const totals=split(d),future=state.records.filter(r=>r.date>today&&r.date.startsWith(cur)&&r.type==='expense');
    const reserved=future.reduce((a,r)=>a+r.amount,0);
    // A manually pre-entered matching expense already reserves that occurrence.
    const matched=new Set();
    let upcoming=0;
    for(const plan of state.recurring){
      if(plan.type!=='expense'||plan.date<=today||!plan.date.startsWith(cur))continue;
      const match=future.find(r=>!matched.has(r.id)&&r.date===plan.date&&r.amount===plan.amount&&r.account===plan.account&&r.category===plan.category);
      if(match)matched.add(match.id);else upcoming+=plan.amount;
    }
    const daysLeft=days(cur)-d.elapsed;
    const variable=Math.round(totals['日常']*daysLeft/d.elapsed);
    const dailyReserved=future.filter(r=>kind(r)==='日常').reduce((s,r)=>s+r.amount,0);
    return {estimate:d.expense+reserved+upcoming+Math.max(0,variable-dailyReserved),pending:reserved+upcoming,totals};
  }
  function accounts(d){
    const map=new Map();
    function get(name){
      if(!map.has(name))map.set(name,{income:0,expense:0,in:0,out:0});
      return map.get(name);
    }
    state.records.forEach(r=>{
      if(r.date>today||!r.date.startsWith(d.m))return;
      const a=get(r.account||'默认账户');
      if(r.type==='transfer'){a.out+=r.amount;get(r.toAccount).in+=r.amount;}
      else a[r.type]+=r.amount;
    });
    const items=[...map].map(([name,a])=>button('account',name,
      '<b>'+esc(name)+'</b><strong>净流入 '+currency(a.income-a.expense+a.in-a.out)+' ›</strong>'+
      '<small>收入 '+currency(a.income)+' · 支出 '+currency(a.expense)+'</small>'+
      '<small>转入 '+currency(a.in)+' · 转出 '+currency(a.out)+'</small>','rp-account'));
    return head('账户收支','<small>含转账，不含期初余额</small>')+(items.join('')||empty);
  }
  function insights(d){
    if(!d.count)return accounts(d);
    const totals=split(d),top=[...d.cats].sort((a,b)=>b[1]-a[1])[0];
    const summary=mm(d.m)+'已记 '+d.count+' 笔收支，'+(d.net<0?'支出超过收入 ':'结余 ')+currency(Math.abs(d.net))+'。'+
      (top?esc(top[0])+'占支出 '+pct(top[1]/d.expense)+'，是最大支出类别。':'暂无支出。');
    const alerts=[];
    function flag(label,value,base){
      if(base<=0||Math.abs(value-base)<10000||Math.abs(value-base)/base<.3)return;
      const diff=Math.abs(value-base);
      alerts.push(label+'比上月'+(d.m===cur?'同期':'')+(value>base?'增加 ':'减少 ')+currency(diff)+'（'+(extreme(diff,base)?previous(base):pct(diff/base))+'）');
    }
    if(d.prior.count){
      flag('收入',d.income,d.prior.income);
      flag('支出',d.expense,d.prior.expense);
      for(const [cat,base] of d.prior.cats)flag(esc(cat),d.cats.get(cat)||0,base);
    }
    return (alerts.length?'<div class="rp-forecast risk"><b>收支变动提醒</b><p>'+alerts.join('</p><p>')+'</p><small>与上月可比记录相比，变动至少 30% 且达到 ¥100。漏记也会影响结果。</small></div>':'')+
      head('月度小结')+'<p>'+summary+'</p>'+
      (d.expense&&ui.monthTab==='分类对比'?head('支出结构','<small>点分类查看流水</small>')+
      Object.entries(totals).map(([k,v])=>button('kind',k,'<span>'+k+(k==='日常'?'（可变）':'')+'</span>'+meter(d.expense?v/d.expense:0)+'<b>'+currency(v)+' ›</b>','rp-line')).join('')+
      '<small>周期支出及含房租、租金、房贷、车贷的记录归为固定，其余默认日常。可在备注加 #固定、#一次性 或 #日常 调整。</small>':'');
  }
  function annualReport(year){
    const end=year===cur.slice(0,4)?today.slice(5):'12-31';
    const period=y=>rows.filter(r=>r.date.startsWith(y+'-')&&r.date.slice(5)<=end);
    const list=period(year),a=sum(list),b=sum(period(String(+year-1)));
    const grouped=[...months].filter(([m])=>m.startsWith(year)).map(([m,rs])=>({m,...sum(rs)}));
    const top=[...a.cats].sort((x,y)=>y[1]-x[1]).slice(0,5);
    const best=grouped.sort((x,y)=>y.net-x.net)[0],positive=grouped.filter(x=>x.net>0).length;
    const comparison=['income','expense','net'].map(k=>{
      const diff=a[k]-b[k];
      const yoy=b[k]>0&&!extreme(diff,b[k])?(diff>0?'+':'')+pct(diff/b[k]):'';
      return '<div class="rp-line"><span>'+labels[k]+'</span><b>'+currency(a[k])+'</b><span>'+(b.count?(diff>0?'+':'')+currency(diff)+'<small>'+yoy+'</small>':'—')+'</span></div>';
    }).join('');
    return head(year+' 年度账单','<small>'+range('01-01',end)+'</small>')+
      (a.count?'<p>共 '+a.count+' 笔收支，'+grouped.length+' 个有记录月中 '+positive+' 个月盈余。月均结余 '+currency(Math.round(a.net/grouped.length))+'。'+mm(best.m)+'结余最高，为 '+currency(best.net)+'。</p>':empty)+
      '<div class="rp-line"><span>指标</span><span>本年</span><span>同比变化</span></div>'+comparison+
      '<small>'+(b.count?'对比 '+(+year-1)+' 年同期已记收支。基数不为正时仅显示差额。':'去年同期无记录，暂无同比。')+'</small>'+
      (top.length?head('年度支出前五')+top.map(([name,v])=>'<div class="rp-line"><span>'+esc(name)+'</span><span>'+pct(v/a.expense)+'</span><b>'+currency(v)+'</b></div>').join(''):'');
  }
  const reportColors=['#64f1ff','#ff7eae','#a994ff','#64e8bd','#ffbd83','#a3bcd0'];
  const chevron='<span aria-hidden="true">›</span>';
  const launch='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg>';
  function switcher(title,choices,value,action,label=x=>x){
    return `<div class="rp-tabs rp-${action}" role="group" aria-label="${title}">`+
      choices.map(x=>`<button type="button" data-rp="${action}" data-value="${x}" aria-pressed="${x===value}" class="${x===value?'on':''}">${label(x)}</button>`).join('')+'</div>';
  }
  function illuminatedAmount(caption,n,sub=''){
    const formatted=currency(n);
    const value=formatted.replace('¥','<em>¥</em>').replace(/(\.\d{2})$/,'<em class="rp-cents">$1</em>');
    return `<div class="month-readout"><div class="month-label">${caption}</div>
      <strong style="--digits:${formatted.length}">${value}</strong>${sub}</div>`;
  }
  const readings=(a,b)=>'<div class="month-balance">'+a+b+'</div>';
  const iconBox=(name,tone)=>`<i class="rp-glyph" aria-hidden="true" style="--tone:${tone}">${icon({type:'expense',category:name,note:''})}</i>`;
  const dateSpan=d=>range(d.m.slice(5)+'-01',d.m.slice(5)+'-'+pad(d.elapsed));

  function comparisonRows(d,list,compare){
    if(!list.length)return '<p class="rp-muted">当月暂无支出。</p>';
    return '<div class="compare-label"><span>支出分类</span><span>金额</span><span>'+(d.prior.count?'较'+compare:'占比')+'</span></div>'+
      list.map((name,i)=>{
        const n=d.cats.get(name),delta=n-(d.prior.cats.get(name)||0);
        const text=!d.prior.count?pct(n/d.expense):!delta?'持平':(delta>0?'↑ ':'↓ ')+currency(Math.abs(delta));
        const tone=d.prior.count&&delta?(delta>0?'rp-red':'rp-green'):'';
        return button('cat',name,iconBox(name,reportColors[Math.min(i,5)])+
          '<span>'+esc(name)+'</span><b>'+currency(n)+'</b><span class="'+tone+'">'+text+'</span>','rp-compare');
      }).join('');
  }

  function dailyStrip(d){
    const first=Math.max(1,d.elapsed-6);
    const days=Array.from({length:d.elapsed-first+1},(_,i)=>d.m+'-'+pad(first+i));
    const amounts=days.map(day=>d.daily.get(day)||0);
    const peak=Math.max(...amounts);
    const positive=amounts.filter(n=>n>0).sort((a,b)=>a-b);
    const compressed=positive.length>1 && peak>=positive[Math.floor((positive.length-1)/2)]*12;
    const height=n=>!peak?0:100*(compressed?Math.sqrt(n/peak):n/peak);
    const bars=amounts.map((n,i)=>
      `<span class="rp-day"><i class="${n?'has-spend':''} ${n&&n===peak?'peak':''}" style="height:${height(n)}%"></i><span>${pad(first+i)}</span></span>`
    ).join('');
    const series=amounts.map((v,i)=>(first+i)+' 日 '+yuan(v)).join('，');
    const scale=compressed?'根号刻度':'线性刻度';
    const lines=days.map((day,i)=>{
      const body='<span>'+date(day.slice(5))+'</span><b>'+currency(amounts[i])+'</b>';
      return amounts[i]?button('dayRecords',day,body+chevron,'rp-date-row'):'<div>'+body+'</div>';
    }).join('');
    return `<details class="rp-daily" aria-label="每日支出，${series}">
      <summary aria-label="查看每日支出金额，${scale}"><span>近${days.length}日支出${compressed?' · 根号刻度':''}</span>
        <span class="rp-bars" aria-hidden="true">${bars}</span></summary>
        <div class="rp-day-amounts">${lines}</div></details>`;
  }
  // Keep one clockwise order for the dial, its legend and the drill-downs.
  function expenseGroups(d,list){
    const colors=reportColors;
    const groups=list.slice(0,5).map((name,i)=>({name,n:d.cats.get(name),color:colors[i]}));
    if(list.length>5){
      const n=list.slice(5).reduce((sum,name)=>sum+d.cats.get(name),0);
      groups.push({name:'其余 '+(list.length-5)+' 类',n,color:colors[5],more:true});
    }
    return groups.map(group=>({...group,share:group.n/d.expense}));
  }

  function expenseDial(groups,count){
    // Split the perimeter in proportion to cents, reserving equal gaps between arcs.
    const gap=groups.length>1?1:0;
    const usable=100-gap*groups.length;
    let offset=gap/2;
    const arcs=groups.map(({share,color})=>{
      const length=share*usable;
      const arc=`<circle r="59" pathLength="100" stroke="${color}" stroke-dasharray="${length} 100" stroke-dashoffset="${-offset}"/>`;
      offset+=length+gap;
      return arc;
    });
    return `<div class="month-dial" role="img" aria-label="支出 ${count} 笔，${groups.length?'圆环表示各分类支出金额占比':'暂无支出'}">
      <svg viewBox="-80 -80 160 160" aria-hidden="true" fill="none">
        <defs>
          <linearGradient id="dial-light" x2="0.25" y2="1">
            <stop stop-color="#fff" stop-opacity=".46"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
            <stop offset="1" stop-color="#0a224f" stop-opacity=".25"/>
          </linearGradient>
        </defs>
        <circle r="74" pathLength="120" stroke="#a6e5ff" opacity=".55" stroke-width="4" stroke-dasharray=".23 1.77"/>
        <circle r="74" pathLength="120" stroke="#c8f8ff" stroke-width="8" stroke-dasharray=".35 9.65"/>
        <circle r="59" stroke-width="13" stroke="#153449"/>
        <use class="dial-halo" href="#month-segments"/>
        <g id="month-segments" class="dial-segments" stroke-width="13" transform="rotate(-90)">${arcs.join('')}</g>
        <circle r="59" stroke-width="12" stroke="url(#dial-light)"/>
        <circle r="47" stroke="#b4ecff" opacity=".27" stroke-width=".75"/>
      </svg>
      <div><b style="--digits:${String(count).length}">${count}</b><span>支出笔数</span></div>
    </div>`;
  }

  function monthSummary(d,groups){
    const total=currency(d.expense),count=d.data.reduce((n,r)=>n+(r.type==='expense'?1:0),0);
    const link=d.count?button('fullMonth','yes','月度详报<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></svg>','month-link'):'';
    return `<div class="month-sheet${total.length>12?' month-long':''}">
      ${illuminatedAmount(d.m===cur?'本月支出':'当月支出',d.expense,link)}
      ${expenseDial(groups,count)}
      <div class="month-balance">
        ${tile('收入',currency(d.income),'rp-green')}
        ${tile('结余',currency(d.net),d.net<0?'rp-red':'')}
      </div>
    </div>`;
  }

  function monthBreakdown(d,groups){
    const rows=groups.map(x=>{
      const glyph=x.more?'…':icon({type:'expense',category:x.name,note:''});
      const body=`<i style="--tone:${x.color}" aria-hidden="true">${glyph}</i>
        <span class="month-name">${esc(x.name)}</span>
        <span class="month-share">${pct(x.share)}<span aria-hidden="true"><i style="width:${100*x.share}%;background:${x.color}"></i></span></span>
        <b>${currency(x.n)}</b>`;
      return button(x.more?'fullMonth':'cat',x.more?'groups':x.name,body,'month-row');
    });
    return `<section class="month-groups">
      ${head('支出金额占比',button('expenses',d.m,'全部支出 <span aria-hidden="true">›</span>','rp-link'))}
      <div class="month-ranked${groups.some(x=>Array.from(x.name).length>4)?' long-labels':''}">${rows.join('')}</div>
    </section>`;
  }

  function monthly(){
    const m=state.statsMonth||cur,d=report(m),diff=d.expense-d.prior.expense;
    if(m>cur)return blank('这个月还没开始','预记会在交易日计入统计。');
    if(!d.count){
      const transfers=state.records.some(r=>r.type==='transfer'&&r.date<=today&&r.date.startsWith(m));
      const scheduled=state.records.some(r=>r.date>today&&r.date.startsWith(m));
      const first=!state.records.length;
      const msg=transfers?'本月只有转账，未计入收支。':scheduled?'本月有预记，交易日到达后计入统计。':
        first?'记下第一笔收支，查看分类占比和每日变化。':'可切换月份，查看已有账目。';
      return (ui.fullMonth?'':monthSummary(d,[]))+blank(first?'等待第一笔收支':fmtMonth(m)+'暂无收支',msg,'trend',m===cur)+(transfers?accounts(d):'');
    }
    const compare=m===cur?'上月同期':'上月';
    const list=[...d.cats.keys()].filter(name=>d.cats.get(name)>0).sort((a,b)=>(d.cats.get(b)||0)-(d.cats.get(a)||0));
    if(!ui.fullMonth){
      const groups=expenseGroups(d,list);
      return monthSummary(d,groups)+(groups.length?monthBreakdown(d,groups):
        '<p class="rp-muted">这个月还没有支出</p>');
    }
    const top=d.data.filter(r=>r.type==='expense').sort((a,b)=>b.amount-a.amount);
    const comparison=d.prior.count
      ?(diff===0?'持平':(diff>0?'多 ':'少 ')+currency(Math.abs(diff)))
      :'暂无对比';
    const tab=ui.monthTab;
    const content=tab==='账户收支'?accounts(d):
      tab==='大额消费'?(top.length?head('支出前三笔',button('expenses',m,'全部支出 '+chevron,'rp-link'))+
        top.slice(0,3).map(r=>record(r)).join(''):blank('没有支出','切换月份即可查看其他记录。')):
      comparisonRows(d,list,compare);
    return `<div class="month-sheet report-summary month-detail">
      ${illuminatedAmount('支出合计',d.expense,'<small>'+dateSpan(d)+'</small>')}
      ${dailyStrip(d)}
      ${readings(tile('日均支出',currency(Math.round(d.expense/d.elapsed))),tile('较'+compare,comparison,d.prior.count&&diff?(diff>0?'rp-red':'rp-green'):''))}
    </div>`+
      switcher('详报内容',['分类对比','大额消费','账户收支'],tab,'monthTab')+
      '<section class="rp-month-content">'+content+'</section>'+
      (tab==='分类对比'&&top.length?button('expenses',m,'查看全部支出 '+chevron,'rp-all'):'')+
      insights(d);
  }
  function axisLabel(cents){
    if(Math.abs(cents)>=1e10)return +(cents/1e10).toFixed(2)+'亿';
    if(Math.abs(cents)>=1e6)return +(cents/1e6).toFixed(2)+'万';
    return String(cents/100);
  }
  function chart(data,bars=false){
    const k=ui.metric, vals=data.flatMap(d=>bars?[d.income,d.expense]:[d[k]]);
    const low=Math.min(...vals,0),high=Math.max(...vals,0);
    const raw=Math.max(1,(high-low)/4);
    const unit=10**Math.floor(Math.log10(raw));
    const step=Math.ceil([1,2,2.5,5,10].find(x=>x*unit>=raw)*unit);
    const min=Math.floor(low/step)*step,max=Math.max(min+step,Math.ceil(high/step)*step);
    const six=ui.unit==='月'&&data.length===6;
    const dx=Math.max(48,Math.floor(($('report-trend').clientWidth-(six?40:52))/data.length));
    const width=dx*data.length;
    const y=n=>132-110*(n-min)/(max-min);
    const accent={income:'#7ce7c3',expense:'#69efff',net:'#b3a0ff'}[k];
    const title=bars?'收入与支出':labels[k]+'走势';
    let axis='',grid='',areas='',lines='',points='';
    for(let v=min;v<=max;v+=step){
      grid+=`<path stroke="${v===0?'#63899d':'#345468'}" stroke-dasharray="${v===0?'none':'2 5'}" d="M0 ${y(v)}H${width}"/>`;
      const tick=axisLabel(v);
      const fit=six&&tick.length>5?' textLength="34" lengthAdjust="spacingAndGlyphs"':'';
      axis+=`<text x="${six?36:44}" y="${y(v)+4}" text-anchor="end"${fit}>${tick}</text>`;
    }
    data.forEach((d,i)=>{
      const x=dx*(i+.5),a=data[i-1],w=Math.min(15,dx*.28),active=d.m===ui.selected;
      const mark=y(d[k]),previous=a?y(a[k]):0;
      if(!bars&&d.count&&a?.count){
        const partial=d.m===cur||ui.unit==='周'&&i===data.length-1;
        const line=`M${x-dx} ${previous} L${x} ${mark}`;
        areas+=`<path fill="url(#trace-fill)" d="${line} V${y(0)} H${x-dx}Z"/>`;
        lines+=`<path stroke="${accent}" stroke-width="2.5" ${partial?'stroke-dasharray="5 4"':''} d="${line}"/>`;
      }
      if(d.count){
        points+=`<g role="button" tabindex="0" data-rp="point" data-value="${d.m}" aria-pressed="${active}" aria-label="${d.m} 收入${yuan(d.income)} 支出${yuan(d.expense)} 结余${currency(d.net)}"><rect x="${x-dx/2}" y="1" width="${dx}" height="158" fill="${active?'#76efff10':'transparent'}"/>`;
        if(bars)points+=[d.income,d.expense].map((n,j)=>`<rect x="${x+(j?2:-w-2)}" y="${y(n)}" width="${w}" height="${y(0)-y(n)}" rx="1" fill="url(#bar-${j})"/>`).join('');
        else{
          if(active)points+=`<path stroke="${accent}" stroke-dasharray="3 3" opacity=".65" d="M${x} ${mark}V135"/><circle cx="${x}" cy="${mark}" r="10" fill="${accent}" opacity=".21"/>`;
          points+=`<circle cx="${x}" cy="${mark}" r="${active?5:3.5}" stroke="${accent}" stroke-width="2" fill="${active?'white':'#092337'}"/>`;
        }
        points+='</g>';
      }
      points+=`<text x="${x}" y="154" text-anchor="middle" class="${active?'rp-selected':''}">${periodLabel(d.m)}</text>`;
    });
    const fill=(id,color,opacity)=>`<linearGradient id="${id}" x2="0" y2="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 22) scale(1 110)"><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="${bars ? .56 : .025}"/></linearGradient>`;
    const defs=bars?fill('bar-0','#7ce7c3',1)+fill('bar-1','#ff80ad',1):fill('trace-fill',accent,.38);
    return `<div class="rp-plot${six?' six-months':''}"><svg viewBox="0 0 ${six?40:50} 162" preserveAspectRatio="none" aria-hidden="true">${axis}</svg>
      <div class="rp-scroll"><svg width="${width}" style="width:${width}px;height:162px" viewBox="0 0 ${width} 162" role="group" aria-label="${title}，单位为元">
      <defs>${defs}</defs>${grid}${areas}${lines}${points}</svg></div></div>`;
  }
  function moveDay(date,n){
    const d=new Date(date+'T12:00:00');
    d.setDate(d.getDate()+n);return dateStr(d);
  }
  function periods(){
    if(ui.unit==='月'){
      const end=ui.span?cur:ui.end,start=ui.span?shift(end,1-ui.span):ui.start;
      const data=[];
      for(let m=start;m<=end&&data.length<12;m=shift(m,1))data.push(report(m));
      return data;
    }
    const weekly=ui.unit==='周',size=weekly?7:1;
    const first=weekly?moveDay(today,-((new Date(today+'T12:00:00').getDay()+6)%7)):today;
    const data=[];
    for(let i=ui.intervals[ui.unit]-1;i>=0;i--){
      const m=moveDay(first,-i*size),to=i?moveDay(m,size-1):today;
      const slice=(a,b)=>rows.filter(r=>r.date>=a&&r.date<=b);
      const records=slice(m,to),prior=sum(slice(moveDay(m,-size),moveDay(to,-size)));
      data.push({...sum(records),m,to,prior,data:records});
    }
    return data;
  }
  const periodLabel=x=>x.length===7?mm(x):date(x.slice(5));
  function trend(){
    if(ui.calendar)return calendar();
    const data=periods(),last=data.at(-1);
    const d=data.find(x=>x.m===ui.selected)||data.filter(x=>x.count).pop()||last;
    ui.selected=d.m;
    const k=ui.metric,monthly=ui.unit==='月',weekly=ui.unit==='周',partial=d.m===cur||weekly&&d===last;
    const peak=[...d.daily].sort((a,b)=>b[1]-a[1])[0];
    const title=x=>weekly?range(x.m.slice(0,4)===x.to.slice(0,4)?x.m.slice(5):x.m,x.m.slice(0,4)===x.to.slice(0,4)?x.to.slice(5):x.to):monthly?date(x.m):periodLabel(x.m);
    const scope=monthly?options([3,6,12,0],ui.span,n=>n?'近 '+n+' 个月':'自定义'):
      options(weekly?[4,8,12]:[7,14,30],ui.intervals[ui.unit],n=>'近 '+n+ui.unit);
    const controls='<div class="rp-tools">'+switcher('时间单位',['日','周','月'],ui.unit,'unit',x=>'按'+x)+
      '<select aria-label="时间范围" data-range>'+scope+'</select></div>'+
      (monthly&&!ui.span?`<form class="rp-range"><input type="month" aria-label="开始月份" required max="${cur}" value="${ui.start}"><input type="month" aria-label="结束月份" required max="${cur}" value="${ui.end}"><button>应用</button></form><small>请选择连续 1 至 12 个月</small>`:'');
    const period=title(d);
    const calendarButton=button('calendar',peak?.[0]||(monthly?d.m+'-01':d.m),'消费日历 '+chevron,'rp-link');
    if(!data.some(x=>x.count))return controls+blank('这段时间暂无收支','试试扩大时间范围，或切换到月度趋势。','trend')+calendarButton;
    const label=period+labels[k];
    const diff='较'+(weekly?'上周':monthly?'上月':'昨日')+(partial?'同期':'')+' '+change(d,k,true);
    const dates=range(data[0].m,last.to||last.m)+(weekly?' · 周一开始':'');
    return controls+
      '<div class="trend-reading" aria-live="polite">'+illuminatedAmount(label,d[k],'<small>'+diff+'</small>')+
        button('records',d.m,'查看流水'+launch,'month-link')+'</div>'+
      switcher('趋势指标',Object.keys(labels),k,'metric',x=>labels[x])+
      chart(data)+
      '<div class="plot-footer"><small>'+dates+' · 元</small>'+calendarButton+'</div>'+
      `<details class="rp-fold" ${ui.expanded?'open':''}><summary>逐${ui.unit}数据与环比</summary><div class="rp-line"><span>期间</span><span>${labels[k]}</span><span>变化额 / 环比</span></div>`+
      data.slice().reverse().map(x=>button('records',x.m,'<span>'+title(x)+'</span><b>'+(x.count?currency(x[k]):'无记录')+'</b><span>'+
        (x.count&&x.prior.count?currency(x[k]-x.prior[k])+'<small>'+change(x,k)+'</small>':'—')+'</span>','rp-line')).join('')+
      '</details>'+head('按'+ui.unit+'收支','<small>单位 · 元</small>')+
      readings(tile('收入',currency(d.income),'rp-green'),tile('支出',currency(d.expense),'rp-red'))+
      chart(data,true)+'<small>'+period+' · 点按图表切换期间，空白表示无记录</small>'+
      (peak?button('calendar',peak[0],'最高单日支出 '+date(peak[0])+'　'+currency(peak[1])+' ›','rp-entry'):'');
  }
  function calendar(){
    const m=ui.day.slice(0,7),d=report(m);
    const offset=(new Date(m+'-01T12:00:00').getDay()+6)%7;
    const peak=Math.max(1,...d.daily.values());
    const entries=d.data.filter(r=>r.date===ui.day&&r.type==='expense');
    const dayAmount=v=>amount(v).length<=5?amount(v):v%100===0&&v<1e6?String(v/100):'≈'+(v>=1e6?axisLabel(v):Math.round(v/100));
    return head('选择月份',`<input type="month" data-calendar aria-label="日历月份" max="${cur}" value="${m}">`)+
      '<div class="rp-pair">'+tile('当月支出',d.count?currency(d.expense):'—')+tile('日均',d.count?currency(Math.round(d.expense/d.elapsed)):'—')+'</div>'+
      '<div class="rp-days">'+[...'一二三四五六日'].map(w=>'<small>周'+w+'</small>').join('')+'<span></span>'.repeat(offset)+
      Array.from({length:days(m)},(_,i)=>{
        const date=m+'-'+pad(i+1),v=d.daily.get(date);
        return `<button type="button" data-rp="day" data-value="${date}" aria-label="${date} ${v?yuan(v):'无支出'}" aria-pressed="${date===ui.day}" style="background:rgba(56,223,185,${v ? .12+.45*Math.sqrt(v/peak) : .035})" ${date>today?'disabled':''}>${i+1}<small>${v?dayAmount(v):''}</small></button>`;
      }).join('')+'</div>'+head(date(ui.day),entries.length+' 笔支出'+(entries.length?' · '+currency(d.daily.get(ui.day)):''))+
      (entries.length?entries.map(r=>record(r)).join('')+button('dayRecords',ui.day,'查看当日流水 ›','rp-link'):blank('当天没有支出','选择其他日期查看明细。'));
  }
  // Keep blank months in their calendar position. Losses extend below zero.
  function netBars(byMonth){
    const values=Array.from({length:12},(_,i)=>byMonth.get(i+1));
    const max=Math.max(0,...byMonth.values()),min=Math.min(0,...byMonth.values());
    const scale=70/Math.max(1,max-min),zero=6+max*scale;
    const bars=values.map((v,i)=>{
      const x=4+i*12;
      if(v===undefined)return `<path d="M${x} ${zero}h7" stroke="#537082" stroke-dasharray="2 2"/>`;
      const height=Math.max(v===0?1:2,Math.abs(v)*scale);
      return `<rect x="${x}" y="${v>0?zero-height:zero}" width="7" height="${height}" rx="1" fill="${v<0?'#ff84ac':v?'url(#surplus-bar)':'#8aafcb'}"/>`;
    }).join('');
    return `<div class="net-bars" aria-hidden="true"><span>逐月结余</span>
      <svg viewBox="0 0 148 86"><defs><linearGradient id="surplus-bar" x2="0" y2="1">
        <stop stop-color="#acfffa"/><stop offset="1" stop-color="#26badc" stop-opacity=".48"/></linearGradient></defs>
        <path d="M0 ${zero}H148" stroke="#7497a8"/>${bars}</svg><small>01<span>06</span>12</small></div>`;
  }

  function history(){
    const years=[...new Set([...months.keys()].map(m=>m.slice(0,4)))].sort().reverse();
    if(!years.length)years.push(cur.slice(0,4));
    if(!years.includes(ui.year))ui.year=years[0];
    const annual=ui.group==='年度',quarter=ui.group==='季度';
    const quarterOf=m=>Math.ceil(Number(m.slice(5,7))/3);
    const grouped=new Map(),byMonth=new Map();
    const list=rows.filter(r=>r.date.startsWith(ui.year)&&(!ui.quarter||quarterOf(r.date)===ui.quarter))
      .sort((a,b)=>a.date.localeCompare(b.date));
    for(const [m,rs] of months){
      if(m.startsWith(ui.year))byMonth.set(+m.slice(5),sum(rs).net);
      if(!annual&&(!m.startsWith(ui.year)||(ui.quarter&&quarterOf(m)!==ui.quarter)))continue;
      const key=annual?m.slice(0,4):quarter?'Q'+quarterOf(m):m;
      if(!grouped.has(key))grouped.set(key,[]);
      for(const r of rs)grouped.get(key).push(r);
    }
    const controls='<div class="rp-tools">'+switcher('结算周期',['月度','季度','年度'],ui.group,'group')+
      `<select data-year aria-label="年份">${options(years,ui.year)}</select></div>`;
    if(!list.length)return controls+blank('还没有结算记录','有收支后，可在这里按月、季度或年度查看。','period',!state.records.length);
    const total=sum(list);
    const positive=[...byMonth].filter(([i,net])=>(!ui.quarter||Math.ceil(i/3)===ui.quarter)&&net>0).length;
    const heading=ui.quarter?'第'+ui.quarter+'季度结余':annual?'年度结余':'累计结余';
    const scope=range(list[0].date,list.at(-1).date);
    const overview=`<div class="month-sheet report-summary history-summary">
      ${illuminatedAmount(heading,total.net,'<small>结余率 '+(total.income?pct(total.net/total.income):'—')+' · <span class="positive-months">盈余 '+positive+' 个月</span></small>')}
      ${ui.quarter?button('group','月度','全年月份 '+chevron,'rp-link'):netBars(byMonth)}
      ${readings(tile('累计收入',currency(total.income),'rp-green'),tile('累计支出',currency(total.expense),'rp-red'))}
      <small class="history-range">记录范围 ${scope}</small>
    </div>`;
    const table=head(annual?'历年结算':ui.group+'结算','<small>单位 · 元</small>')+
      '<div class="rp-history"><span>'+(annual?'年份':quarter?'季度':'月份')+'</span><span>收入</span><span>支出</span><span>结余</span></div>'+
      [...grouped.keys()].sort().reverse().map(g=>{
        const rs=grouped.get(g),s=sum(rs),key=quarter?g.slice(1):g;
        const ongoing=rs.some(r=>r.date.startsWith(cur));
        return button(annual?'year':quarter?'quarter':'report',key,
          `<span>${quarter||annual?g:mm(g)}${ongoing?'<small>截至'+Number(today.slice(8))+'日</small>':''}</span><span>${amount(s.income)}</span><span>${amount(s.expense)}</span><b class="${s.net<0?'rp-red':'rp-green'}">${amount(s.net)} ›</b>`,'rp-history');
      }).join('');
    return controls+overview+(annual?annualReport(ui.year)+table:table+
      head('单笔极值')+['income','expense'].map(type=>{
        const r=list.filter(r=>r.type===type).sort((a,b)=>b.amount-a.amount)[0];
        return r?record(r,'最大'+labels[type]):'';
      }).join(''));
  }
  function budgetGauge(ratio,time){
    const color=ratio>1?'#ff80a3':ratio>=.8?'#ffbd83':'#69f1ff';
    const sweep=(radius,width,stroke,fraction)=>`<circle r="${radius}" pathLength="100" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${80*Math.min(1,fraction)} 100"/>`;
    const usage=ratio===null?pct(time):pct(ratio);
    return `<div class="month-dial budget-gauge" style="--gauge:${color}">
      <svg viewBox="-80 -80 160 160" aria-hidden="true" fill="none">
        <g transform="rotate(126)">
          <circle r="75" pathLength="100" stroke="#99d8f3" stroke-width="5" stroke-dasharray=".18 1.82" opacity=".68"/>
          ${sweep(61,12,'#19354b',1)}${sweep(61,12,color,ratio===null?time:ratio)}
          ${sweep(48,3,'#234052',1)}${sweep(48,3,'#baabff',time)}
        </g>
      </svg>
      <div><span>${ratio===null?'本月已过':'预算已用'} </span><b style="--digits:${usage.length}">${usage}</b></div>
    </div>`;
  }
  function budget(){
    const d=report(cur),limit=state.budget,used=d.expense,left=limit-used,n=days(cur)-d.elapsed;
    const {estimate,pending,totals}=forecast(d),time=d.elapsed/days(cur);
    const cats=Object.entries(state.categoryBudgets).map(([name,h])=>({name,b:budgetAt(h,cur),v:d.cats.get(name)||0}))
      .filter(x=>x.b).sort((a,b)=>b.v/b.b-a.v/a.b).map(({name,b,v})=>{
        const tone=v>b?'#ff8fa7':v>=b*.8?'#ffbd83':'#71e2f2';
        return button('category',name,iconBox(name,tone)+
          `<span class="cap-name">${esc(name)}<small>${currency(v)} / ${currency(b)}</small></span>
          <span class="cap-left" style="color:${tone}">${v>b?'超支':'剩余'} ${currency(Math.abs(b-v))} ${chevron}</span>
          <span class="rp-meter"><i style="width:${Math.min(100,100*v/b)}%;background:${tone}"></i></span>`,'cap-row');
      }).join('');
    const caption=!limit?'本月支出':!n?'月末剩余':pending?'预留待付后日均可用':'剩余日均可用';
    const available=!limit?used:!n?left:Math.max(0,Math.floor((left-pending)/n));
    const status=!limit?'尚未设定月度预算':(left<0?'超支':'剩余')+' '+currency(Math.abs(left));
    const pace=`<div class="budget-pace"><span>时间已过 ${pct(time)}</span><span>还有 ${n} 天</span></div>`;
    const summary=`<div class="month-sheet report-summary cap-summary">
      ${illuminatedAmount(caption,available,button('limit','',(limit?'编辑预算':'设定月度预算')+launch,'month-link'))}
      ${budgetGauge(limit?used/limit:null,time)}
      ${limit?readings(tile('已支出',currency(used)),tile('月度预算',currency(limit))):''}
      <div class="cap-state"><span class="${left<0&&limit?'rp-red':''}">${status}</span>${limit?pace:'<span>本月还剩 '+n+' 天</span>'}</div>
    </div>`;
    const projection=limit&&n&&(d.count||pending)?
      `<details class="rp-projection${estimate>limit?' risk':''}"><summary>
       <span>预计月底支出 <b>${currency(estimate)}</b></span>
       <span>预计${estimate>limit?'超支':'剩余'} <b>${currency(Math.abs(estimate-limit))}</b></span></summary>
       <small>固定 ${currency(totals.固定)} · 一次性 ${currency(totals.一次性)} · 待付 ${currency(pending)}</small>
       <small>日常支出按本月已过天数推算，和预记日常支出取较高值。固定及一次性支出按实际金额计算。</small></details>`:'';
    return summary+'<div id="limit-slot"></div>'+projection+
      head('分类预算',button('category','','＋ 设定分类','rp-link'))+'<div id="category-slot"></div>'+
      (cats||'<p class="rp-muted">给餐饮、交通等分类设定每月额度，跟踪各项剩余金额。</p>');
  }
  const views={stats:monthly,history,trend,budget};
  // Reflow on real font metrics, including Android text zoom and custom labels.
  function fitReport(box){
    if(!box.clientWidth)return;
    const group='.rp-compare,.month-balance,.month-row,.rp-cat,.rp-cat-head,.rp-pair,.rp-item,.rp-line,.rp-history';
    const blocks=[...box.querySelectorAll(group)];
    blocks.forEach(el=>el.classList.remove('reflow'));
    const full=el=>el.scrollWidth>el.clientWidth+1;
    const crowded=blocks.filter(el=>full(el)||
      (el.matches('.month-balance') && [...el.querySelectorAll('b')].some(full)) ||
      [...el.children].some(child=>
        child.clientWidth && (full(child) || (child.tagName==='B' && child.scrollHeight>1.6*parseFloat(getComputedStyle(child).lineHeight)))
      ));
    // All legend rows must keep the same amount column, even for wide values.
    const wideCompare=crowded.some(el=>el.matches('.rp-compare'));
    const wideRows=crowded.some(el=>el.classList.contains('month-row'));
    const cats=crowded.some(el=>el.classList.contains('rp-cat'));
    const history=crowded.some(el=>el.classList.contains('rp-history'));
    for(const block of blocks){
      if(crowded.includes(block) || (wideCompare && block.matches('.rp-compare')) || (wideRows && block.matches('.month-row')) ||
         (cats && block.matches('.rp-cat,.rp-cat-head')) || (history && block.matches('.rp-history'))){
        block.classList.add('reflow');
      }
    }
  }
  const widths=new WeakMap();
  const reportSize=new ResizeObserver(entries=>{
    for(const entry of entries){
      const width=entry.contentRect.width;
      if(width!==widths.get(entry.target)){
        widths.set(entry.target,width);
        if(width){
          const plot=entry.target.querySelector('.six-months .rp-scroll svg');
          const expected=Math.max(48,Math.floor((width-40)/6))*6;
          if(plot&&Number(plot.getAttribute('width'))!==expected&&state.page==='trend') draw();
          else fitReport(entry.target);
        }
      }
    }
  });
  function draw(){
    if(!pages.includes(state.page)||failed())return;
    if(today!==dateStr(new Date()))refresh();
    const page=state.page,box=$('report-'+page);
    if(!box)return;
    if(page==='trend'){
      $('title-trend').textContent=ui.calendar?'消费日历':'趋势分析';
      $('extra-trend').hidden=ui.calendar;
    }
    if(page!=='stats'){
      ui.fullMonth=false;
      ui.fromHistory=false;
    }
    const detail=page==='stats'&&ui.fullMonth;
    const keepDays=detail&&box.querySelector('.rp-daily[open]');
    const stats=$('view-stats'),title=stats.querySelector('h1');
    stats.classList.toggle('show-report',detail);
    title.textContent=detail?'月度详报':'统计';
    stats.setAttribute('aria-label',title.textContent);
    if(detail){
      if(!$('rp-month').querySelector('.rp-up')){
        $('rp-month').insertAdjacentHTML('afterbegin',button('fullMonth','no',ui.fromHistory?'返回历史结算':'返回月度概览','rp-up'));
      }
    }else $('rp-month').querySelector('.rp-up')?.remove();
    if(page==='budget')$('budget-month').textContent=fmtMonth(cur);
    box.innerHTML=views[page]();
    if(keepDays)box.querySelector('.rp-daily')?.setAttribute('open','');
    if(page==='budget'){
      $('limit-slot').append(editors[0]);
      $('category-slot').append(editors[1]);
    }
    fitReport(box);
    box.querySelectorAll('details').forEach(details=>details.addEventListener('toggle',()=>fitReport(box)));
    if(page==='stats'){
      $('extra-stats').hidden=!ui.fullMonth||!rows.length;
      $('view-stats').querySelector('.stats-jump').hidden=!!ui.fullMonth;
    }
    if(page==='history')$('extra-history').hidden=!rows.length;
    if(page==='trend'&&!ui.calendar)$('extra-trend').hidden=!rows.length;
    box.querySelectorAll('.rp-scroll').forEach(el=>{
      const active=el.querySelector('g[data-value="'+ui.selected+'"] rect');
      el.scrollLeft=active?active.getBoundingClientRect().left-el.getBoundingClientRect().left-el.clientWidth/2+active.getBoundingClientRect().width/2:el.scrollWidth;
    });
    if(page==='stats'&&!ui.fullMonth){
      const arcs=box.querySelectorAll('.dial-segments circle');
      box.querySelectorAll('.month-row').forEach((row,i)=>{
        const mark=on=>arcs[i].classList.toggle('lit',on);
        row.onpointerenter=()=>mark(true);
        row.onfocus=()=>mark(row.matches(':focus-visible'));
        row.onpointerleave=row.onblur=()=>mark(false);
      });
    }
    const fold=box.querySelector('.rp-fold');
    if(fold)fold.ontoggle=()=>{ui.expanded=fold.open;};
  }
  function setup(){
    // The bottom destination always opens the overview. The back arrow retraces the drill-down.
    $('nav-stats').addEventListener('click',()=>{
      ui.fromHistory=false;ui.fullMonth=false;ui.calendar=false;
      requestAnimationFrame(()=>window.scrollTo(0,0));
    },true);
    for(const page of pages){
      const view=$('view-'+page),header=view.querySelector('.page-head');
      view.classList.add('rp-view');
      const extra=document.createElement('details');
      extra.className='rp-extra';extra.id='extra-'+page;
      extra.innerHTML='<summary>'+({stats:'分类环图与结余趋势',trend:'更多结余分析与周度记录',history:'全部记录汇总',budget:'预算历史'})[page]+'</summary>';
      const root=document.createElement('div');root.className='rp-root';root.id='report-'+page;
      let anchor=header;
      if(page==='stats'){
        const nav=view.querySelector('.stats-jump');
        header.after(nav);anchor=nav;
        const paths=['M3 17l6-7 4 4 8-9m-6 0h6v6','M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2','M4 6h15a2 2 0 0 1 2 2v11H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v2m4 5h-6v4h6'];
        nav.querySelectorAll('button').forEach((b,i)=>{
          b.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`+b.textContent.replace(' →','');
        });
        header.id='rp-month';header.tabIndex=-1;
      }
      while(anchor.nextElementSibling)extra.append(anchor.nextElementSibling);
      anchor.after(root,extra);
      if(page==='stats')root.after(anchor);
      reportSize.observe(root);
      if(page==='budget'){
        header.insertAdjacentHTML('beforeend','<span id="budget-month"></span>');
        const cards=extra.querySelectorAll(':scope > .card');
        cards.forEach((card,i)=>{
          if(i===2)return;
          const panel=document.createElement('section');
          editors.push(panel);
          panel.className='rp-extra';panel.id='rp-editor-'+i;
          panel.innerHTML=head(i?'分类额度':'编辑预算',button('cancelCap',String(i),'取消','rp-link'));
          panel.append(card);extra.before(panel);panel.hidden=true;
        });
      }
    }
    refresh();
  }
  const action={
    fullMonth:v=>{
      ui.fullMonth=v!=='no';
      ui.monthTab='分类对比';
      if(!ui.fullMonth&&ui.fromHistory){
        setPage('history');
        const origin=$('report-history').querySelector('[data-rp="report"][data-value="'+ui.historyOrigin+'"]');
        origin?.focus({preventScroll:true});
        requestAnimationFrame(()=>origin?.scrollIntoView({block:'nearest'}));
        return;
      }
      draw();
      if(v==='groups'){
        const first=$('report-stats').querySelectorAll('[data-rp="cat"]')[5];
        if(first){
          first.focus({preventScroll:true});
          first.scrollIntoView({block:'center'});
          return;
        }
      }
      window.scrollTo(0,0);
      $('view-stats').querySelector('.rp-up,.month-link')?.focus({preventScroll:true});
    },
    monthTab:v=>{ui.monthTab=v;draw();},
    edit:id=>edit(id),
    cat:(v,b)=>openRecords(state.statsMonth,v,b),
    expenses:(v,b)=>openRecords(v,null,b,'expense'),
    account:(v,b)=>openRecords(state.statsMonth,null,b,null,null,{account:v,label:'账户 '+v}),
    kind:(v,b)=>openRecords(state.statsMonth,null,b,'expense',null,{kind:v,label:v+'支出'}),
    records:(v,b)=>{
      const d=periods().find(x=>x.m===v);
      const scope=d.to?{from:v,to:d.to,label:range(v,d.to)}:{};
      openRecords(d.to?'all':v,null,b,ui.metric==='net'?null:ui.metric,null,scope);
    },
    unit:v=>{ui.unit=v;ui.selected='';draw();},
    dayRecords:(v,b)=>openRecords(v.slice(0,7),null,b,'expense',v),
    metric:v=>{ui.metric=v;draw();},
    point:v=>{ui.selected=v;draw();},
    calendar:v=>{ui.calendar=true;ui.day=v;draw();window.scrollTo(0,0);},
    day:v=>{ui.day=v;draw();},
    year:v=>{ui.quarter=0;ui.year=v;draw();window.scrollTo(0,0);},
    group:v=>{ui.group=v;ui.quarter=0;draw();},
    quarter:v=>{ui.group='月度';ui.quarter=Number(v);draw();window.scrollTo(0,0);},
    report:v=>{
      $('statsMonth').value=v;
      $('statsMonth').dispatchEvent(new Event('change'));
      ui.fullMonth=true;ui.monthTab='分类对比';ui.fromHistory=true;ui.historyOrigin=v;
      setPage('stats');
      requestAnimationFrame(()=>{window.scrollTo(0,0);$('rp-month').querySelector('.rp-up')?.focus({preventScroll:true});});
    },
    cancelCap:v=>closeEditor(Number(v)),
    limit:()=>editor(0),
    category:v=>editor(1,v)
  };
  function editor(i,v){
    const el=$('rp-editor-'+i);
    editors[1-i].hidden=true;
    el.hidden=false;

    if(i){
      const select=$('categoryBudgetName');
      select.value=v||[...select.options].find(o=>!budgetAt(state.categoryBudgets[o.value]||{},cur))?.value||select.value;
      select.dispatchEvent(new Event('change'));
    }
    const input=i&&!v?$('categoryBudgetName'):$(i?'categoryBudgetAmount':'budgetInput');
    input.focus({preventScroll:true});
    if(input.type==='text')input.select();
    el.scrollIntoView({block:'center'});
  }
  function closeEditor(i){
    const el=editors[i];
    el.hidden=true;
    const cat=$('categoryBudgetName'),name=cat.value;
    $('budgetInput').value=state.budget?(state.budget/100).toFixed(2):'';
    $('budgetInput').dispatchEvent(new Event('input'));
    delete $('categoryBudgetAmount').dataset.selection;
    cat.dispatchEvent(new Event('change'));
    const items=$('report-budget').querySelectorAll('[data-rp="category"]');
    const target=i?([...items].find(b=>b.dataset.value===name)||items[0]):$('report-budget').querySelector('[data-rp="limit"]');
    if(target){
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest'});
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-rp]');
    if(!b)return;
    const {rp,value}=b.dataset;
    action[rp](value,b);
    if(!b.isConnected&&e.detail===0){
      const next=[...document.querySelectorAll('[data-rp]')].find(x=>x.dataset.rp===rp&&x.dataset.value===value);
      next?.focus({preventScroll:true});
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&state.page==='budget'){
      const i=editors.findIndex(el=>!el.hidden);
      if(i!==-1){e.preventDefault();closeEditor(i);return;}
    }
    if(e.target.matches('g[data-rp]')&&['Enter',' '].includes(e.key)){
      e.preventDefault();action.point(e.target.dataset.value);
      document.querySelector('g[data-value="'+ui.selected+'"]')?.focus({preventScroll:true});
    }
  });
  document.addEventListener('change',e=>{
    const t=e.target;
    if(t.matches('[data-range]')){
      if(ui.unit!=='月'){ui.intervals[ui.unit]=+t.value;ui.selected='';draw();return;}
      ui.span=+t.value;ui.start=shift(cur,-5);ui.end=cur;ui.selected='';
    }else if(t.matches('[data-year]')){ui.year=t.value;ui.quarter=0;}
    else if(t.matches('[data-calendar]')){
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(t.value)||t.value>cur)return;
      ui.day=t.value+'-01';
    }else return;
    draw();
  });
  document.addEventListener('submit',e=>{
    if(!e.target.matches('.rp-range'))return;
    e.preventDefault();
    const [a,b]=e.target.querySelectorAll('input');
    if(![a,b].every(t=>/^\d{4}-(0[1-9]|1[0-2])$/.test(t.value))||b.value>cur||a.value>b.value||shift(a.value,11)<b.value){
      b.setCustomValidity('请选择不晚于本月的连续 1 至 12 个月');b.reportValidity();b.setCustomValidity('');return;
    }
    ui.start=a.value;ui.end=b.value;ui.selected='';draw();
  });
  return {setup,draw,kind,closeEditor,update(){refresh();draw();},back(){
    if(state.page==='budget'){
      const i=editors.findIndex(el=>!el.hidden);
      if(i!==-1){closeEditor(i);return true;}
    }
    if(state.page==='trend'&&ui.calendar){ui.calendar=false;draw();window.scrollTo(0,0);return true;}
    return false;
  }};
};
