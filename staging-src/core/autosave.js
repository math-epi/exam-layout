/* ============================================================
 * 核心｜自動暫存：每個分頁各存各的
 * ------------------------------------------------------------
 * 同一份內容存三個地方：
 *   sessionStorage  這個分頁自己的。重新整理、Chrome 恢復分頁時用，別的分頁碰不到。
 *   localStorage    全部分頁共用一格，放最後修改的那份。新開的分頁用；欄位和舊版相同，退版也讀得到。
 *   IndexedDB       每個分頁一份（暫存格 slot）。分頁關掉後，在「找回考卷」拿得回來。
 * 暫存格的編號記在前兩處的 LS_SLOT，寫成「編號|修改時間」；時間和 LS_CHG 不合，表示內容是舊版程式寫的，編號不能用。
 * 考卷的檔名（docname.js）跟著內容一起放：前兩處在 LS_DOC，暫存格在 file 欄位；電腦裡那個檔案的代號只有暫存格放得下（fh 欄位）。
 * 更新時可能還有分頁開著舊版（v2.8.12 以前），它們只會寫共用的那一格；新版看到就另外留底（oldKeep），免得互相蓋掉。
 * 開著的分頁用 navigator.locks 占住自己的編號：複製出來的分頁占不到，就換新編號，不會寫到同一格。
 * ============================================================ */
const LS_SLOT=LS_KEY+'-slot',LS_DOC=LS_KEY+'-file',SLOT_DB=STAGING?'exam-slots-staging':'exam-slots',SLOT_KEEP=20,SLOT_WAIT=1500;
let mySlot='',autoFrom=null,saveT=0;

