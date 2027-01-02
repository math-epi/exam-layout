// © math.epi
// 輸入欄位裡的算式：點一下放游標，點兩下或按「∑ 編輯」才開數學式編輯器；算式那一行的上下可以點一下插入一行文字。
// 操作方式和講義排版工作台一致，要改時兩邊一起改。
// 注音等輸入法正在組字時（_rich.comp），不可以動欄位裡的元素、class、游標和選取範圍，否則組字會斷在第一個注音。
// 所以「∑ 編輯」和外框都畫在欄位外面，不在算式上加標示；算式也不放 title，因為說明泡泡會改它的屬性。

/** 剛點過的算式：{ta,s,e,raw,el,x,y,t,open}；el 是「∑ 編輯」要貼著的元素 */
let mcHit=null;

/* ---- ∑ 編輯 ---- */
const mcBtn=h('button',{type:'button',class:'mc-edit',hidden:true,title:'用數學式編輯器修改這個算式（也可以在算式上點兩下）',onmousedown:e=>e.preventDefault(),onclick:()=>mcOpen()},'∑ 編輯');

const mcRing=h('div',{class:'mc-ring',hidden:true,'aria-hidden':'true'});

function mcOpen(){
  const k=mcHit;mcClear();
  if(k&&k.ta._tok)k.ta._tok.commit();          // 「收成代號」時先換回原始文字，位置才對得上
  if(k&&k.ta.isConnected&&k.ta.value.slice(k.s,k.e)===k.raw)k.open();
}
function mcClear(){mcHit=null;mcBtn.hidden=mcRing.hidden=true;}
/** 算式右邊沒有別的內容、又放得下時，按鈕在右邊；不然在上方，不蓋住算式 */
function mcPlace(){
  const k=mcHit;if(!k)return;
  const box=(k.ta._rtv&&!k.ta._rtv.hidden?k.ta._rtv:k.ta).getBoundingClientRect();
  const all=[k.el,...(k.el===k.ta?[]:k.el.querySelectorAll('svg'))].map(g=>g.getBoundingClientRect()).filter(r=>r.width);
  if(k.el.classList.contains('rtd')&&all.length>1)all.shift();      // 自成一行的算式外框和欄位一樣寬，只看算式本身
  const top=Math.min(...all.map(r=>r.top)),bottom=Math.max(...all.map(r=>r.bottom)),right=Math.max(...all.map(r=>r.right));
  if(!k.el.isConnected||!all.length||bottom<box.top||top>box.bottom){mcBtn.hidden=mcRing.hidden=true;return;}
  mcBtn.hidden=false;
  const w=mcBtn.offsetWidth,ht=mcBtn.offsetHeight,c=k.ta.value[k.e];
  let x=right+8,y=(top+bottom-ht)/2;
  if(k.el===k.ta||(c!==undefined&&c!=='\n'&&!k.el.classList.contains('rtd'))||x+w>box.right-4){x=Math.min(right,box.right)-w;y=top-ht-4;if(y<4)y=bottom+4;}
  if(k.el!==k.ta){
    const left=Math.min(...all.map(r=>r.left));mcRing.hidden=false;
    mcRing.style.left=left-3+'px';mcRing.style.top=top-2+'px';mcRing.style.width=right-left+6+'px';mcRing.style.height=bottom-top+4+'px';
  }
  mcBtn.style.left=Math.max(4,Math.min(innerWidth-w-4,x))+'px';mcBtn.style.top=y+'px';
}
/** 點了一下算式：記住是哪一個，準備接第二下 */
function mcTouch(k,e){
  mcClear();mcHit={...k,x:e.clientX,y:e.clientY,t:e.timeStamp};
  mcPlace();requestAnimationFrame(mcPlace);setTimeout(mcPlace,250);
}
// 第二下：點第一下時欄位可能換成原始文字、版面也可能移動，所以看的是「同一個位置連點」，不看點到什麼
window.addEventListener('mousedown',e=>{
  const k=mcHit;if(!k||mcBtn.contains(e.target))return;
  if(e.button===0&&!e.shiftKey&&Math.hypot(e.clientX-k.x,e.clientY-k.y)<=6&&(e.detail===2||e.timeStamp-k.t<500)){
    e.preventDefault();e.stopImmediatePropagation();mcOpen();
  }
},true);
document.addEventListener('selectionchange',()=>{
  const k=mcHit,a=document.activeElement;if(!k)return;
  if((a!==k.ta&&!(a&&a._rteTa===k.ta))||k.ta.selectionStart!==k.ta.selectionEnd||(!(k.ta._tok&&k.ta._tok.on)&&k.ta.selectionStart!==k.at&&k.ta.selectionStart!==k.s&&k.ta.selectionStart!==k.e))mcClear();
});
document.addEventListener('input',e=>{if(mcHit&&(e.target===mcHit.ta||e.target._rteTa===mcHit.ta))mcClear();},true);
document.addEventListener('focusout',()=>setTimeout(()=>{const k=mcHit,a=document.activeElement;if(k&&a!==k.ta&&!(a&&a._rteTa===k.ta))mcClear();},0));
window.addEventListener('scroll',()=>{mcPlace();gapHide();},{capture:true,passive:true});
window.addEventListener('resize',()=>{mcPlace();gapHide();});

