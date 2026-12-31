// © math.epi
/**
 * 匯入 Word｜匯入前的總表
 *
 * 讀完 Word 不直接放進考卷，先列出每一題讀到什麼、分在哪個題型，讓老師改題型、合併、拆開、挑掉，確定後才匯入。
 * 每一列 row＝{id, r 原始文字（題目 stem、答案 ans、詳解 sol、每一行 src、讀不完整的提醒 notes）, type 題型, sec 原本的大題, use 要不要匯入}；
 * type 是 single、multi、tf、fill、calc，或混合題的小題 mixed:group、mixed:single…。改題型就是用同一份原始文字重新整理一次（dxMakeQ），所以隨時可以改回來。
 */
const WR_TOP=['single','multi','tf','fill','calc'],WR_MIX=['group','single','multi','tf','fill','open'];
const wrTop=t=>t.split(':')[0],wrName=t=>{const [a,k]=t.split(':');return k?'混合題・'+kn(k):a==='tf'?'是非題':kn(a);};

/** 依題型把原始文字整理成題目，並列出要老師留意的地方。 */
function wrMake(row,hasAns){
  const [top,k]=row.type.split(':'),r=row.r,n={noAns:0,noOpt:0,noBlank:0,extraImg:0};let q;
  if(k==='group'){const x=dxTakeImgs(dxBlanks([r.stem,r.ans,r.sol].filter(t=>t&&t.trim()).join('\n')));q={kind:'group',stem:dxClean(x.t),opts:[],ans:'',pts:'',sol:'',imgs:x.ids,optImgs:[],solImgs:[],moreImgs:[]};}
  else{q=dxMakeQ({...r},k==='open'?'calc':k||top,n).q;if(k==='open')q.kind='open';}
  const F=[],has=c=>r.notes.filter(x=>x.k===c),choice=q.kind==='single'||q.kind==='multi';
  row.box=has('box').map(x=>x.t).filter(Boolean);
  row.pics=[...new Set(has('eq').map(x=>x.t).filter(Boolean))];
  if(has('eq').length)F.push(has('eq').length+' 個算式讀不到，請重打');
  if(has('img').length)F.push(has('img').length+' 張圖讀不到，請自己補');
  if(has('math').length+has('sym').length)F.push('有符號認不出來（印成 □）');
  if(has('table').length)F.push('原檔是表格，只讀到文字');
  if(has('box').length)F.push('有文字方塊，內容列在題目下面');
  if(!q.stem.trim()&&!q.imgs.length)F.push('沒有題目文字');
  if(choice&&!q.opts.length)F.push('沒有分出選項');
  else if(choice&&q.opts.some((t,i)=>!t.trim()&&!q.optImgs[i]))F.push('有空白的選項');
  if(q.kind==='single'&&q.ans.includes(','))F.push('單選題卻有兩個以上的答案');
  if((q.kind==='fill'&&n.noBlank||q.kind==='calc'||q.kind==='open')&&dxSplitOptions(dxBlanks(r.stem),false))F.push('題目裡有選項，可能是選擇題');
  else if(k!=='group'&&/(?:回答|作答)\s*(?:下列|以下|第)[^。]{0,16}題/.test(r.stem)&&!r.ans.trim())F.push('可能是一組題目共用的題幹');
  else if(n.noBlank)F.push('找不到空格，已在最後補一格');
  if(n.noAns&&hasAns)F.push('沒有讀到答案');
  if(row.gap)F.push(row.gap);
  if(row.guess)F.push('原檔沒寫題型，這是猜的');
  row.q=q;row.flags=F;row.nb=!!n.noBlank;
  return row;
}

