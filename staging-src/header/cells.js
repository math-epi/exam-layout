/* ============================================================
 * 版頭｜儲存格內容
 * ------------------------------------------------------------
 * 儲存格裡要放什麼字：答案卡說明（cardTextWarn）、自由文字轉節點（freeNodes／freeTex）、版頭分段（hdSegments）、把一格內容變成畫面節點（cellNodes）。
 * ============================================================ */

const CARD_TOKEN='【讀卡方式】';
const CARD_OPTS=[['math','數學卡'],['general','一般卡'],['none','不讀卡']];
const CARD_TIP='塗黑哪一個，請到考卷設定「作答與配分」的「作答方式」選擇';
const REC_TIP='勾哪一個，請到考卷設定「版頭與提醒」的「是否回收題目卷」選擇';
const recycleText=()=>'是否回收題目卷：'+(S.cfg.recycle?'■是 □否':'□是 ■否');

function textCells(U){
  [...U.rows,...(U.spare||[])].forEach(row=>[...row.cells,...(row.spare||[])].forEach(c=>{
    if(c.type==='card')c.text=(c.label??'是否電腦讀卡：')+CARD_TOKEN;
    else if(c.type==='recycle')c.text=recycleText();
    else if(c.type==='check')c.text=(c.label||'')+String(c.items||'').split(/[、,，]+/).map((n,i)=>(c.sel===i?'■':'□')+n.trim()).join(' ');
    else return;
    c.type='free';delete c.label;delete c.hide;delete c.names;delete c.items;delete c.sel;
  }));
  return U;
}
const boxEl=on=>h('span',{class:'cb'+(on?' on':'')});

// © math.epi
function cardChoices(){
  return h('span',{class:'cardsw',title:CARD_TIP},CARD_OPTS.flatMap(([k,n],i)=>[i?' ':'',h('span',{class:'nw'},boxEl(S.cfg.card===k),n)]));
}

function freeNodes(text){
  const parts=fmtSplit(text);
  if(parts.some(x=>x.cmd))return parts.flatMap(x=>x.cmd?[h({textbf:'b',textit:'i'}[x.cmd]||'span',{class:FMT_CLS[x.cmd]},...freeNodes(x.t))]:freeNodes(x.t));
  const frag=[];
  String(text||'').split(CARD_TOKEN).forEach((part,i)=>{
    if(i)frag.push(cardChoices());
    part.split(/([■□][\u3400-\u9fffA-Za-z0-9]?)/).forEach(x=>{
      if(x[0]==='■'||x[0]==='□')frag.push(h('span',{class:'nw'},boxEl(x[0]==='■'),x.slice(1)));
      else if(x){const sp=h('span',{});sp.innerHTML=plainField(x).replace(/\n/g,'<br>');frag.push(sp);}
    });
  });
  return frag;
}

function freeTex(text){
  const card=CARD_OPTS.map(([k,n])=>`\\mbox{\\ExamHdBox{${S.cfg.card===k?1:0}}${n}}`).join('\\hspace{0.4em}');
  return splitFmtLines(String(text||'')).map(line=>line.split(CARD_TOKEN).map(p=>
    plainEsc(p).replace(/ /g,'\\ ').replace(/([■□])([\u3400-\u9fffA-Za-z0-9])/g,(m,b,c)=>`\\mbox{\\ExamHdBox{${b==='■'?1:0}}${c}}`).replace(/■/g,'\\ExamHdBox{1}').replace(/□/g,'\\ExamHdBox{0}')).join(card)||'\\strut').join('\\par ');
}

function cardTextWarn(){
  const C=S.cfg;if(!LAY(C).custom)return '';
  for(const row of getCust().rows)for(const c of row.cells){
    const t=String(c.text||'');
    if(c.type!=='free'||/[■□]/.test(t)||t.includes(CARD_TOKEN))continue;
    const hit=[['math',/數學卡/],['general',/一般卡/],['none',/不讀卡/]].filter(x=>x[1].test(t));
    if(hit.length===1&&hit[0][0]!==C.card){
      const n=k=>CARD_OPTS.find(x=>x[0]===k)[1];
      return `版頭文字寫了「${n(hit[0][0])}」，但「作答與配分」設定的讀卡方式是「${n(C.card)}」，請確認哪一個正確。`;
    }
  }
  return '';
}

function rowSpans(row){
  const ws=row.cells.map(c=>Math.max(1,num(c.w)||1)),tot=ws.reduce((a,b)=>a+b,0);let x=0;
  return ws.map(w=>{const a=x/tot;x+=w;return [a,x/tot];});
}

function hdSegments(U){
  const R=U.rows.length,sp=U.rows.map(rowSpans),segs=[];
  const isOn=(key,type)=>key in U.over?U.over[key]:U.base==='all'?true:U.base==='none'?false:U.base==='outer'?type[0]==='o':type[1]==='h';
  const add=o=>{o.on=isOn(o.key,o.type);segs.push(o);};
  for(let k=0;k<=R;k++){
    const xs=[0,1];[k-1,k].forEach(r=>{if(sp[r])sp[r].forEach(p=>xs.push(p[1]));});
    const cut=xs.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>0.002);
    cut[cut.length-1]=1;
    for(let i=0;i<cut.length-1;i++){
      const mid=(cut[i]+cut[i+1])/2;
      const cell=r=>{if(!sp[r])return '-';const j=sp[r].findIndex(p=>mid>=p[0]&&mid<p[1]);return j<0?'-':U.rows[r].cells[j].id;};
      add({dir:'h',k,x1:cut[i],x2:cut[i+1],key:`h:${cell(k-1)}-${cell(k)}`,type:(k===0||k===R)?'oh':'ih'});
    }
  }
  U.rows.forEach((row,r)=>{
    const n=row.cells.length;
    for(let j=0;j<=n;j++)add({dir:'v',r,x:j===0?0:sp[r][j-1][1],key:`v:${row.id}:${j===0?'L':row.cells[j-1].id}`,type:(j===0||j===n)?'ov':'iv'});
  });
  return segs;
}

// © math.epi
function cellNodes(c,ri,cj){
  const C=S.cfg,cb=on=>h('span',{class:'cb'+(on?' on':'')});
  const html=t=>{const d=h('div',{});d.innerHTML=t;return d;};
  switch(c.type){
    case 'title':{const d=h('div',{});titleFill(d,C);return [d];}
    case 'free':{
      const t=String(c.text||'');
      if(HDE&&ri!=null&&!/[■□\\$\n]/.test(t)&&!t.includes(CARD_TOKEN))return [h('div',{},hdeField('span','hde-free',{key:'free',label:'文字',get:()=>c.text||'',set:v=>{c.text=v;const ta=document.getElementById(`cu_${ri}_${cj}_x`);if(ta&&ta!==document.activeElement)ta.value=v;},ph:'點這裡輸入文字'}))];
      return [h('div',{},...freeNodes(c.text))];
    }
    case 'scope':return HDE?[h('div',{},'命題範圍：',hdeScope(C))]:[html('命題範圍：'+plainField(C.scope))];
    case 'name':return [h('div',{},'班級：　　　　座號：　　　　姓名：',c.align==='r'?h('span',{class:'tail'}):'')];
    case 'pages':return [h('div',{},...pageTotalNodes())];
    case 'note':return HDE?[h('div',{},'備註：',hdeNote(C))]:[html('備註：'+plainField(C.note))];
  }
  return [];
}