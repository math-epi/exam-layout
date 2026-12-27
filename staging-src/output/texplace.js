/* ============================================================
 * 輸出｜main.tex 的行號對照（給「在瀏覽器內編譯」的頁面用）
 * ------------------------------------------------------------
 * 編譯出錯時，記錄檔只寫「第幾行」。genTexPlaces() 把 main.tex 分成一段一段
 * （版頭、每個大題的標題、每一題、卷尾提醒…），記下每一段從第幾行開始、
 * 老師看得懂的位置說法，以及按「前往」時要跳到工作台的哪裡。
 * 每一段的記號由 output/tex.js 的 texMark() 記下。
 * ============================================================ */

/** 題號的說法，和考卷上印的一致：「第 3 題」「B 題」；自訂題號不是單純的數字或字母時加引號。 */
function placeNo(label){
  const no=stripFmt(String(label||'')).replace(/\.$/,'').trim();
  return /^\d+$/.test(no)?`第 ${no} 題`:/^[A-Za-z]+$/.test(no)?`${no} 題`:`題號「${no}」這一題`;
}

/** 大題的說法，例如「第三大題「選填題」」；學測版型照印出來的標題，沒有標題的混合題寫大題名稱。 */
function placeSection(s,comp,gsec){
  const name=noBox(s.name).trim()||typeLabel(s.type);
  if(!gsec)return `第${comp.secs[s.id].no}大題「${name}」`;
  return `大題「${noBox(gsec[s.id].title).replace(/（占[^）]*）$/,'')||name}」`;
}

/** 題幹敘述沒有題號，用它後面第一小題的題號說明是哪一段。 */
function placeGroup(s,q,comp){
  const next=s.qs.slice(s.qs.indexOf(q)+1).find(x=>x.inc!==false&&x.kind!=='group');
  return next?`${placeNo(comp.info[next.id].label)}前面的題幹敘述`:'的題幹敘述';
}

/** 去掉指令，數學式整段換成「□」 */
function headNoMath(stem){
  let t=stem.replace(/\\blank/g,'＿＿').replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g,'□').replace(/\\(?:textbf|uline|dline|wline|dotuline|emph|text|ExamFrame)\s*\{([^{}]*)\}/g,'$1').replace(/\\[A-Za-z]+\*?/g,'').replace(/[{}]/g,'').replace(/□(?:\s*□)+/g,'□').replace(/\s+/g,' ').trim();
  return t.slice(0,46);
}

/** 題目開頭幾個字：數學式和指令換成「…」，不顯示 LaTeX 原始碼。看不出是哪一題（字太少）就不附。 */
function placeHead(q){
  if(!cval(q.stem))return '';
  const t=headNoMath(q.stem.split(FIG_MARK).join('')).replace(/[□…]+/g,'…').replace(/\s*…\s*/g,'…'),c=[...t].slice(0,20).join('');
  return (c.match(/[\p{L}\p{N}]/gu)||[]).length<2?'':c+([...t].length>20&&!c.endsWith('…')?'…':'');
}

/** 一個記號 → {t:位置, x:題目開頭, go:前往的目標（格式同檢查提醒）} */
function placeOf(m,comp,gsec){
  const {kind,s,q}=m;
  if(kind==='q'){
    const no=q.kind==='group'?placeGroup(s,q,comp):placeNo(comp.info[q.id].label);
    return {t:placeSection(s,comp,gsec)+no,x:placeHead(q),q:1,go:{q:q.id,f:'stem'}};
  }
  if(kind==='sec')return {t:placeSection(s,comp,gsec)+'的標題或說明',go:{cfg:'cfg_secdesc_'+s.id,pane:'opt'}};
  const head=S.cfg.titleMode==='free'?{cfg:'cfg_titleText',pane:'head'}:{cfg:'',pane:'head',sel:'.hdedit'};
  if(kind==='head')return {t:'版頭、頁首或頁尾',go:head};
  if(kind==='top')return {t:'試卷提醒',go:{cfg:'',pane:'head',sel:'#noteTop'}};
  if(kind==='end')return {t:'卷尾提醒',go:{cfg:'',pane:'head',sel:'#noteEnd'}};
  if(kind==='close')return {t:'頁首、頁尾或考卷的最後面',go:head};   // 最後一頁的頁首、頁尾到這時才排
  return {t:kind==='ref'?'卷末的參考公式':'答案卷'};
}

/** 目前版本的 main.tex 和行號對照：{tex, places:[{at:起始行（從 1 起算）, t, x, go}…]}。 */
function genTexPlaces(){
  const X=texBuild(),comp=compute(),gsec=X.gs?gsSections(comp):null;
  const top=X.L.findIndex(x=>x.startsWith('\\ExamTopNote{'));
  const marks=[{at:0,kind:'head'},...(top<0?[]:[{at:top,kind:'top'}]),...X.marks];
  let line=1,i=0;
  const places=marks.map(m=>{
    for(;i<m.at;i++)line+=X.L[i].split('\n').length;
    return {at:line,...placeOf(m,comp,gsec)};
  });
  return {tex:X.L.join('\n'),places};
}
