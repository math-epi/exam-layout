/* ============================================================
 * 核心｜計算證明題的方框排在題組的圖左邊
 * ------------------------------------------------------------
 *   題幹敘述的 calcSide＝true 才有，而且圖要放在「右邊，小題排左邊」。
 *   有效時，這一組的計算證明題每題一列：圖還沒結束就排在圖左邊，圖結束後恢復整行寬。
 *   沒有 calcSide 的考卷（包括所有舊考卷），輸出和以前完全相同。
 * ============================================================ */

/** 這一題所屬的題幹敘述；沒有就回傳 null。 */
function groupHeadOf(s,q){
  for(let i=s.qs.indexOf(q)-1;i>=0;i--)if(s.qs[i].kind==='group')return s.qs[i];
  return null;
}
/** 題幹敘述 g 底下有沒有計算證明題。 */
function groupHasCalc(s,g){return s.qs.some(q=>q.kind==='calc'&&groupHeadOf(s,q)===g);}
/** 這一題計算證明題的方框要不要排在圖左邊。 */
function calcBeside(s,q){
  const g=groupHeadOf(s,q);
  return !!g&&g.calcSide===true&&g.inc!==false&&figsOf(g).length>0&&figPosNow(g)==='wrap';
}
/** 題幹敘述卡片上的勾選；圖放在右邊、底下有計算證明題才出現，否則回傳 null。 */
function calcSideRow(g){
  const s=S.sections.find(x=>x.qs.includes(g));
  if(!s||figPosNow(g)!=='wrap'||!groupHasCalc(s,g))return null;
  const cb=h('input',{type:'checkbox'});cb.checked=g.calcSide===true;
  cb.addEventListener('change',()=>{HIST.commit();if(cb.checked)g.calcSide=true;else delete g.calcSide;changed();});
  return h('label',{class:'chk',title:'勾選後，計算證明題每題一列；圖旁邊放不下的，從圖下面開始用整行寬'},cb,'計算證明題的方框也排在圖左邊');
}
