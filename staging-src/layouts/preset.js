/* ============================================================
 * 版型的「進入設定」（preset）：進入某個版型時要一起改的文件設定，寫成一份資料；套用與還原由下面兩個通用函式處理。
 * ------------------------------------------------------------
 * preset 的欄位：
 *   prevKey   把進入前的值存在 S.cfg 的哪個欄位（離開版型時用來還原；舊存檔用 'ex2Prev'，名稱不可改）
 *   set       要設定的欄位 { 欄位: 值 }
 *   always    離開時「不管進入前有沒有值」都還原的欄位 { 欄位: [一起還原的布林欄位] }
 *   hf        頁首頁尾的內容（函式，因為內容會跟著年級、科目變）
 *   hfKeys    離開時用哪幾個頁首頁尾欄位判斷「老師沒改過」，沒改過才還原
 *   sheetOn   答案卷要不要打開
 * ============================================================ */

/** 進入版型：先記下目前的值，再套上 preset。 */
function presetApply(P){
  const C=S.cfg,prev={};
  Object.entries(P.set).forEach(([k,v])=>{prev[k]=typeof v==='boolean'?!!C[k]:C[k];});
  if(P.sheetOn!==undefined)prev.sheet=getSheet().on;
  if(P.hf)prev.hf=C.hf||null;
  C[P.prevKey]=clone(prev);
  Object.assign(C,P.set);
  if(P.hf)C.hf=P.hf();
  if(P.sheetOn!==undefined)getSheet().on=P.sheetOn;
}

/** 離開版型：只還原「還是 preset 的值」的欄位，老師自己改過的不動。 */
function presetRestore(P){
  const C=S.cfg,prev=isObj(C[P.prevKey])?C[P.prevKey]:defaultCfg();
  if(P.hf){
    const now=getHF(C),mine=P.hf();
    if(P.hfKeys.every(k=>now[k]===mine[k])){if(prev.hf)C.hf=clone(prev.hf);else delete C.hf;}
  }
  const followers=new Set(Object.values(P.always||{}).flat());
  Object.entries(P.set).forEach(([k,v])=>{
    if(followers.has(k)||C[k]!==v)return;
    if(P.always&&P.always[k]){C[k]=prev[k];P.always[k].forEach(f=>{C[f]=!!prev[f];});}
    else if(prev[k]!==undefined)C[k]=prev[k];
  });
  if(P.sheetOn!==undefined)getSheet().on=prev.sheet===true;
  delete C[P.prevKey];
}
