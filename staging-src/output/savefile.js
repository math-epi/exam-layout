// © math.epi
// 同一份考卷再存時，直接寫回原來的檔案，不跳「另存新檔」，也不問要不要覆蓋。
// 只有 DOC.fh（這份考卷開過或存過的那個檔案，見 core/docname.js）在的時候才寫回；開新考卷、從「找回考卷」拿回來、
// 瀏覽器不支援（Safari、Firefox）或不允許時都沒有，照舊跳存檔視窗。
// 寫入是先寫到暫時的檔案，全部寫好才換掉原檔（瀏覽器的做法），中途失敗時原檔不變。
const SAVE_KEY=PRINT_KEY.replace('P','S');

/** 問一件存檔的事；btns＝[代號,文字,樣式]，最後一個是預設。回傳按下的代號，關掉視窗回傳空字串。 */
function fileAsk(title,text,btns){
  const old=document.querySelector('.hist-note');if(old)old.hidden=true;   // 上一次的「已存檔」還在的話先收起來，免得看錯
  return new Promise(res=>{
    let pick='';
    const {ov}=modalBox('fileAsk',title,()=>res(pick),close=>[
      h('div',{style:'font-weight:700;font-size:16px;margin-bottom:6px'},title),
      h('p',{style:'margin:0 0 14px;font-size:14px;overflow-wrap:anywhere'},text),
      h('div',{style:'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap'},h('button',{class:'btn',type:'button',onclick:close},'取消'),
        ...btns.map(([k,n,c])=>h('button',{class:'btn '+(c||''),type:'button','data-pick':k,onclick:()=>{pick=k;close();}},n)))
    ],480);
    ov.querySelector('[data-pick]:last-child').focus();
  });
}
/** 能不能寫回原檔。'back' 寫回、'as' 改成另存新檔、'' 不存了。 */
async function fileReady(d){
  const how={mode:'readwrite'};
  try{
    if(await d.fh.queryPermission(how)!=='granted'){
      if(!await saveNoteOk(WRITE_NOTE)){histNote('已取消，尚未存檔。',2500);return '';}
      if(await d.fh.requestPermission(how)!=='granted')return await fileAsk('沒有存檔','瀏覽器沒有允許工作台改「'+d.name+'」，原檔沒有變。可以再存一次並按「儲存變更」，或另存一份。',[['as','另存新檔','primary']]);
    }
    if((await d.fh.getFile()).lastModified===d.mt)return 'back';
  }catch(e){
    const gone=e&&e.name==='NotFoundError';
    return await fileAsk('沒有存檔',gone?'找不到原來的「'+d.name+'」，可能已經搬走、改名或刪除。請另存一份。':'原來的「'+d.name+'」現在打不開。請另存一份。',[['as','另存新檔','primary']]);
  }
  return await fileAsk('這個檔案在別處改過','「'+d.name+'」在這份考卷上次開啟或存檔之後，又被別的分頁、別的程式或別台電腦改過。直接存會蓋掉那邊的修改。',[['back','蓋掉，用目前的內容','danger'],['as','另存新檔','primary']]);
}
/** 寫回原檔，回傳檔案新的修改時間；沒有寫好就丟出錯誤。 */
async function fileWrite(fh,data){
  const blob=new Blob([data],{type:'application/json'}),w=await fh.createWritable();
  try{await w.write(blob);await w.close();}catch(e){try{await w.abort();}catch(e2){}throw e;}
  const f=await fh.getFile();if(f.size!==blob.size)throw new Error('size');
  return f.lastModified;
}
let examSaving=false;
/** 存成考卷檔。state：存別份考卷（找回考卷清單裡的，file 是那份的檔名），不影響目前這份。as：一定要另存新檔。回傳存成的檔名，沒有存就是空字串。 */
async function examSaveFile(text,state,file,as){
  if(examSaving)return '';
  examSaving=true;
  try{return await examSaveRun(text,state,file,as);}finally{examSaving=false;}
}
async function examSaveRun(text,state,file,as){
  const doc=DOC,at=lastChange;
  // 剛取消密碼保護時，原檔名裡的「_加密」不對了，要換檔名
  let how=!state&&!as&&doc.fh&&examJsonName()===doc.name?await fileReady(doc):'as';
  if(!how)return '';
  const data=await examFileData(text,state);if(data===null)return '';
  if(how==='back')try{
    const mt=await fileWrite(doc.fh,data);
    docSaved(doc.name,doc,{fh:doc.fh,mt},at);flashMsg('已存檔：'+doc.name);histNote('已存檔：'+doc.name,2500);return doc.name;
  }catch(e){
    console.error(e);
    how=await fileAsk('沒有存好','寫回「'+doc.name+'」失敗，原檔沒有變（可能是磁碟滿了、檔案唯讀，或正被別的程式使用）。請另存一份。',[['as','另存新檔','primary']]);
    if(!how)return '';
  }
  const got={},name=await saveFile(examJsonName(state,file),data,got);
  if(name&&!state)docSaved(name,doc,got,at);
  return name||'';
}
/** 從這台電腦開啟舊檔。能記住檔案的瀏覽器用它的選檔視窗，之後才能直接寫回。 */
async function openLocal(){
  if(typeof window.showOpenFilePicker!=='function'){$('#fileImport').click();return;}
  try{
    const [fh]=await window.showOpenFilePicker({types:[{description:'考卷檔',accept:{'application/json':['.json'],'application/zip':['.zip'],'application/x-tex':['.tex']}}]});
    importProject(await fh.getFile(),null,fh);
  }catch(e){if(!e||e.name!=='AbortError'){console.error(e);$('#fileImport').click();}}
}