/** 一行一行重新放進題目：拆題之後用。 */
function wrReplay(src,first){
  const r={n:'',stem:'',ans:'',sol:'',src:src.slice(),notes:[],list:-1};let mode='stem';
  src.forEach((l,i)=>{
    let t=l.t;
    if(!i&&first){const x=dxStart(l.full,null,'');if(x){r.n=x.n;t=x.rest;if(x.ans)r.ans=x.ans;}}
    if(l.k)dxFeed(r,l.k,t);else mode=dxFeed(r,mode,t);
  });
  return r;
}
/** 兩題接成一題；b 的題號是題目的一部分，要留著。 */
function wrJoin(a,b){
  const add=(x,y)=>x+(x&&y?'\n':'')+y,full=b.src.length?b.src.filter(l=>!l.k).map(l=>l.full):[b.stem],r={...a,src:[...a.src,...b.src.map(l=>({...l,t:l.full}))],notes:[...a.notes,...b.notes]};
  if(a.inline||b.inline)r.inline=[...(a.inline||[]),...(b.inline||[])];
  // 詳解裡的「1. 2. 3.」被當成新題目：接回詳解
  if(a.sol.trim()&&!b.ans.trim()&&!b.sol.trim()){r.sol=add(a.sol,full.join('\n'));return r;}
  const bn=b.src.length&&!b.src[0].k?b.src[0].full.slice(0,Math.max(0,b.src[0].full.length-b.src[0].t.length)):'';
  r.stem=add(a.stem,bn+b.stem);r.ans=add(a.ans,b.ans);r.sol=add(a.sol,b.sol);
  return r;
}

/** 總表 → 要匯入的大題（交給 texBuildSections）。題型沒改的留在原本的大題，改過的放進同題型的大題。 */
function wrSections(rows,heads){
  const L=rows.filter(x=>x.use),out=[],bySec={},byType={};
  // 整個大題都改成同一種題型時，沿用原本的配分
  const all={};L.forEach(x=>{const a=all[x.sec]=all[x.sec]||new Set();a.add(wrTop(x.type));});
  const home=x=>{const H=heads[x.sec];return !!H&&(H.type===wrTop(x.type)||H.type!=='unclassified'&&all[x.sec].size===1);};
  const near={};L.forEach(x=>{const t=wrTop(x.type);if(home(x)&&near[t]==null)near[t]=x.sec;});
  L.forEach(x=>{
    const top=wrTop(x.type),sec=home(x)?x.sec:near[top],H=heads[sec],keep=H&&H.type===top,whole=H!=null;
    let s=whole?bySec[sec]:byType[top];
    if(!s){
      s={type:top,name:keep?H.name:'',pts:whole&&top!=='mixed'?H.pts:'',qs:[],at:whole?sec:null};out.push(s);
      if(whole)bySec[sec]=s;
    }
    if(!byType[top])byType[top]=s;
    s.qs.push({...x.q,moreImgs:[...x.q.moreImgs,...x.pics]});
  });
  // 原檔的大題照原本順序；新增的大題照題型順序插進去
  const done=out.filter(s=>s.at!=null).sort((a,b)=>a.at-b.at);
  out.filter(s=>s.at==null).forEach(s=>{const k=TYPE_ORDER.indexOf(s.type);let at=done.findIndex(x=>TYPE_ORDER.indexOf(x.type)>k);if(at<0)at=done.length;done.splice(at,0,s);});
  return done;
}

