/* ============================================================
 * 核心｜自動暫存：每個分頁各存各的
 * ------------------------------------------------------------
 * 同一份內容存三個地方：
 *   sessionStorage  這個分頁自己的。重新整理、Chrome 恢復分頁時用，別的分頁碰不到。
 *   localStorage    全部分頁共用一格，放最後修改的那份。新開的分頁用；欄位和舊版相同，退版也讀得到。
 *   IndexedDB       每個分頁一份（暫存格 slot）。分頁關掉後，在「找回考卷」拿得回來。
 * 暫存格的編號記在前兩處的 LS_SLOT，寫成「編號|修改時間」；時間和 LS_CHG 不合，表示內容是舊版程式寫的，編號不能用。
 * 開著的分頁用 navigator.locks 占住自己的編號：複製出來的分頁占不到，就換新編號，不會寫到同一格。
 * ============================================================ */
const LS_SLOT=LS_KEY+'-slot',SLOT_DB=STAGING?'exam-slots-staging':'exam-slots',SLOT_KEEP=20,SLOT_WAIT=1500;
let mySlot='',autoFrom=null,saveT=0;

/** 讀一處暫存；沒有就回傳 null。 */
function autoRead(area){
  try{
    const text=area.getItem(LS_KEY);if(!text)return null;
    const chg=+area.getItem(LS_CHG)||0,[id,at]=String(area.getItem(LS_SLOT)||'').split('|');
    return {text,chg,exp:+area.getItem(LS_EXP)||0,slot:at===String(chg)?id:''};
  }catch(e){return null;}
}
function autoStamp(area){area.setItem(LS_CHG,String(lastChange));area.setItem(LS_EXP,String(lastExport));area.setItem(LS_SLOT,mySlot+'|'+lastChange);}
/** 寫進這個分頁自己的暫存。放不下就清掉，免得重新整理時讀到舊內容。 */
function autoWriteTab(text){
  try{sessionStorage.setItem(LS_KEY,text);autoStamp(sessionStorage);return true;}
  catch(e){try{sessionStorage.removeItem(LS_KEY);}catch(e2){}return false;}
}
function autoWriteShared(text){try{localStorage.setItem(LS_KEY,text);autoStamp(localStorage);return true;}catch(e){return false;}}
/** 存檔狀態變了（下載過）：共用的那格是別份考卷時不能改。 */
function autoStampOnly(){
  for(const area of [sessionStorage,localStorage])try{const o=autoRead(area);if(o&&o.slot&&o.slot===mySlot)autoStamp(area);}catch(e){}
}
/** 立刻暫存；兩處都寫不進去才算失敗。 */
function autoSaveNow(){
  clearTimeout(saveT);saveT=0;
  peekData();
  const text=JSON.stringify(S),tab=autoWriteTab(text),shared=autoWriteShared(text);
  slotSave(text);
  autoOk=tab||shared;if(autoOk)lastAuto=Date.now();
  return autoOk;
}

/** 開網頁時要用的暫存：先用這個分頁自己的，沒有才用最後修改的那份。順便帶回它的存檔狀態。 */
function autoLoad(ok){
  for(const area of ['sessionStorage','localStorage']){
    let o=null;try{o=autoRead(window[area]);}catch(e){}
    const st=o&&ok(o.text);if(!st)continue;
    autoFrom={slot:o.slot,own:area==='sessionStorage'};lastChange=o.chg;lastExport=o.exp;
    return st;
  }
  return null;
}