/* ---- 點一下算式後複製、剪下：作用在有外框的那個算式 ---- */
/** 剛點過的算式現在在欄位文字的哪一段 {a,b}；欄位已經有選取、游標移走或內容改過就傳回 null。「收成代號」時算的是代號的位置 */
function mcSpan(k){
  const ta=k.ta,v=ta.value,T=ta._tok,on=T&&T.on;let r=null;
  if(!on)r=v.slice(k.s,k.e)===k.raw?{a:k.s,b:k.e}:null;
  else for(const m of v.matchAll(TOK_RE))
    if(T.map[m[1]]===k.raw&&tokExpand(v.slice(0,m.index),T.map).length===k.s)r={a:m.index,b:m.index+m[0].length};
  const c=ta.selectionStart;
  return r&&c===ta.selectionEnd&&(c===r.a||c===r.b)?r:null;
}
/** 沒有另外選取文字時，複製、剪下整個算式的原始寫法；用瀏覽器的刪除，Cmd+Z 和「上一步」都能復原 */
function mcCopy(e){
  const k=mcHit,el=document.activeElement;
  if(!k||!e.clipboardData||(el!==k.ta&&!(el&&el._rteTa===k.ta))||(k.ta._rich&&k.ta._rich.comp))return;
  if(el!==k.ta){if(!getSelection().isCollapsed)return;richSyncSel(k.ta);}
  const r=mcSpan(k);if(!r)return;
  e.preventDefault();e.stopImmediatePropagation();
  e.clipboardData.setData('text/plain',k.raw);
  if(e.type!=='cut')return;
  mcClear();HIST.commit();
  k.ta.setSelectionRange(r.a,r.b);
  document.execCommand('delete');
}
document.addEventListener('copy',mcCopy,true);
document.addEventListener('cut',mcCopy,true);

/* ---- 點一下：游標放在算式前面或後面 ---- */
/** 點的位置算在算式的後半還是前半；長算式折成兩三行時，照讀的順序算一半在哪裡 */
function mcAfter(el,x,y){
  const ps=[...el.querySelectorAll('mjx-container>svg')].map(g=>g.getBoundingClientRect()).filter(r=>r.width);
  if(!ps.length)ps.push(el.getBoundingClientRect());
  const all=ps.reduce((n,r)=>n+r.width,0);let before=0;
  for(const r of ps){
    if(y>r.bottom&&r!==ps[ps.length-1]&&ps.some(q=>q.top>r.top+r.height/2&&y>=q.top-4)){before+=r.width;continue;}   // 在這一段的下面幾行
    if(y<r.top-4&&ps.some(q=>q.bottom<r.bottom-r.height/2&&y<=q.bottom+4))continue;                                // 在這一段的上面幾行
    before+=Math.max(0,Math.min(r.width,x-r.left));
  }
  return before>=all/2;
}