/** 讀一處暫存；沒有就回傳 null。 */
function autoRead(area){
  try{
    const text=area.getItem(LS_KEY);if(!text)return null;
    const chg=+area.getItem(LS_CHG)||0,[id,at]=String(area.getItem(LS_SLOT)||'').split('|');
    return {text,chg,exp:+area.getItem(LS_EXP)||0,slot:at===String(chg)?id:'',doc:docParse(area.getItem(LS_DOC),chg)};
  }catch(e){return null;}
}
function autoStamp(area){area.setItem(LS_CHG,String(lastChange));area.setItem(LS_EXP,String(lastExport));area.setItem(LS_SLOT,mySlot+'|'+lastChange);area.setItem(LS_DOC,JSON.stringify({at:lastChange,...docPack()}));}
/** 寫進這個分頁自己的暫存。放不下就清掉，免得重新整理時讀到舊內容。 */
function autoWriteTab(text){
  try{sessionStorage.setItem(LS_KEY,text);autoStamp(sessionStorage);return true;}
  catch(e){try{sessionStorage.removeItem(LS_KEY);}catch(e2){}return false;}
}
function autoWriteShared(text){oldKeep();try{localStorage.setItem(LS_KEY,text);autoStamp(localStorage);return true;}catch(e){return false;}}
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
    autoFrom={slot:o.slot,own:area==='sessionStorage',text:o.text};lastChange=o.chg;lastExport=o.exp;
    // 舊版存的沒有檔名；連著雲端硬碟的考卷還知道雲端上的檔名
    if(o.doc)DOC=o.doc;else docNew(st.gd&&st.gd.name,isDirty());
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
  const doc=DOC,id=autoFrom&&autoFrom.slot,held=id&&await slotHold(id);
  if(autoFrom)autoFrom.taken=!!id&&!held;
  if(held){
    let r=null;try{r=await slotRun('readonly',st=>st.get(id));}catch(e){}
    if(!r||r.chg<=(autoFrom.chg0||0)){docRelink(doc,r);return id;}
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
  slotNext={chg:lastChange,exp:lastExport,file:docPack(),fh:DOC.fh||null,title:examFileBase(),n:qCount(),peek:first?noBox(first.stem).replace(/\s+/g,' ').slice(0,60):'',data:text};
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

// ---- 還開著舊版的分頁 ----
/** 舊版分頁寫進共用那一格的考卷；是新版寫的、或就是這個分頁讀進來的那份，回傳 null。 */
function oldShared(){
  const o=autoRead(localStorage);
  return o&&!o.slot&&!(autoFrom&&autoFrom.text===o.text)?o:null;
}
const oldStems=st=>st.sections.flatMap(s=>s.qs).map(q=>String(q.stem||'').trim());
/** 是不是同一份接著改：標題相同，而且只有一題不同；那一題要是同一段文字接著打，或是新增、刪除、清空。其他都當成不同的考卷，寧可多留一份。 */
function oldSame(a,b){
  if(examFileBase(a)!==examFileBase(b))return false;
  const A=oldStems(a),B=oldStems(b),x=A.filter(t=>t&&!B.includes(t)),y=B.filter(t=>t&&!A.includes(t));
  if(x.length>1||y.length>1)return false;
  if(!x.length||!y.length)return x.length+y.length===0||A.some(t=>t&&B.includes(t));
  const [p,q]=[x[0],y[0]];let i=0;while(i<p.length&&p[i]===q[i])i++;
  return i*2>=Math.min(p.length,q.length);
}
/** 替舊版分頁的考卷留底。要在共用那一格被蓋掉以前呼叫：內容當場讀好，寫入可以慢一點。 */
function oldKeep(){
  const o=oldShared();if(!o||o.text===oldLast)return;
  let st;try{st=migrate(JSON.parse(o.text));}catch(e){return;}
  const filled=st.sections.flatMap(s=>s.qs).filter(q=>q.kind!=='group'&&qFilled(q));
  if(!filled.length)return;
  oldLast=o.text;
  const first=oldStems(st).find(Boolean),rec={chg:o.chg,exp:o.exp,title:examFileBase(st),n:filled.length,peek:first?noBox(first).replace(/\s+/g,' ').slice(0,60):'',data:o.text};
  const put=async()=>{
    const L=await slotRun('readonly',s=>s.getAll());
    if(L.some(r=>r.data===rec.data))return;
    const same=L.find(r=>r.id.startsWith('old-')&&oldSame(JSON.parse(r.data),st));
    if(same&&same.chg>rec.chg)return;
    rec.id=same?same.id:'old-'+rec.chg.toString(36)+Math.random().toString(36).slice(2,6);
    await slotRun('readwrite',s=>s.put(rec));
  };
  (navigator.locks?navigator.locks.request(SLOT_DB+'-old',put):put()).catch(()=>{oldLast='';});
}
let oldLast='',oldT=0;
/** 開網頁時呼叫：留底已經在格子裡的，之後舊版分頁再寫就再留。舊版一次寫兩個欄位，所以等一下再讀。 */
function oldWatch(){
  oldKeep();
  window.addEventListener('storage',e=>{if(e.key!==LS_KEY&&e.key!==LS_CHG)return;clearTimeout(oldT);oldT=setTimeout(oldKeep,200);});
}
/** 讀進來的如果就是留底的那份，它已經有分頁在用，留底就不用了。 */
async function oldDrop(){
  if(!autoFrom)return;
  const L=(await slotRun('readonly',s=>s.getAll())).filter(r=>r.id.startsWith('old-')&&r.data===autoFrom.text);
  if(L.length)await slotRun('readwrite',s=>{L.forEach(r=>s.delete(r.id));});
}
/** 舊版分頁重新整理成新版：舊版沒記下它開的是哪一份，只能打開最後修改的那份，所以提醒一次。 */
function oldNotice(){
  const nav=performance.getEntriesByType('navigation')[0];
  if(!autoFrom||autoFrom.own||!nav||nav.type!=='reload'||(autoFrom.slot&&!autoFrom.taken))return false;
  toast('已換成新版，打開的是最後修改的那份考卷。這個分頁原本如果是另一份，請按「找回考卷」，或開啟之前下載的考卷檔。',null,{label:'找回考卷',fn:()=>openBackupDlg()});
  return true;
}

/** 開網頁後整理：太舊的刪掉；新開的分頁如果有沒存檔就關掉的考卷，提醒一次。 */
async function slotTidy(){
  const closed=(await slotOthers()).filter(r=>!r.open),cur=JSON.stringify(S);
  const lost=closed.slice(0,SLOT_KEEP).filter(r=>r.chg>r.exp&&!r.told&&r.data!==cur);
  const old=oldNotice(),tell=lost.length&&!old&&(slotStale||!autoFrom||!autoFrom.own);
  await slotRun('readwrite',st=>{closed.slice(SLOT_KEEP).forEach(r=>st.delete(r.id));if(tell||old)lost.forEach(({open,...r})=>st.put({...r,told:true}));});
  if(tell)toast('有 '+lost.length+' 份考卷上次還沒存檔就關掉了，可以拿回來。',null,{label:'找回考卷',fn:()=>openBackupDlg()});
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
    oldWatch();
  }).catch(()=>{});
  slotReady.then(oldDrop).then(slotTidy).catch(()=>{});
  window.addEventListener('pagehide',()=>{if(saveT)autoSaveNow();});
}