// ---- 暫存格（IndexedDB） ----
function slotRun(mode,fn){
  return new Promise((ok,no)=>{
    const t=setTimeout(()=>no(new Error('timeout')),4000),fail=e=>{clearTimeout(t);no(e);},rq=indexedDB.open(SLOT_DB,1);
    rq.onupgradeneeded=()=>rq.result.createObjectStore('s',{keyPath:'id'});
    rq.onerror=()=>fail(rq.error);
    rq.onsuccess=()=>{
      const db=rq.result,tx=db.transaction('s',mode),out=fn(tx.objectStore('s'));
      tx.oncomplete=()=>{clearTimeout(t);db.close();ok(out&&out.result);};
      tx.onerror=tx.onabort=()=>{db.close();fail(tx.error);};
    };
  });
}
const slotLockName=id=>SLOT_DB+'-'+id;
/** 占住編號直到分頁關掉；重新整理時舊頁面可能慢一點才放開，所以等一下。別的分頁占著就回傳 false。 */
function slotHold(id){
  if(!navigator.locks)return Promise.resolve(true);
  return new Promise(res=>{
    const c=new AbortController(),t=setTimeout(()=>c.abort(),SLOT_WAIT);
    navigator.locks.request(slotLockName(id),{signal:c.signal},()=>{clearTimeout(t);res(true);return new Promise(()=>{});}).catch(()=>{clearTimeout(t);res(false);});
  });
}
/** 決定這個分頁用哪一格。原本那格比讀到的內容還新（例如當機），就留著給老師找回，另用新的一格。 */
async function slotClaim(){
  const id=autoFrom&&autoFrom.slot;
  if(id&&await slotHold(id)){
    let r=null;try{r=await slotRun('readonly',st=>st.get(id));}catch(e){}
    if(!r||r.chg<=(autoFrom.chg0||0))return id;
    slotStale=id;
  }
  const fresh=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  await slotHold(fresh);return fresh;
}
let slotStale='',slotReady=null,slotNext=null,slotBusy=false;
/** 把考卷寫進自己那一格；連續修改時只寫最後一次。空白考卷不寫。 */
async function slotSave(text){
  if(!hasContent())return;
  const first=S.sections.flatMap(s=>s.qs).find(q=>String(q.stem||'').trim());
  slotNext={chg:lastChange,exp:lastExport,title:examFileBase(),n:qCount(),peek:first?noBox(first.stem).replace(/\s+/g,' ').slice(0,60):'',data:text};
  if(slotBusy)return;
  slotBusy=true;
  await slotReady;
  while(slotNext){const r=slotNext;slotNext=null;r.id=mySlot;try{await slotRun('readwrite',st=>st.put(r));}catch(e){}}
  slotBusy=false;
}
/** 其他分頁的暫存，新的在前；open＝那個分頁還開著。 */
async function slotOthers(){
  const L=await slotRun('readonly',st=>st.getAll()),held=new Set();
  if(navigator.locks)(await navigator.locks.query()).held.forEach(x=>held.add(x.name));
  return L.filter(r=>r.id!==mySlot).map(r=>({...r,open:r.id!==slotStale&&held.has(slotLockName(r.id))})).sort((a,b)=>b.chg-a.chg);
}
/** 開網頁後整理：太舊的刪掉；新開的分頁如果有沒存檔就關掉的考卷，提醒一次。 */
async function slotTidy(){
  const closed=(await slotOthers()).filter(r=>!r.open),cur=JSON.stringify(S);
  const lost=closed.slice(0,SLOT_KEEP).filter(r=>r.chg>r.exp&&!r.told&&r.data!==cur);
  await slotRun('readwrite',st=>{closed.slice(SLOT_KEEP).forEach(r=>st.delete(r.id));lost.forEach(({open,...r})=>st.put({...r,told:true}));});
  if(lost.length&&(slotStale||!autoFrom||!autoFrom.own))toast('有 '+lost.length+' 份考卷上次還沒存檔就關掉了，可以拿回來。',null,{label:'找回考卷',fn:()=>openBackupDlg()});
}
/** 考卷載入後呼叫一次。 */
function autoStart(){
  if(DEMO)return;
  if(autoFrom)autoFrom.chg0=lastChange;
  slotReady=slotClaim().then(id=>{
    mySlot=id;
    // 還沒修改也先記住這一份：別的分頁改了別份考卷之後，重新整理才不會換成那一份
    autoWriteTab(JSON.stringify(S));
    const o=autoRead(localStorage);if(o&&!o.slot&&o.chg===lastChange&&o.text===JSON.stringify(S))autoStamp(localStorage);
  }).catch(()=>{});
  slotReady.then(slotTidy).catch(()=>{});
  window.addEventListener('pagehide',()=>{if(saveT)autoSaveNow();});
}