function openWordReview(P,fileName){
  if(document.getElementById('wrDlg'))return;
  let rid=0;const mk=o=>({id:++rid,use:true,sel:false,open:false,guess:false,gap:'',...o});
  let rows=P.items.map(x=>mk({r:x.r,type:x.type,sec:x.sec,guess:!!x.guess,from:x.type}));
  const lost=[];P.lost.forEach(x=>{const l=lost[lost.length-1];if(l&&l.at===x.at)l.lines.push(x.t);else lost.push({at:x.at,lines:[x.t]});});
  const hasAns=rows.some(x=>x.r.ans.trim()||(x.r.inline||[]).length);
  // 題號中間少了幾號，可能是沒讀到
  {let p=null;rows.forEach(x=>{const n=x.r.n;if(typeof n!=='number')return;if(p&&p.l===!!x.r.letter&&n>p.n+1&&n<p.n+30){const c=m=>x.r.letter?String.fromCharCode(64+m):m;x.gap='題號從 '+c(p.n)+' 跳到 '+c(n)+'，中間可能漏了題目';}p={n,l:!!x.r.letter};});}
  rows.forEach(x=>wrMake(x,hasAns));

  const undo=[],save=()=>{undo.push({rows:rows.map(x=>({...x})),lost:lost.slice()});if(undo.length>60)undo.shift();};
  const urls={},url=id=>{const im=P.images[id];if(!im||im.table)return '';return urls[id]=urls[id]||URL.createObjectURL(new Blob([im.data],{type:im.type}));};
  const pic=(id,cls)=>P.images[id]&&P.images[id].table?tableEl({rows:P.images[id].table,header:false}):url(id)?h('img',{src:url(id),class:'wrpic '+(cls||''),alt:'原檔的圖'}):null;
  const rich=(t,cls)=>{const e=h('div',{class:cls||''});String(t).split(/(\u0001[^\u0002]*\u0002)/).forEach(p=>{const m=/^\u0001(.*)\u0002$/.exec(p);if(m){const i=pic(m[1]);if(i)e.append(i);}else if(p){const s=h('span');s.innerHTML=BANK_HOST.html(p.replace(/[\u0003\u0004]/g,'').replace(/\u0005/g,'＿＿'));e.append(s);}});return e;};
  const lab=i=>optStyle()==='letter'?'('+String.fromCharCode(65+i)+')':'('+(i+1)+')';
  const no=x=>x.r.n===''||x.r.n==null?'':x.r.letter?String.fromCharCode(64+x.r.n):String(x.r.n);
  const selRows=()=>rows.filter(x=>x.sel);
  let filter='',last=null;

  const ov=h('div',{id:'wrDlg',role:'dialog','aria-modal':'true','aria-label':'匯入 Word：確認題型'});
  const close=()=>{ov.remove();document.removeEventListener('keydown',onKey);Object.values(urls).forEach(u=>URL.revokeObjectURL(u));};
  const onKey=e=>{if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;if(undo.length)toast('總表改過了。不匯入的話請按「取消」。');else close();};
  document.addEventListener('keydown',onKey);

  const typeSel=(cur,on,first)=>{
    const o=t=>h('option',{value:t,selected:t===cur},t.includes(':')?wrName(t).replace('混合題・','混合題：'):wrName(t));
    return h('select',{'aria-label':'題型',onchange:e=>{if(e.target.value)on(e.target.value);}},first?h('option',{value:''},first):null,h('optgroup',{label:'一般題型'},...WR_TOP.map(o)),h('optgroup',{label:'混合題裡的小題'},...WR_MIX.map(k=>o('mixed:'+k))));
  };
  const setType=(L,t)=>{save();L.forEach(x=>{x.type=t;x.guess=false;wrMake(x,hasAns);});draw(L);};

  const list=h('div',{class:'wrlist'}),els=new Map();
  const answer=x=>{
    const q=x.q;if(q.kind==='group'||!q.ans)return null;
    const t=q.kind==='tf'?(q.ans==='1'?'○':'×'):q.kind==='fill'?q.ans.split('；').map(a=>/[\u3400-\u9fff【$]/.test(a)?a:'$'+a+'$').join('；'):/^\d(?:,\d)*$/.test(q.ans)?q.ans.split(',').map(i=>lab(i-1)).join(''):q.ans;
    const e=h('div',{class:'wrans'},h('b',{},'答案'));e.append(rich(t,'wrin'));return e;
  };
  function rowEl(x){
    const q=x.q,cb=h('input',{type:'checkbox',checked:x.sel,'aria-label':'選取第 '+(no(x)||'?')+' 題'});
    cb.addEventListener('click',e=>{
      const a=rows.indexOf(x),b=last?rows.indexOf(last):-1;
      if(e.shiftKey&&b>=0)rows.slice(Math.min(a,b),Math.max(a,b)+1).forEach(y=>{if(shown(y))y.sel=cb.checked;});else x.sel=cb.checked;
      last=x;marks();
    });
    const body=h('div',{class:'wrbody'},rich(q.stem,'wrstem'));
    if(q.imgs.length)body.append(h('div',{class:'wrpics'},...q.imgs.map(i=>pic(i))));
    if(q.kind!=='tf'&&q.opts.length)body.append(h('div',{class:'wropts'},...q.opts.map((t,i)=>{const e=h('div',{},h('span',{class:'wrlab'},lab(i)));if(t.trim())e.append(rich(t,'wrin'));if(q.optImgs[i])e.append(pic(q.optImgs[i])||'');return e;})));
    const a=answer(x);if(a)body.append(a);
    if(x.pics.length)body.append(h('div',{class:'wrpics wreq'},h('span',{},'讀不到的算式原本長這樣（匯入後圖會在圖庫）：'),...x.pics.map(i=>pic(i))));
    if(x.box.length)body.append(h('div',{class:'wreq'},h('span',{},'原檔文字方塊裡的字（不會匯入）：'+x.box.join('／'))));
    if(x.open){
      if(q.sol||q.solImgs.length){const s=h('div',{class:'wrsol'},h('b',{},'詳解'),rich(q.sol,'wrstem'));q.solImgs.forEach(i=>{const p=pic(i);if(p)s.append(p);});body.append(s);}
      const i=rows.indexOf(x),src=x.r.src.filter(l=>!l.k);
      body.append(h('div',{class:'wrsrc'},h('b',{},'原檔內容'),h('span',{class:'hint'},src.length>1?'　兩題黏在一起時，在第二題的第一行按「從這裡拆開」。':''),
        ...src.map((l,k)=>h('div',{class:'wrline'},rich(l.full,'wrin'),k?h('button',{class:'btn small',type:'button',onclick:()=>split(x,l)},'從這裡拆開'):null)),
        i?h('div',{},h('button',{class:'btn small',type:'button',onclick:()=>join([rows[i-1],x])},'和上一題合併')):null));
    }
    const more=h('button',{class:'wrmore',type:'button','aria-expanded':String(x.open),onclick:()=>{x.open=!x.open;draw([x]);}},x.open?'收合':(q.sol||q.solImgs.length?'看詳解、拆題':'拆題、合併'));
    const use=h('label',{class:'chk'},h('input',{type:'checkbox',checked:x.use,onchange:e=>{save();x.use=e.target.checked;draw([x]);}}),'匯入');
    return h('div',{class:'wrrow'+(x.use?'':' off')+(x.sel?' sel':'')+(x.type.includes(':')?' mix':'')+(x.open?' open':''),style:tcStyle(wrTop(x.type)),'data-id':x.id},
      h('label',{class:'wrno'},cb,h('span',{},x.type==='mixed:group'?'題幹':no(x)||'—')),
      h('div',{class:'wrmid'},body),
      h('div',{class:'wrside'},typeSel(x.type,t=>setType([x],t)),
        x.flags.length&&x.use?h('ul',{class:'wrflags'},...x.flags.map(t=>h('li',{},t))):null,h('div',{class:'wrfoot'},use,more)));
  }
  const shown=x=>!filter||(filter==='!'?x.flags.length>0:filter==='off'?!x.use:wrTop(x.type)===filter&&x.use);

  // 只重畫有變的列，數學式不必整張重排
  function draw(L){
    const fresh=[];
    const want=rows.filter(shown),keep=new Set(L?L.map(x=>x.id):[]);
    els.forEach((e,id)=>{if(!L||keep.has(id)||!rows.some(x=>x.id===id))els.delete(id);});
    want.forEach(x=>{if(!els.has(x.id)){const e=rowEl(x);els.set(x.id,e);fresh.push(e);}});
    const now=want.map(x=>els.get(x.id));
    if(!now.length)now.push(h('div',{class:'wrnone'},rows.length?'這個分類沒有題目。':'沒有讀到任何題目。這份 Word 可能是整頁的圖，或是題目沒有題號。'));
    const at=list.scrollTop;list.replaceChildren(...now,...(filter?[]:[lostEl()]).filter(Boolean));list.scrollTop=at;
    fresh.forEach(e=>typeset(e));
    marks();
  }
  function lostEl(){
    if(!lost.length)return null;
    const n=lost.reduce((a,l)=>a+l.lines.length,0);
    const d=h('details',{class:'wrlost'},h('summary',{},'沒有放進任何題目的文字（'+n+' 行）',h('span',{class:'hint'},'　多半是考卷標題、作答說明；裡面如果有題目，按「變成一題」')));
    d.addEventListener('toggle',()=>{if(!d.open||d.dataset.ok)return;d.dataset.ok='1';
      lost.forEach(l=>d.append(h('div',{class:'wrline'},rich(l.lines.join('\n'),'wrstem'),h('button',{class:'btn small',type:'button',onclick:()=>{
        save();const r=wrReplay(l.lines.map(t=>({t,full:t})),true),k=rows.findIndex(x=>(x.r.ord||0)>l.at),x=mk({r,type:dxSplitOptions(r.stem,true)?'single':/\\blank|_{2,}|＿{2,}/.test(r.stem)?'fill':'calc',sec:-1,guess:true});
        rows.splice(k<0?rows.length:k,0,wrMake(x,hasAns));lost.splice(lost.indexOf(l),1);draw();show(x);}},'變成一題'))));typeset(d);});
    return d;
  }
  const show=x=>{const e=els.get(x.id);if(e){e.scrollIntoView({block:'center'});e.classList.add('flash');}};

  function split(x,l){
    save();const k=x.r.src.indexOf(l),i=rows.indexOf(x),tail=x.r.src.slice(k).filter(z=>!z.k);   // 從卷末答案接回來的留給前一題
    const a=wrReplay([...x.r.src.slice(0,k),...x.r.src.slice(k).filter(z=>z.k)]),b=wrReplay(tail,true);
    a.n=x.r.n;a.letter=x.r.letter;a.ord=b.ord=x.r.ord;a.notes=x.r.notes;if(x.r.head)a.ans=x.r.head+(a.ans?'\n'+a.ans:'');if(x.r.inline)a.inline=x.r.inline;
    const y=mk({r:b,type:x.type,sec:x.sec});x.r=a;wrMake(x,hasAns);x.open=false;rows.splice(i+1,0,wrMake(y,hasAns));
    draw([x]);show(y);
  }
  function join(L){
    save();const x=L[0];L.slice(1).forEach(y=>{x.r=wrJoin(x.r,y.r);rows.splice(rows.indexOf(y),1);});
    x.sel=false;x.gap='';wrMake(x,hasAns);draw([x]);show(x);
  }
  function toMixed(L){
    save();const sec=P.heads.push({type:'mixed',name:'',pts:''})-1;
    const k=t=>{const m=t.split(':');return m[1]||(t==='calc'?'open':t);};
    L.forEach((x,i)=>{const one=k(x.type);
      // 第一列沒有答案、也沒有空格，多半是共用的題幹
      x.type='mixed:'+(!i&&L.length>1&&(one==='open'||one==='fill'&&x.nb)&&!x.r.ans.trim()?'group':one);x.sec=sec;x.guess=false;x.sel=false;wrMake(x,hasAns);});
    const at=rows.indexOf(L[0]);rows=rows.filter(x=>!L.includes(x));rows.splice(at,0,...L);draw(L);show(L[0]);
  }
  function toAnswers(L){
    save();const ch=[];let miss=0;
    L.forEach(x=>{
      const n=x.r.n,t=rows.slice(0,rows.indexOf(x)).filter(y=>!L.includes(y)&&y.r.n===n&&!!y.r.letter===!!x.r.letter&&!y.q.ans)[0];
      if(n===''||!t){miss++;return;}
      const txt=x.r.stem.trim();t.r={...t.r,ans:[txt,x.r.ans].filter(Boolean).join('\n'),sol:[t.r.sol,x.r.sol].filter(Boolean).join('\n'),notes:[...t.r.notes,...x.r.notes],src:[...t.r.src,...x.r.src.map(l=>({...l,k:l.k||'ans'}))]};
      wrMake(t,true);ch.push(t);rows.splice(rows.indexOf(x),1);
    });
    draw(ch);if(ch.length)show(ch[0]);
    toast(ch.length?'已把 '+ch.length+' 題的答案放回題目。'+(miss?'有 '+miss+' 題找不到同題號、還沒有答案的題目，留在原處。':''):'前面找不到同題號、還沒有答案的題目。');
  }

  const chips=h('div',{class:'wrchips',role:'group','aria-label':'篩選'}),batch=h('div',{class:'wrbatch'}),bUndo=h('button',{class:'btn small',type:'button',onclick:()=>{const u=undo.pop();if(!u)return;rows=u.rows;lost.splice(0,lost.length,...u.lost);draw();}},'↶ 復原');
  const bOk=h('button',{class:'btn primary',type:'button',id:'wrOk'}),bNo=h('button',{class:'btn',type:'button',onclick:()=>close()},'取消');
  function marks(){
    rows.forEach(x=>{const e=els.get(x.id);if(e){e.classList.toggle('sel',x.sel);e.querySelector('.wrno input').checked=x.sel;}});
    const cnt=t=>rows.filter(x=>x.use&&x.q.kind!=='group'&&wrTop(x.type)===t).length,total=rows.filter(x=>x.use&&x.q.kind!=='group').length;
    const c=(f,t,n,st)=>h('button',{type:'button',class:'wrchip',style:st||'','aria-pressed':String(filter===f),onclick:()=>{filter=filter===f?'':f;draw([]);list.scrollTop=0;}},t,h('b',{},n));
    const nf=rows.filter(x=>x.flags.length&&x.use).length,off=rows.filter(x=>!x.use).length;
    if(filter==='off'&&!off||filter==='!'&&!nf)filter='';
    chips.replaceChildren(c('','全部',total),...TYPE_ORDER.filter(t=>cnt(t)||filter===t).map(t=>c(t,typeLabel(t),cnt(t),tcStyle(t))),nf?c('!','要留意',nf):'',off?c('off','不匯入',off):'');
    bUndo.hidden=!undo.length;
    const L=selRows(),n=L.length;batch.hidden=!n;
    if(n)batch.replaceChildren(...[h('b',{},'已選 '+n+' 題'),typeSel('',t=>setType(L,t),'改成…'),
      h('button',{class:'btn small',type:'button',title:'第一列當題幹，其他當小題；放在同一組混合題裡',onclick:()=>toMixed(L)},'合成一組混合題'),
      n>1?h('button',{class:'btn small',type:'button',title:'同一題被拆成好幾題時用',onclick:()=>join(L)},'合併成一題'):null,
      h('button',{class:'btn small',type:'button',title:'卷末的答案被當成題目時用：依題號放回前面的題目',onclick:()=>toAnswers(L)},'這些是答案'),
      h('button',{class:'btn small',type:'button',onclick:()=>{save();const v=!L.some(x=>x.use);L.forEach(x=>{x.use=v;});draw(L);}},L.some(x=>x.use)?'不匯入':'要匯入'),
      h('button',{class:'btn small',type:'button',onclick:()=>{rows.forEach(x=>{x.sel=false;});marks();}},'取消選取')].filter(Boolean));
    bOk.textContent='匯入 '+total+' 題';bOk.disabled=!total;
  }

  const hasQs=S.sections.some(s=>s.qs.length),rep=h('input',{type:'radio',name:'wrMode',checked:!hasQs}),app=h('input',{type:'radio',name:'wrMode',checked:hasQs});
  const cbAns=h('input',{type:'checkbox',checked:true}),cbSol=h('input',{type:'checkbox',checked:true}),nOld=S.figs.length,cbFig=h('input',{type:'checkbox',checked:true,disabled:!rep.checked});
  [rep,app].forEach(r=>r.addEventListener('change',()=>{cbFig.disabled=!rep.checked;}));
  bOk.addEventListener('click',async()=>{
    bOk.disabled=true;
    const secs=texBuildSections({sections:wrSections(rows,P.heads)}),total=rows.filter(x=>x.use&&x.q.kind!=='group').length;
    try{await texImportGo(secs,P.images,{replace:rep.checked,clearFigs:cbFig.checked,ans:cbAns.checked,sol:cbSol.checked});}
    catch(e){bOk.disabled=false;toast('匯入失敗：'+(e&&e.message||e));return;}
    close();flashMsg('已匯入 '+total+' 題，請對照原檔檢查數學式與答案。');
  });
  ov.append(h('div',{class:'wrcard'},
    h('div',{class:'wrhead'},h('div',{},h('h2',{},'匯入 Word：確認題型'),h('p',{class:'hint'},fileName+'。題型分錯的，直接在右邊改；確定後按「匯入」，才會放進考卷。')),bUndo),
    h('div',{class:'wrbar'},chips,batch),list,
    h('div',{class:'wrend'},h('div',{class:'wropt'},
      h('label',{class:'chk'},rep,'取代目前考卷的題目'),h('label',{class:'chk'},app,'加在目前考卷後面'),
      nOld?h('label',{class:'chk'},cbFig,'清掉圖庫原本的 '+nOld+' 個圖和表格'):null,
      h('label',{class:'chk'},cbAns,'含答案'),h('label',{class:'chk'},cbSol,'含詳解')),h('div',{class:'wrgo'},bNo,bOk))));
  document.body.append(ov);draw();bOk.focus({preventScroll:true});
}
