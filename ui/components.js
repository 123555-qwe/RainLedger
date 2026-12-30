/* Shared view rendering. No storage or business mutations. */
(function(global){
  function escape(value){return String(value).replace(/[&<>"']/g,function(char){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];});}
  function displayDate(value){return String(value).replace(/-/g,'.');}
  function percentage(ratio){
    var value=ratio*100;
    if(value>0 && value<.1) return '<0.1%';
    if(value<0 && value>-.1) return '>−0.1%';
    if(value>99.9 && value<100) return '>99.9%';
    if(value>100 && value<100.1) return '<100.1%';
    return value.toFixed(1).replace(/\.0$/,'')+'%';
  }
  var emptyPaths={
    book:'M6 5h20l5 5v24H6zM11 5v29M16 15h10M16 21h7',
    search:'M25 25l9 9M29 17a12 12 0 1 1-24 0a12 12 0 1 1 24 0M12 17h10',
    period:'M4 8h30v26H4zM11 4v8M27 4v8M4 16h30M12 25h14',
    trend:'M4 5v28h31M9 25l7-8 6 4 10-12M25 9h7v7',
    filter:'M4 7h30L23 20v10l-8 4V20z'
  };
  function emptyHTML(title,description,kind){
    var path=emptyPaths[kind];
    var glyph=path?'<svg class="empty-icon" viewBox="0 0 38 38" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>':'';
    return '<div class="empty'+(path?' empty-ledger':'')+'">'+glyph+'<p>'+escape(title)+'</p><span>'+escape(description)+'</span></div>';
  }
  function transactionHTML(r,withEdit,helpers){

    var cls = helpers.flashId===r.id ? ' is-new' : '';
    var sign = r.type==='income' ? '+' : r.type==='expense'?'−':'↔ ';
    var money=helpers.yuan(r.amount),amount=sign+money;
    if(money.length>11)cls+=' long-row';
    var detail=withEdit&&helpers.detailIcon;
    var transfer=r.type==='transfer',account=r.account||'默认账户';
    var route=transfer?account+' → '+r.toAccount:account;
    var title=transfer?(detail?'转账':route):r.category;
    var subtitle=detail&&(transfer||account!=='默认账户')?route:'';
    var note=(r.note||'').trim();
    var label='编辑 '+helpers.fmtDateCn(r.date)+' 的 '+(transfer?'转账':r.category)+' '+route+' '+amount+' 记录';
    var action=detail?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16 16 4q2-2 4 0t0 4L8 20l-5 1 1-5ZM14 6l4 4M4 16l4 4"/></svg>':'编辑';
    var log=detail?helpers.detailIcon(r):
      '<span class="row-dot '+r.type+'" aria-hidden="true"></span>'+helpers.esc(helpers.fmtDateShort(r.date));
    return '<div class="row'+cls+'" data-id="'+helpers.esc(r.id)+'">'+
      '<div class="row-log num">'+log+'</div>'+
      '<div class="row-main"><div class="row-cat">'+helpers.esc(title)+'</div>'+
      (subtitle?'<div class="row-route">'+helpers.esc(subtitle)+'</div>':'')+
      (note?'<div class="row-note">'+helpers.esc(note)+'</div>':'')+'</div>'+
      '<div class="row-amount num '+r.type+'">'+helpers.esc(amount)+'</div>'+
      (withEdit ? '<button type="button" class="row-edit" aria-label="'+helpers.esc(label)+'">'+action+'</button>' : '<span></span>')+
      '</div>';
  }
  function statusText(message,level){
    return '['+level+'] '+message;
  }
  global.NightLedgerUI={statusText:statusText,emptyHTML:emptyHTML,transactionHTML:transactionHTML,percentage:percentage,displayDate:displayDate};
})(globalThis);
