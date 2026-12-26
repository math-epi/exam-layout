/* ============================================================
 * 核心｜附圖大小
 * ------------------------------------------------------------
 * 圖還照題目排法放（沒有拖過位置）時，預覽、PDF、Word 共用的圖寬規則。
 *   q.figW    圖寬（占版面 %）。向量圖比它小時，照原本的大小印。
 *   q.figFit  老師縮放過圖才有：{w: 縮放前的 figW, r: {圖 id: 占 figW 的比例}}。
 *             有它時，每張圖一定印成 figW × 比例，不管原本多大。r 沒寫的圖是 1。
 * 沒有 figFit 的考卷（包括所有舊考卷），輸出和以前完全相同。
 * ============================================================ */

const FIG_FIT_MIN=5,FIG_W_MAX=60;

/** 這一題的圖寬（占版面 %）。 */
function figWOf(q){return Math.max(q.figFit?FIG_FIT_MIN:10,Math.min(FIG_W_MAX,num(q.figW)||26));}

/** 這張圖要印成圖寬的幾倍；0 表示沒有縮放過，照原本的大小。表格的字不縮放。 */
function figFitR(q,f){
  if(!q.figFit||f.kind==='table')return 0;
  return (q.figFit.r&&q.figFit.r[String(f.id)])||1;
}

/** 把每張圖的寬度（占版面 %，{圖 id: 寬}）存進題目。 */
function figFitSave(q,widths){
  const max=Math.max(...Object.values(widths)),r={};
  Object.keys(widths).forEach(id=>{const v=Math.round(widths[id]/max*1000)/1000;if(v!==1)r[id]=v;});
  q.figFit={w:q.figFit?q.figFit.w:q.figW,...(Object.keys(r).length?{r}:{})};
  q.figW=Math.round(max*10)/10;
}

/** 回到縮放前的大小。 */
function figFitClear(q){if(!q.figFit)return;q.figW=q.figFit.w;delete q.figFit;}

/** 預覽：讓圖填到指定的寬度。each＝這張圖那一格占版面的比例；fitw 給 Word 用。 */
function figFitEl(el,r,each){
  const im=r&&el.querySelector('img');if(!im)return;
  im.style.width=Math.round(r*10000)/100+'%';im.style.maxWidth='100%';
  im.dataset.fit=String(r);im.dataset.fitw=String(Math.round(r*each*10000)/10000);
}

/** PDF：讓圖填到這一格的寬度乘上比例。 */
function figFitTex(f,r){
  const inner=figInnerTex(f,figIsVec(f)&&figTextFixed()?'fill':'');
  const body=f.kind==='image'||figTextFixed()?inner:'\\resizebox{\\linewidth}{!}{'+inner+'}';
  return r===1?body:'\\begin{minipage}[b]{'+r+'\\linewidth}\\centering '+body+'\\end{minipage}';
}