/** 欄位裡某個算式的起點、終點（在原始文字裡的位置） */
function chipRange(ta,m){
  const s=richOff(ta._rtv,m.parentNode,[...m.parentNode.childNodes].indexOf(m));
  return {s,e:s+(m.dataset.raw||'').length};
}
/** 畫面上一點對應到原始文字的位置；不在這個欄位裡就傳回 null */
function richOffAt(ta,x,y){
  const rv=ta._rtv,el=document.elementFromPoint(x,y),m=el&&el.closest&&el.closest('.rtm');
  if(m&&rv.contains(m)){const c=chipRange(ta,m);return mcAfter(m,x,y)?c.e:c.s;}
  let n=null,o=0;
  if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(p){n=p.offsetNode;o=p.offset;}}
  else if(document.caretRangeFromPoint){const p=document.caretRangeFromPoint(x,y);if(p){n=p.startContainer;o=p.startOffset;}}
  return n&&rv.contains(n)?richOff(rv,n,o):null;
}
/** 從算式開始按住拖曳：按住的那個算式整個選進來，往哪邊拖都一樣；拖出欄位時，用欄位裡最靠近的位置 */
function chipDrag(ta,c,e0){
  let on=false;
  const mv=e=>{
    if(!(e.buttons&1)){up();return;}
    if(!on&&Math.hypot(e.clientX-e0.clientX,e.clientY-e0.clientY)<5)return;
    const b=ta._rtv.getBoundingClientRect(),into=(v,a,z)=>Math.max(a+3,Math.min(z-3,v));
    const o=richOffAt(ta,into(e.clientX,b.left,b.right),into(e.clientY,b.top,b.bottom));if(o===null)return;
    on=true;
    if(o<=c.s&&(o<c.s||e.clientX<e0.clientX))richSetSel(ta,c.e,o);else richSetSel(ta,c.s,Math.max(o,c.e));
  };
  const up=()=>{document.removeEventListener('mousemove',mv,true);document.removeEventListener('mouseup',up,true);};
  document.addEventListener('mousemove',mv,true);document.addEventListener('mouseup',up,true);
}
function chipDown(ta,m,e){
  if(e.button!==0)return;
  e.preventDefault();
  if(e.detail>2)return;
  const rv=ta._rtv,c=chipRange(ta,m),at=mcAfter(m,e.clientX,e.clientY)?c.e:c.s;
  const had=document.activeElement===rv,a=ta.selectionStart,b=ta.selectionEnd;
  rv.focus({preventScroll:true});
  if(e.shiftKey&&had){richSetSel(ta,at<a?b:a,at);return;}
  ta.setSelectionRange(at,at);
  mcTouch({ta,s:c.s,e:c.e,at,raw:m.dataset.raw,el:m,open(){
    const w=ta.value[c.s+1]==='$'?2:1;ta.setSelectionRange(c.s+w,c.s+w);MathEditor.openFresh(ta);
  }},e);
  chipDrag(ta,c,e);
}

/* ---- 選到的算式加上和文字相同的底色（瀏覽器不會替算式的圖上色） ---- */
let selChips=new Set();
/** 選取範圍裡的算式；範圍的頭尾落在算式裡面時，和 richOff 一樣當作在算式前面 */
function chipsInSel(){
  const s=getSelection(),el=document.activeElement;
  if(!el||!el._rteTa||!s.rangeCount||s.isCollapsed)return [];
  const r=s.getRangeAt(0).cloneRange(),inChip=n=>(n.nodeType===1?n:n.parentElement).closest('.rtm');
  if(!el.contains(r.startContainer)||!el.contains(r.endContainer))return [];
  const a=inChip(r.startContainer),b=inChip(r.endContainer);
  if(b)r.setEndBefore(b);if(a)r.setStartBefore(a);
  return [...el.querySelectorAll('.rtm')].filter(m=>{const p=m.parentNode,i=[...p.childNodes].indexOf(m);return r.comparePoint(p,i)===0&&r.comparePoint(p,i+1)===0;});
}
function chipSelMark(){
  const el=document.activeElement;if(el&&el._rteTa&&el._rteTa._rich&&el._rteTa._rich.comp)return;
  const now=new Set(chipsInSel());
  selChips.forEach(m=>{if(!now.has(m))m.classList.remove('rtsel');});
  now.forEach(m=>m.classList.add('rtsel'));
  selChips=now;
}
document.addEventListener('selectionchange',chipSelMark);

