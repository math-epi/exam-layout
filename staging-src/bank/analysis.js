// © math.epi
// 命題分析表：現在這份考卷，各單元、各難度（或題型）幾題、幾分。只有考卷工作台有。
// 單元：老師在表裡改過的 q.unit 優先，其次是題庫裡的這一題，題庫沒有掛載時看 q.bank.unit、q.bank.section。跨單元的大考題算在主要單元。
// 難度：q.diff（題目卡的「難易度」）；混合題的小題沒有標時跟著同一題的第一小題。在表裡改的單元、難度會存進考卷檔。
const AN_NONE='未標示',AN_VIEWS={level:['依難度',['易','中','難']],kind:['依題型',null]};
/** 考卷裡會印出來的題目，一列一題：{q, no 題號, pts 配分, kind 題型, level 難度, unit 單元的鍵（或老師打的文字）}。 */
function anRows(all){
  const by=new Map();all.forEach(x=>{if(!by.has(x.id))by.set(x.id,x);});
  const comp=compute(),rows=[],xs=[...new Set(S.sections.flatMap(s=>s.qs).map(q=>q.bank&&by.get(q.bank.id)).filter(Boolean))].map(x0=>({x0})),R=mkScope(xs);
  S.sections.forEach(s=>{let first=null;s.qs.forEach(q=>{
    if(q.bank&&q.bank.id&&(!first||first.id!==q.bank.id))first={id:q.bank.id,diff:''};
    if(q.bank&&first&&q.diff)first.diff=first.diff||q.diff;
    if(q.inc===false||q.kind==='group')return;
    const x=q.bank&&by.get(q.bank.id),b=q.bank||{};
    rows.push({q,x,no:(comp.secs[s.id]||{}).no+'. '+noBox(s.name)+'　'+String((comp.info[q.id]||{}).label||'').replace(/\.$/,''),pts:num(ptsOf(q,s))||0,
      kind:s.type==='mixed'?'mixed':q.tf?'tf':q.kind==='open'?'calc':q.kind,level:q.diff||(x&&x.level)||(b.id&&first.diff)||'',
      unit:q.unit||(x?R.mine(x)[0][0]:b.unit||b.section||'')});
  });});
  return rows;
}
/** 單元的名稱：題庫有掛載就用選題時看到的名稱；沒有的話用鍵裡的冊別、章和節號。老師自己打的文字照用。 */
function anNamer(all,rows){
  const m=bankUnitShort(all,()=>true),sec=new Map();
  rows.forEach(r=>{const b=r.q.bank;if(b&&b.unit&&b.section&&/^\d+-\d+/.test(b.section))sec.set(b.unit,b.section);});
  return u=>{
    if(!u)return AN_NONE;if(!u.includes('\u0001'))return u;
    const o=m.get(u),[c,p,no]=u.split('\u0001');return o&&o.text!=='未標示單元'?(o.book?o.book+'　':'')+o.text:bankCourse(c)+'　'+(sec.get(u)||(/^\d+-\d+$/.test(no)?no+'（'+p.replace(/^\d+\s*/,'')+'）':no));
  };
}
/** 表格內容。view：level 或 kind。回傳 {cols, rows:[{name,cells:[{n,p}],n,p}], sum}。 */
function anTable(rows,view,name){
  const tier=r=>{const t=planLevel(r);return t<0?AN_NONE:PLAN_LEVELS[t];},of=view==='kind'?r=>PLAN_KINDS[r.kind]||r.kind:tier;
  const have=new Set(rows.map(of)),cols=(view==='kind'?Object.values(PLAN_KINDS).filter(k=>have.has(k)):PLAN_LEVELS.slice()).concat(view==='level'&&have.has(AN_NONE)?[AN_NONE]:[]);
  const by=new Map(),mk=n=>({name:n,cells:cols.map(()=>({n:0,p:0})),n:0,p:0}),sum=mk('合計'),r2=v=>Math.round(v*100)/100;
  const L=rows.map(r=>[name(r.unit),r]),rank=new Map();L.forEach(([k,r])=>{if(!rank.has(k)){const u=r.unit.split('\u0001');rank.set(k,[!r.unit?2:u.length>1?0:1,netRank(u[0]),u.slice(1).join(' ')||k]);}});
  L.forEach(([k,r])=>{if(!by.has(k))by.set(k,mk(k));[by.get(k),sum].forEach(t=>{const c=t.cells[cols.indexOf(of(r))];[c,t].forEach(o=>{o.n++;o.p=r2(o.p+r.pts);});});});
  const cmp=(a,b)=>{const x=rank.get(a.name),y=rank.get(b.name);return x[0]-y[0]||x[1]-y[1]||x[2].localeCompare(y[2],'zh-Hant',{numeric:true});};
  return {cols,rows:[...by.values()].sort(cmp),sum};
}
/** 占比：有配分就看配分，沒有就看題數；合計剛好 100 分時占比和分數一樣，仍列出來。 */
const anPct=(c,sum)=>{const v=sum.p?c.p/sum.p:sum.n?c.n/sum.n:0;return v?Math.round(v*1000)/10+'%':'';};
/** 表格 → HTML 字串（列印和貼到 Word、Excel 用，格線寫在每一格）。 */
function anHtml(t,title){
  const css='border:1px solid #444;padding:4px 10px;',td=v=>'<td style="'+css+'text-align:center;white-space:nowrap">'+esc(v).replace('／','<br>')+'</td>',th=v=>'<th style="'+css+'background:#e8edf5">'+esc(v)+'</th>',cell=c=>c.n?c.n+' 題／'+fmt(c.p)+' 分':'';
  const row=(r,k)=>'<tr>'+(k?th(r.name):'<td style="'+css+'">'+esc(r.name)+'</td>')+r.cells.map(c=>td(cell(c))).join('')+td(cell(r))+td(anPct(r,t.sum))+'</tr>';
  return '<p style="font-size:15pt;font-weight:bold">'+esc(title)+'</p><table style="border-collapse:collapse;font-size:11pt"><thead><tr>'+['單元',...t.cols,'合計','占比'].map(th).join('')+'</tr></thead><tbody>'+t.rows.map(r=>row(r)).join('')+row(t.sum,true)
    +'<tr>'+th('占比')+t.sum.cells.map(c=>td(anPct(c,t.sum))).join('')+td('100%')+td('')+'</tr></tbody></table>';
}
const anText=t=>[['單元',...t.cols,'合計','占比'],...[...t.rows,t.sum].map(r=>[r.name,...r.cells,r].map((c,i)=>i?c.n?c.n+' 題／'+fmt(c.p)+' 分':'':c).concat(anPct(r,t.sum)))].map(a=>a.join('\t')).join('\n');

