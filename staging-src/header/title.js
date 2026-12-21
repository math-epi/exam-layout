/* ============================================================
 * 版頭｜大標題、校名與預覽直接填寫
 * ------------------------------------------------------------
 * 考試類別／年級／科目等選項，大標題組合（titleGroups、freeTitle、titleFill），以及在預覽上直接填寫版頭欄位的 hde* 函式。
 * ============================================================ */

const EXAM_TYPES=['第一次段考','第二次段考','第三次段考','第一次月考','第二次月考','第三次月考','第一次定期考','第二次定期考','第三次定期考','期初考','期中考','期末考','補考'];
const GRADES=['一年級','二年級','三年級'];
const SUBJECTS=['數學','數學科','數學A','數學B','選修數學甲','選修數學乙'];
const SUFFIXES=['試題','試卷','考卷','題本'];
const TITLE_TOKENS=[['學校','school'],['學年度','year'],['學期','semester'],['考試類別','examType'],['年級','grade'],['科目','subject'],['卷別','titleSuffix']];
const DEFAULT_TITLE='【學校】　【學年度】 學年度第【學期】學期 【考試類別】　【年級】 【科目】 【卷別】';
const cval=v=>String(v==null?'':v).trim();
const SCHOOL_DEF='○○高級中學',OLD_SCHOOL_DEF='國立羅東高級中學';
const schoolOf=C=>C.schoolHide?'':cval(C.school)||SCHOOL_DEF;

function titleGroups(C){
  const y=cval(C.year),m=cval(C.semester);
  let term='';
  if(y&&m)term=`${C.year} 學年度第${C.semester}學期`;else if(y)term=`${C.year} 學年度`;else if(m)term=`第${C.semester}學期`;
  const keep=a=>a.filter(x=>cval(x));
  return [keep([schoolOf(C)]),keep([term,C.examType]),keep([C.grade,C.subject,C.titleSuffix])];
}

function freeTitle(C){
  let t=C.titleText||'';
  TITLE_TOKENS.forEach(([n,k])=>{t=t.split(`【${n}】`).join(k==='school'?schoolOf(C):cval(C[k]));});
  return t.replace(/\s*\n\s*/g,' ').trim();
}