/** 沒在編輯時才顯示排版結果的欄位（解答、代號與原始碼模式）：點一下回到原始文字，游標在算式前面或後面 */
function viewDown(ta,m,e,focusAt){
  if(e.button!==0)return;
  const s=+m.dataset.s,en=+m.dataset.e,raw=(ta._tok?ta._tok.get():ta.value).slice(s,en),nd=!!ta.dataset.nodollar,at=mcAfter(m,e.clientX,e.clientY)?en:s;
  focusAt(at);
  mcTouch({ta,s,e:en,at,raw,el:ta,open(){
    if(nd){MathEditor.editRange(ta,s,en,'正在修改這一段答案，按「插入並關閉」或「連續插入」會取代原本的；按「清除」則改成新增。');return;}
    const w=ta.value[s+1]==='$'?2:1;ta.setSelectionRange(s+w,s+w);MathEditor.openFresh(ta);
  }},e);
}

/* ---- 算式的上下：插入一行文字 ---- */
const gapEl=h('div',{class:'mc-gap',hidden:true,'aria-hidden':'true'},h('span',{},'＋ 插入一行文字'));
let gapAt=null;   // 現在顯示的位置 {ta,p,caret}
function gapHide(){if(gapAt){gapAt.ta._rtv.classList.remove('mc-ins');gapAt=null;}gapEl.hidden=true;}

/** 把欄位切成一行一行：換行，以及自成一行的算式（$$…$$）前後 */
function gapRows(v){
  const rows=[];let s=0;
  const cut=(e,next)=>{rows.push({s,e});s=next;};
  const walk=l=>l.forEach(g=>{
    if(g.t==='fmt'){walk(g.kids);return;}
    if(g.t==='math'){if(g.w===2){if(g.s>s)cut(g.s,g.s);if(g.e<v.length&&v[g.e]!=='\n')cut(g.e,g.e);}return;}
    for(let i=g.s;i<g.e;i++)if(v[i]==='\n')cut(i,i+1);
  });
  walk(richParse(v,0,v.length));rows.push({s,e:v.length});
  return rows;
}
/** 算式行：有多行算式，或整行只有算式、題號和標點 */
function gapMathRow(t){
  if(/\$\$|\\\\|\\begin\{/.test(t)&&t.includes('$'))return true;
  const n=t.replace(/\$[^$]*\$/g,'');
  return n!==t&&/^[\s\d()（）.,，。、;；:：①-⑳]*$/.test(n);
}
function gapRect(ta,r){
  const v=ta.value,rv=ta._rtv;if(!v.slice(r.s,r.e).trim())return null;
  let top=Infinity,bottom=-Infinity;
  const add=b=>{if(b.width&&b.height){top=Math.min(top,b.top);bottom=Math.max(bottom,b.bottom);}};
  const math=[];
  rv.querySelectorAll('.rtm').forEach(m=>{const c=chipRange(ta,m);if(c.s>=r.s&&c.e<=r.e){math.push(c);add(m.getBoundingClientRect());m.querySelectorAll('svg').forEach(g=>add(g.getBoundingClientRect()));}});
  let from=r.s;
  const text=(a,b)=>{if(!v.slice(a,b).trim())return;const p=richPos(rv,a),q=richPos(rv,b),g=document.createRange();try{g.setStart(p[0],p[1]);g.setEnd(q[0],q[1]);}catch(e){return;}[...g.getClientRects()].forEach(add);};
  math.forEach(c=>{text(from,c.s);from=c.e;});text(from,r.e);
  return top<bottom?{top,bottom}:null;
}
/** 滑鼠所在的插入位置；不在算式行的上下就傳回 null */
function gapFind(ta,x,y){
  const rv=ta._rtv,v=ta.value,box=rv.getBoundingClientRect();
  if(ta.tagName!=='TEXTAREA'||(ta._oneline&&ta._oneline())||!v.includes('$')||x<box.left||x>box.right)return null;
  const rows=gapRows(v);
  if(!rows.some(r=>gapMathRow(v.slice(r.s,r.e))))return null;
  rows.forEach(r=>{r.m=gapMathRow(v.slice(r.s,r.e));r.r=gapRect(ta,r);});
  const inFmt=p=>fmtGroups(v).some(g=>g.o<p&&p<=g.c);
  for(let i=0;i<=rows.length;i++){
    const a=rows[i-1],b=rows[i];
    if(!((a&&a.m)||(b&&b.m))||(a&&!a.r)||(b&&!b.r))continue;     // 旁邊已經有空行，直接點空行就好
    let t=a?a.r.bottom:b.r.top-9,d=b?b.r.top:a.r.bottom+9;
    if(d-t<8){const c=(t+d)/2;t=c-4;d=c+4;}
    if(y<t||y>d)continue;
    const p=a?a.e:0;if(inFmt(p))return null;
    const caret=!a?0:v[p]==='\n'||p===v.length||!/\$\$$/.test(v.slice(a.s,p))?p+1:p;
    return {ta,p,caret,y:(t+d)/2,box};
  }
  return null;
}
function gapShow(ta,e){
  if(ta._rich.comp)return;
  const g=!e.buttons&&!(mcHit&&mcHit.ta===ta&&e.timeStamp-mcHit.t<500)?gapFind(ta,e.clientX,e.clientY):null;
  gapHide();if(!g||g.y<g.box.top-2||g.y>g.box.bottom+2)return;
  gapAt=g;ta._rtv.classList.add('mc-ins');
  gapEl.hidden=false;gapEl.style.left=g.box.left+6+'px';gapEl.style.width=g.box.width-12+'px';gapEl.style.top=g.y+'px';
}
/** 插入空行又沒打字就離開：收回，考卷上才不會多一行空白 */
function gapUndo(ta){
  const k=ta._gapIns;ta._gapIns=null;
  if(!k||ta.value!==k.after)return null;
  ta.value=k.before;ta.dispatchEvent(new Event('input',{bubbles:true}));
  return k;
}
function gapInsert(ta,g){
  const old=gapUndo(ta);let {p,caret}=g;
  if(old&&p>old.p){p--;caret--;}
  const before=ta.value,after=before.slice(0,p)+'\n'+before.slice(p);
  ta.value=after;ta._gapIns={p,before,after};
  ta._rtv.focus({preventScroll:true});
  ta.setSelectionRange(caret,caret);
  ta.dispatchEvent(new Event('input',{bubbles:true}));
  richBuild(ta);richSetSel(ta,caret,caret);
}

/** MathJax 的算式自己會接滑鼠（報讀用），點了會清掉選取、把焦點搶走，所以不讓它收到；工作台其他地方照樣收得到 click */
function mathMute(root){
  const inMath=e=>e.target.closest&&e.target.closest('.rtm');
  root.addEventListener('click',e=>{
    if(!e.isTrusted||!inMath(e))return;
    e.stopPropagation();root.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:e.detail,clientX:e.clientX,clientY:e.clientY}));
  },true);
  root.addEventListener('dblclick',e=>{if(inMath(e))e.stopPropagation();},true);
}

