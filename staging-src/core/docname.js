/* ============================================================
 * 核心｜目前考卷的檔名：顯示在標題右邊的存檔標籤
 * ------------------------------------------------------------
 * DOC 代表「現在這份考卷」：name＝最後一次開啟或存檔的檔名（空的＝還沒存過）；dirty＝那之後改過。
 * 換成另一份考卷時一律換新的 DOC（docNew），同一份存檔時改同一個物件；上一步／下一步的每一步都記著自己的 DOC，
 * 所以退回前一份考卷時檔名也跟著換回來，在同一份裡退回修改則不影響檔名。
 * 再存時要寫回哪裡：fh＝電腦裡的那個檔案（瀏覽器給的檔案代號，只有 Chrome、Edge 有），mt＝它上次的修改時間，用來發現別處改過；
 *   gd＝存在 Google 雲端硬碟（檔案編號在 S.gd）。fh 放不進 localStorage，所以放在暫存格，用 fid 對照是不是同一個檔案。
 * 只放在這個瀏覽器的暫存（autosave.js 的 LS_DOC、暫存格和留底的 file 欄位），不放進 S，所以不會寫進考卷檔或印出來。
 * ============================================================ */
let DOC={name:'',dirty:false};
const DOC_TAIL=9;   // 檔名太長時從中間省略，最後幾個字留著（預設檔名開頭都是校名，後面才分得出是哪一份）

/** 換成另一份考卷。要在重畫、存檔以前呼叫。 */
function docNew(name,dirty){DOC={name:name||'',dirty:!!dirty};}
/** 換成留底或暫存格裡的考卷：檔名照當時記的，但拿回來的內容當成還沒存檔。 */
function docBack(file){docNew(file&&file.name,true);}
/** 已存成考卷檔。doc＝開始存檔時的那份，存檔期間換了考卷就不會記錯。src＝存到哪裡（{fh,mt}、{gd:true}，{} 是只知道檔名）。at＝開始存檔時的 lastChange，之後又改過就還是「改過還沒存檔」。 */
function docSaved(name,doc,src,at){
  const d=doc||DOC;
  if(src){if(!src.fh)d.fid='';else if(src.fh!==d.fh)d.fid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);d.fh=src.fh||null;d.mt=src.mt||0;d.gd=!!src.gd;}
  d.name=name;d.dirty=d===DOC&&at!==undefined&&lastChange!==at;
  if(d!==DOC)return;
  if(d.dirty){autoStampOnly();updateSaveStatus();}else markExported();
}
const docPack=()=>({name:DOC.name,dirty:DOC.dirty,fid:DOC.fid||'',mt:DOC.mt||0,gd:!!DOC.gd});
/** 重新整理後，把暫存格裡的檔案接回來；要確定是同一份考卷的同一個檔案。 */
function docRelink(d,rec){if(!d.fh&&d.fid&&rec&&rec.fh&&rec.file&&rec.file.fid===d.fid)d.fh=rec.fh;}
/** 讀回暫存的檔名；at 和修改時間不合，表示內容是舊版程式寫的，檔名不能用。 */
function docParse(text,chg){
  try{const o=JSON.parse(text||'');return o&&o.at===chg&&typeof o.name==='string'?{name:o.name,dirty:!!o.dirty,fid:String(o.fid||''),mt:+o.mt||0,gd:!!o.gd}:null;}catch(e){return null;}
}
/** 標籤上的檔名：不寫 .json，太長就省略中間。 */
function docLabel(){
  const a=Array.from(DOC.name.replace(/\.json$/i,'')),n=a.length>DOC_TAIL+3?a.length-DOC_TAIL:a.length;
  return h('span',{class:'dn-n'},h('span',{class:'dn-a'},a.slice(0,n).join('')),n<a.length?h('span',{class:'dn-b'},a.slice(n).join('')):null);
}
