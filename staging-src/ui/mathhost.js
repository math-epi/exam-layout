// © math.epi
// 數學式編輯器由網址載入（math-epi/math-editor，編輯器發布一次，考卷和講義一起更新），不再包在網頁裡。
// 考卷開啟時就會用到 window.MathEditor，所以先放一個替身（mathStandIn）讓考卷正常開啟；
// 編輯器到了會換掉 window.MathEditor，再由 mathAttach 把開啟期間記下的快速鍵、設定列、最後游標所在的欄位交給它。
const MATH_SRC='https://math-epi.github.io/math-editor/math-editor.js',
  MATH_SRC2='https://cdn.jsdelivr.net/gh/math-epi/math-editor@1/math-editor.js',
  MATH_KEEP='math-editor-last',MATH_WAIT=6000;
const MATH={ready:false,state:'loading',binds:[],rows:null,last:null,want:null,btn:null};

/** MathJax 就緒（不靠編輯器通知）：只做一次 */
function mathJaxReady(){
  if(MATH.ready)return;
  MATH.ready=true;
  if(MathEditor.version)MathEditor.setMathReady();
  rtAll();if(outTab==='preview')renderOut();
}
window.__mjReady=()=>{try{MathJax.startup.promise.then(mathJaxReady);}catch(e){}};
(function mathJaxWatch(){
  let n=0;const t=setInterval(()=>{
    if(window.MathJax&&MathJax.tex2svg){clearInterval(t);if(!MATH.ready)window.__mjReady();}
    else if(++n>200)clearInterval(t);
  },250);
})();

const mathIsField=el=>!!el&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&el.type==='text'))&&el.classList.contains('mm-target');
function mathInMath(v,pos){
  let st=0;
  for(let i=0;i<pos;i++){
    if(v[i]==='\\'){i++;continue;}
    if(v[i]!=='$')continue;
    if(v[i+1]==='$'&&i+1<pos){st=st===2?0:(st===0?2:st);i++;}
    else st=st===1?0:(st===0?1:st);
  }
  return st>0;
}
const mathKeyLabel=id=>(IS_MAC?'Option':'Alt')+'+'+(id==='blank'?'B':'M');

/** 編輯器還沒到就按了：記下來，好了自動打開；載入失敗過就重新載入 */
function mathLater(name,args){
  const ta=args[0]||null;
  MATH.want={name,args,ta,text:ta&&ta.value,at:Date.now()};
  if(MATH.state==='fail')mathLoad();
  toast('數學式編輯器載入中，好了會自動打開。');
}

const mathStandIn={
  version:'',
  init(){},preload(){},close(){MATH.want=null;},
  open:el=>mathLater('open',[el||null]),
  openFresh:el=>mathLater('openFresh',[el||null]),
  editRange:(...a)=>mathLater('editRange',a),
  isOpen:()=>false,
  isReady:()=>MATH.ready,
  lastField:()=>MATH.last,
  setLastField:el=>{MATH.last=el;},
  isField:mathIsField,
  inMath:mathInMath,
  hotkeyLabel:mathKeyLabel,
  bindHotkey:(el,id,fn)=>{MATH.binds.push({el,id,fn});fn(mathKeyLabel(id),el);return el;},
  mountHotkeys:box=>{const r=MATH.rows={box,real:null};return {cancel:()=>{if(r.real)r.real.cancel();}};}
};

function mathStandInKey(e){
  if(MathEditor.version||e.code!=='KeyM'||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();e.stopImmediatePropagation();
  const a=document.activeElement,t=(a&&a._rteTa)||a;
  if(!e.repeat)MathEditor.open(mathIsField(t)?t:null);
}
function mathStandInFocus(e){
  const t=(e.target&&e.target._rteTa)||e.target;
  if(!MathEditor.version&&mathIsField(t))MATH.last=t;
}
/** 右下角的按鈕先放一個一樣的，編輯器到了換成它自己的 */
function mathStandInButton(){
  MATH.btn=h('button',{type:'button',id:'mmLaunch',class:'btn primary mm-wait',onmousedown:e=>e.preventDefault(),onclick:()=>MathEditor.open(null)},'∑ 數學式編輯器（'+mathKeyLabel('open')+'）');
  document.body.append(MATH.btn);
}

/** 先跑完 code 才知道成不成功：壞掉或不是編輯器就回 false，換下一個來源 */
function mathRun(code,url){
  if(!/^\/\*! 數學式編輯器 math-editor v1\.\d/.test(code))return false;
  const s=document.createElement('script');s.textContent=code+'\n//# sourceURL='+url;
  if(MATH.btn){MATH.btn.remove();MATH.btn=null;}
  document.head.append(s);s.remove();
  if(window.MathEditor.version)return true;
  mathStandInButton();return false;
}
async function mathGet(url){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),MATH_WAIT);
  try{const r=await fetch(url,{cache:'no-cache',signal:c.signal});return r.ok?await r.text():'';}
  catch(e){return '';}finally{clearTimeout(t);}
}
async function mathKept(){try{const r=await (await caches.open(MATH_KEEP)).match(MATH_SRC);return r?await r.text():'';}catch(e){return '';}}
async function mathKeep(code){try{await (await caches.open(MATH_KEEP)).put(MATH_SRC,new Response(code,{headers:{'content-type':'text/javascript;charset=utf-8'}}));}catch(e){}}

/** 最新版 → 備用網站 → 這個瀏覽器留著的上一份（離線時用） */
async function mathLoad(){
  MATH.state='loading';
  for(const url of [MATH_SRC,MATH_SRC2]){
    const code=await mathGet(url);
    if(code&&mathRun(code,url)){mathKeep(code);return mathAttach();}
  }
  const kept=await mathKept();
  if(kept&&mathRun(kept,MATH_SRC))return mathAttach();
  MATH.state='fail';
  if(MATH.want){MATH.want=null;toast('數學式編輯器載入失敗。請確認網路後再按一次；數學式也可以先用 $…$ 直接打。');}
}

function mathAttach(){
  MATH.state='ok';
  const E=window.MathEditor;
  E.init();
  if(MATH.ready)E.setMathReady();
  if(MATH.last&&MATH.last.isConnected)E.setLastField(MATH.last);
  MATH.binds.filter(b=>b.el.isConnected).forEach(b=>E.bindHotkey(b.el,b.id,b.fn));MATH.binds=[];
  if(MATH.rows){MATH.rows.box.replaceChildren();MATH.rows.real=E.mountHotkeys(MATH.rows.box);}
  wdPlace();
  setTimeout(()=>E.preload(),1500);
  mathResume(E);
}
/** 剛才按過就接著打開；欄位不見了、改過字或隔太久就不打開 */
function mathResume(E){
  const w=MATH.want;MATH.want=null;
  if(!w||Date.now()-w.at>20000||(w.ta&&(!w.ta.isConnected||w.ta.value!==w.text)))return;
  document.querySelectorAll('.toast').forEach(n=>n.remove());
  E[w.name](...w.args);
}

window.MathEditor=mathStandIn;
window.addEventListener('keydown',mathStandInKey,true);
document.addEventListener('focusin',mathStandInFocus);
mathStandInButton();
mathLoad();