/** 接到「直接顯示排版後的數學式」的欄位上 */
function mathClickInit(ta){
  const rv=ta._rtv;let raf=0;
  mathMute(rv);
  rv.addEventListener('mousemove',e=>{if(!richOn(ta)||raf)return;raf=requestAnimationFrame(()=>{raf=0;gapShow(ta,e);});});
  rv.addEventListener('mouseleave',()=>{cancelAnimationFrame(raf);raf=0;gapHide();});
  rv.addEventListener('mousedown',e=>{
    if(!richOn(ta))return;
    if(ta._rich.comp){if(e.target.closest&&e.target.closest('.rtm'))e.stopPropagation();return;}   // 還在組字：先讓瀏覽器結束組字
    const g=e.button===0&&!e.shiftKey&&e.detail<2?gapFind(ta,e.clientX,e.clientY):null;
    gapHide();
    if(g){e.preventDefault();e.stopPropagation();mcClear();gapInsert(ta,g);return;}
    const m=e.target.closest&&e.target.closest('.rtm');
    if(m&&rv.contains(m)){e.stopPropagation();chipDown(ta,m,e);}
  },true);
  rv.addEventListener('blur',()=>{if(ta._gapIns&&document.hasFocus()&&!MathEditor.isOpen())gapUndo(ta);});
}
setTimeout(()=>document.body.append(gapEl,mcRing,mcBtn),0);
