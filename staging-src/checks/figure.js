/* ============================================================
 * 檢查｜附圖檢查（來源：題目的附圖與題幹裡的【插圖】標記）
 * ------------------------------------------------------------
 * 簽名 (rep, c)：c.env 是全卷旗標，c.total / c.qn 等在這裡用不到。
 * 只看有排進考卷（inc!==false）的題目。
 * ============================================================ */

// 走訪每一道有排進考卷的題目：fn(題目, 所在大題)。
function eachIncludedQuestion(fn){
  S.sections.forEach(s=>s.qs.forEach(q=>{if(q.inc!==false)fn(q,s);}));
}

// 題目指定的附圖已經不在圖庫。
function chkFigureMissing(rep){
  eachIncludedQuestion(q=>eachFigRef(q,id=>{
    if(!findFig(id))rep.add('有題目指定的附圖（圖 '+id+'）已不在圖庫。',{q:q.id,f:'fig'});
  }));
  eachNoteFig((id,k)=>{if(!findFig(id))rep.add((k==='top'?'試卷提醒':'卷尾提醒')+'裡的圖（圖 '+id+'）已不在圖庫，不會印出來。',{cfg:'',pane:'head',sel:'#noteTop'});});
}

// 用到圖片檔：提醒下載 zip 會包含，只複製 main.tex 要自己上傳圖片。
function chkImageFileNote(rep){
  const files=new Set();
  eachPrintedFig(id=>{const f=findFig(id);if(f&&f.kind==='image')files.add(f.file);});
  if(!files.size)return;
  rep.add('圖片檔 '+[...files].join('、')+'：用「列印 / 存檔」下載 Overleaf zip 會自動包含；若只複製 main.tex，要把圖片上傳到 Overleaf 專案（與 main.tex 同一層），檔名要完全一致。');
}

// 題幹寫了【插圖】，但這題沒有附圖。
function chkFigureMarkWithoutFigure(rep){
  eachIncludedQuestion((q,s)=>{
    if(hasFigMark(q)&&!figsOf(q).length)rep.add(`有題目的題幹寫了【插圖】，但還沒有附圖（大題「${noBox(s.name)}」）。`,{q:q.id,f:'fig'});
  });
}

// 【插圖】標記和附圖對不起來：指定的圖號不存在、【插圖右】後面沒文字、圖號重複、兩個以上沒指定圖號。
function chkFigurePlan(rep){
  eachIncludedQuestion((q,s)=>{
    if(!hasFigMark(q)||!figsOf(q).length)return;
    const p=figPlan(q),at={q:q.id,f:'fig'},where=`大題「${noBox(s.name)}」`;
    if(p.missing.length)rep.add(`題幹的插圖位置指定了第 ${[...new Set(p.missing)].join('、')} 張圖，但這題只附了 ${p.n} 張（${where}）。`,at);
    if(hasEmptySideText(q,p))rep.add(`【插圖右】後面沒有文字，圖左邊會是空白；請把標記放在要排在圖左邊的文字前面（${where}）。`,at);
    if(p.dup.length)rep.add(`題幹的插圖位置重複指定了第 ${[...new Set(p.dup)].join('、')} 張圖，只會放在第一個位置（${where}）。`,at);
    if(p.marks.filter(m=>!m.length).length>1)rep.add(`題幹有兩個以上沒指定圖號的【插圖】，只有第一個有作用（${where}）。`,at);
  });
}
// 有「圖在右」的標記，但標記後面（扣掉換行與空白）沒有任何文字。
function hasEmptySideText(q,p){
  const tail=figClean(q.stem).split(FIG_MARK_RE);
  return p.sides.some((side,i)=>side&&p.groups[i].length&&!tail[2*i+2].replace(/\\\\|\\par(?![a-zA-Z])|\\newline(?![a-zA-Z])|\s/g,''));
}