// ---- ⌘S／Ctrl+S ----
// Windows 的輸入法會把 e.key 寫成 Process，改看鍵盤位置
const isSaveKey=e=>(PRINT_MAC?e.metaKey&&!e.ctrlKey:e.ctrlKey&&!e.metaKey)&&!e.altKey&&!e.shiftKey&&(histKey(e)==='s'||e.key==='Process'&&e.code==='KeyS');
// 有些欄位離開時才把值放進考卷，所以記住進來時的值，存檔前先放進去
let fieldWas=null;
document.addEventListener('focusin',e=>{const t=e.target;fieldWas=/^(INPUT|TEXTAREA)$/.test(t.tagName)?{t,v:t.value}:null;},true);
function fieldFlush(){
  const a=document.activeElement;
  if(!fieldWas||fieldWas.t!==a||a.value===fieldWas.v||/^(checkbox|radio|file)$/.test(a.type))return;
  fieldWas.v=a.value;a.dispatchEvent(new Event('change',{bubbles:true}));
}
/** 數學式編輯器開著，而且有式子還沒插入。「視覺」和「LaTeX」兩種輸入框，只看得到其中一個。 */
const mathPending=()=>MathEditor.isOpen()&&['mmVis','mmDraft'].some(id=>{const e=document.getElementById(id);return e&&e.offsetWidth&&String(e.value||'').trim();});
/** 按快速鍵存檔：存回這份考卷原來的地方（電腦或雲端硬碟），還沒有就跳存檔視窗。 */
async function saveByKey(){
  fieldFlush();HIST.commit();
  if(GD_ON&&!DEMO&&DOC.gd&&S.gd){gdSaveBack();return;}
  const name=await examSaveFile(projectFile(1));
  if(name)histNote('已存檔：'+name,2500);
}
function onSaveKey(e){
  if(!isSaveKey(e))return;
  e.preventDefault();e.stopPropagation();   // 不讓瀏覽器儲存網頁
  if(e.repeat||examSaving)return;
  if(e.isComposing||e.keyCode===229){histNote('字還沒打完。請先選好字，再按 '+SAVE_KEY+' 存檔',4000);return;}
  if(document.getElementById('mfDlg')){histNote('請先把圖放進考卷，或關閉畫圖視窗，再按 '+SAVE_KEY+' 存檔',4000);return;}
  if(prState||dlgBlocked()){histNote('請先關閉目前的視窗，再按 '+SAVE_KEY+' 存檔',4000);return;}
  if(mathPending()){histNote('還沒存檔。請先按「插入並關閉」放進考卷，或清除這個式子，再按 '+SAVE_KEY,6000);return;}
  saveByKey();
}
document.addEventListener('keydown',onSaveKey,true);
document.getElementById('btnPrint').title+='（只存考卷檔可以直接按 '+SAVE_KEY+'）';