// © math.epi
// 版頭直接在預覽上填寫：欄位是 contenteditable；打字時不重畫預覽（才不會打斷注音選字），離開欄位後再重畫
let HDE=false,hdeStale=false;
const HDE_PT=(()=>{try{const d=document.createElement('div');d.contentEditable='plaintext-only';return d.contentEditable==='plaintext-only';}catch(e){return false;}})();
const hdeBusy=()=>{const a=document.activeElement;return !!(a&&a.classList&&a.classList.contains('hde'));};
function hdeTouch(el){
  applyBoxVars();save();refreshChips();
  const p=el&&el.closest?el.closest('.paper'):null;
  if(p){try{fitQuizTitle(p);}catch(e){}}
  try{drawHdEdit();}catch(e){}
  try{pgGuideSchedule();}catch(e){}
  if(window.syncBulkBtns)syncBulkBtns();
}
// o: get()=存在資料裡的原始文字；set(v)；ph=灰色提示；show()=沒在編輯時顯示的文字（可略）；render(el)=沒在編輯時自行畫（可略）；seed=編輯時資料是空的就先放這段字
function hdeField(tag,cls,o){
  const el=h(tag,{class:(cls?cls+' ':'')+'hde'+(o.multi?' hde-multi':'')});
  el.setAttribute('contenteditable',HDE_PT?'plaintext-only':'true');
  el.setAttribute('spellcheck','false');el.setAttribute('role','textbox');
  el.setAttribute('aria-label',o.label||'版頭文字');
  el.dataset.hdePh=typeof o.ph==='function'?o.ph():(o.ph||'');
  el.dataset.hdeKey=o.key||'';
  const raw0=String(o.get()||'');
  let rich=false,comp=false,edited=false,last=raw0;
  const draw=()=>{
    if(o.render){el.textContent='';o.render(el);rich=true;return;}
    const disp=o.show?String(o.show()||''):raw0;
    if(disp!==raw0||/[$\\]/.test(disp)){el.innerHTML=plainField(disp);rich=true;}else el.textContent=disp;
  };
  draw();
  const read=()=>o.multi?String(el.textContent).replace(/\u00a0/g,' '):String(el.textContent).replace(/\u00a0/g,' ').replace(/\s*[\r\n]+\s*/g,' ');
  const push=()=>{let v=read();if(o.multi&&!hdeBusy())v=v.replace(/\n+$/,'');if(v===last)return;last=v;hdeStale=true;o.set(v);hdeTouch(el);};
  el.addEventListener('focus',()=>{
    if(rich){
      rich=false;hdeStale=true;
      el.textContent=o.get()||o.seed||'';
      if(o.onFocus)o.onFocus(el);
      const r=document.createRange();r.selectNodeContents(el);r.collapse(false);
      const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
    }
  });
  el.addEventListener('input',e=>{
    edited=true;
    if(comp||e.isComposing)return;
    if(el.firstChild&&!el.textContent)el.textContent='';
    push();
  });
  el.addEventListener('compositionstart',()=>{comp=true;});
  el.addEventListener('compositionend',()=>{comp=false;edited=true;push();});
  el.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'||(e.key==='Enter'&&!o.multi)){e.preventDefault();el.blur();}
  });
  if(!HDE_PT)el.addEventListener('paste',e=>{
    e.preventDefault();
    const t=String((e.clipboardData||window.clipboardData).getData('text')||'').replace(/\s*[\r\n]+\s*/g,o.multi?'\n':' ');
    document.execCommand('insertText',false,t);
  });
  el.addEventListener('blur',()=>{
    comp=false;if(edited){push();if(o.onDone)try{o.onDone();}catch(e){}}
    setTimeout(()=>{if(hdeStale&&!hdeBusy()){hdeStale=false;scheduleOutput();}},0);
  });
  return el;
}
const hdeTitle=C=>hdeField('span','hde-title',{key:'title',label:'大標題',get:()=>C.titleText||'',show:()=>freeTitle(C),set:v=>{C.titleText=v;},ph:()=>'點這裡輸入大標題，例：'+titleExample(C)});
const hdeScope=C=>hdeField('span','',{key:'scope',label:'命題範圍',get:()=>C.scope||'',set:v=>{C.scope=v;},ph:'點這裡輸入命題範圍'});
const hdeNote=C=>hdeField('span','',{key:'note',label:'備註',get:()=>C.note||'',set:v=>{C.note=v;},ph:'點這裡輸入備註'});
// 舊的「填空式」大標題：點一下，把現在看到的文字轉成直接輸入
function titleToFree(C){
  if(C.titleMode==='free')return;
  const t=LAY(C).quiz?quizTitleGroups(C).join('  '):titleGroups(C).map(g=>g.join(' ')).filter(Boolean).join('  ');
  C.titleText=t;C.titleMode='free';
}
function titleFill(el,C,quiz){
  const legacy=()=>quiz?quizTitleGroups(C).map(plainField).join('　'):titleHtml(C);
  if(!HDE){el.innerHTML=(quiz&&C.titleMode!=='free')?legacy():titleHtml(C);return el;}
  if(C.titleMode==='free'){el.replaceChildren(hdeTitle(C));return el;}
  el.innerHTML=legacy();
  const lg=h('span',{class:'hde hde-legacy',title:'這是舊的「填空式」大標題。點一下，就能直接在這裡修改文字。'});
  lg.innerHTML=el.innerHTML;el.replaceChildren(lg);
  lg.addEventListener('click',()=>{
    titleToFree(C);hdeStale=true;save();refreshChips();
    const f=hdeTitle(C);el.replaceChildren(f);f.focus();
    const r=document.createRange();r.selectNodeContents(f);r.collapse(false);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
  });
  return el;
}