function openAnalysis(){
  if(document.getElementById('anDlg'))return;
  HIST.commit();
  let all=[],rows=[],name=u=>u,view='level',changed=false,options=[];
  const sum=h('p',{id:'anSum',role:'status'},'讀取題庫中…'),table=h('div',{id:'anTab'}),list=h('div',{id:'anList'}),pick=h('div',{class:'bkseg',role:'group','aria-label':'表格的欄位'});
  const title=()=>examFileBase()+'　命題分析表';
  const copy=h('button',{type:'button',class:'btn',id:'anCopy',disabled:true,onclick:async()=>{
    const t=anTable(rows,view,name);let ok=true;
    try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([anHtml(t,title())],{type:'text/html'}),'text/plain':new Blob([title()+'\n'+anText(t)],{type:'text/plain'})})]);}catch(e){ok=false;}
    toast(ok?'已複製表格，可以貼到 Word 或 Excel。':'這個瀏覽器不能複製，請改用列印。');
  }},'複製表格');
  const print=h('button',{type:'button',class:'btn primary',id:'anPrint',disabled:true,onclick:()=>{
    const old=document.getElementById('anFrame');if(old)old.remove();
    const f=h('iframe',{id:'anFrame','aria-hidden':'true',style:'position:fixed;left:-9999px;top:0;width:210mm;height:297mm;border:0'});document.body.append(f);
    const d=f.contentDocument;d.open();d.write('<!doctype html><meta charset="utf-8"><title>'+esc(title())+'</title><style>@page{size:A4;margin:16mm}body{font-family:"Noto Serif TC","PMingLiU","Songti TC",serif;margin:0}table{width:100%}tr{break-inside:avoid}</style>'+anHtml(anTable(rows,view,name),title()));d.close();
    f.contentWindow.focus();f.contentWindow.print();
  }},'列印');
  const {ov}=modalBox('anDlg','命題分析表',()=>{if(changed){rerender();HIST.commit();}},close=>[h('div',{class:'mkhd'},h('b',{},'命題分析表'),h('span',{class:'hint'},'各單元幾題、幾分。配分照考卷上設定的算。'),pick),sum,
    h('div',{class:'mkl'},table,h('div',{class:'bkh'},'每一題的單元和難度',h('span',{class:'hint'},'可以直接改，會存在考卷裡；表格會跟著變')),list),
    h('div',{class:'mkft'},h('span',{class:'hint'},''),copy,print,h('button',{type:'button',class:'btn',id:'anClose',onclick:close},'關閉'))],1000);
  const drawTable=()=>{
    const t=anTable(rows,view,name),cell=(c,cls)=>h('td',{class:cls||''},c.n?[h('b',{},c.n+' 題'),h('small',{},fmt(c.p)+' 分')]:'–');
    const row=(r,k)=>h('tr',{class:k||(r.name===AN_NONE?'none':'')},h('th',{},r.name),r.cells.map(c=>cell(c)),cell(r,'all'),h('td',{},anPct(r,t.sum)));
    table.replaceChildren(h('table',{class:'antab'},h('thead',{},h('tr',{},h('th',{},'單元'),t.cols.map(c=>h('th',{class:view==='level'?'lv'+PLAN_LEVELS.indexOf(c):''},c)),h('th',{},'合計'),h('th',{},'占比'))),
      h('tbody',{},t.rows.map(r=>row(r)),row(t.sum,'sum'),h('tr',{class:'pct'},h('th',{},'占比'),t.sum.cells.map(c=>h('td',{},anPct(c,t.sum))),h('td',{},'100%'),h('td',{})))));
    const no=rows.filter(r=>!r.unit).length,lv=rows.filter(r=>planLevel(r)<0).length,zero=rows.filter(r=>!r.pts).length;
    sum.textContent='共 '+rows.length+' 題、'+fmt(t.sum.p)+' 分。'+(no?'有 '+no+' 題還沒有單元，請在下面填。':'')+(lv?'有 '+lv+' 題還沒有難度。':'')+(zero?'有 '+zero+' 題沒有配分，'+(t.sum.p?'只算題數。':'占比改用題數算。'):'');
  };
  const drawPick=()=>pick.replaceChildren(...Object.entries(AN_VIEWS).map(([k,[n]])=>h('button',{type:'button','data-an':k,'aria-pressed':String(view===k),onclick:()=>{view=k;drawPick();drawTable();}},n)));
  const drawList=()=>{
    const key=new Map(options.map(u=>[name(u),u]));
    list.replaceChildren(h('datalist',{id:'anUnits'},[...key.keys()].map(n=>h('option',{value:n}))),...rows.map((r,i)=>{
      const u=h('input',{type:'text',list:'anUnits',value:r.unit?name(r.unit):'',placeholder:'點這裡選單元，或自己打','data-an-unit':i,'aria-label':r.no+' 的單元',onchange:()=>{const v=u.value.trim();r.unit=key.get(v)||v;if(r.unit)r.q.unit=r.unit;else delete r.q.unit;changed=true;row.classList.toggle('none',!r.unit);drawTable();}});
      const lv=h('select',{'data-an-level':i,'aria-label':r.no+' 的難度',onchange:()=>{r.level=r.q.diff=lv.value;changed=true;drawTable();}},['',...BANK_LEVELS].map(v=>h('option',{value:v,selected:v===r.level},v||AN_NONE)));
      const stem=h('div',{class:'anstem'});stem.innerHTML=BANK_HOST.html(r.q.stem);
      const row=h('div',{class:'anq'+(r.unit?'':' none')},h('b',{},r.no),stem,u,lv,h('span',{},r.pts?fmt(r.pts)+' 分':'沒有配分'));return row;
    }));
    BANK_HOST.typeset(list);
  };
  (async()=>{
    try{if(netTok&&(!netMe||netWait))await netResume().catch(()=>{});all=(await bankAll(await bankMetas().catch(()=>[]))).all;}catch(e){}
    if(!ov.isConnected)return;
    rows=anRows(all);if(!rows.length){sum.textContent='考卷裡還沒有題目。';return;}
    name=anNamer(all,rows);
    const books=new Set(rows.filter(r=>r.unit.includes('\u0001')).map(r=>r.unit.split('\u0001')[0])),U=new Set(all.filter(x=>!bankIsExam(x)).map(bankUnit).filter(u=>!books.size||books.has(u.split('\u0001')[0])));
    rows.forEach(r=>{if(r.unit)U.add(r.unit);});options=[...U].sort((a,b)=>netRank(a.split('\u0001')[0])-netRank(b.split('\u0001')[0])||a.localeCompare(b,'zh-Hant',{numeric:true}));
    copy.disabled=print.disabled=false;drawPick();drawTable();drawList();
  })();
}
$('#btnAnalysis').onclick=openAnalysis;
