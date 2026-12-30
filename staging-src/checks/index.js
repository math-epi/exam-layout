/* ============================================================
 * 檢查模組｜入口與流程
 * ------------------------------------------------------------
 * 目的：告訴老師「這份考卷哪裡可能出問題」，提醒貼在有問題的地方旁邊。
 *
 * 流程（每次內容改變，compute() 算完題號與配分就呼叫 runChecks 一次）：
 *   1. 逐題：QUESTION_CHECKS     （checks/question.js ）看這一題的內容
 *   2. 逐大題：SECTION_CHECKS    （checks/section.js  ）看這個大題的設定
 *      （每個大題先檢查它的題目，再檢查它自己，所以提醒的順序跟著考卷由上到下）
 *   3. 全卷：DOCUMENT_CHECKS     （checks/figure.js、checks/document.js）看附圖與整份考卷
 *
 * 新增檢查的方法：寫一個 chkXxx(rep,c) 函式，放進對應來源的檔案，
 *   再把名字加進下面對應的清單。檢查只能讀取，不可以修改題目或編號。
 *
 * 輸入 ctx（由 compute() 提供）：
 *   env       作答方式旗標 {gs,gnew,quiz,ex2,nc,sheet,mix,cont,perSec,math,fillCard}
 *   info      每題的編號資料（以題目 id 為鍵）
 *   at        每題的位置說法（編號當下記下，例如「第 3 題」）
 *   secs      各大題合計 {sum,count,no}
 *   secOwn    各大題是否「每大題重新編號」
 *   total, qn 全卷配分合計、答案卡用掉的格數
 * 輸出：{warns:[文字…], gos:[定位…]}（兩個陣列一一對應）
 * ============================================================ */

// 單題檢查，依序執行。
const QUESTION_CHECKS=[chkTikzInSolution,chkTallSolution,chkWideMath,chkChoiceAnswer,chkFillAnswer,chkMathCjk];
// 大題檢查，依序執行。
const SECTION_CHECKS=[chkSectionPoints,chkSectionEmpty];
// 全卷檢查，依序執行（順序就是提醒出現的順序）。
const DOCUMENT_CHECKS=[
  chkFigureMissing,chkImageFileNote,         // 附圖
  chkCardSlots,chkNoQuestion,chkTotalScore,  // 卡格與配分
  chkSchoolName,chkTitleEmpty,chkNoCardNotes,// 版頭與提醒
  chkFigureMarkWithoutFigure,chkFigurePlan,  // 題幹的【插圖】標記
  chkCardText
];

// 收集提醒的容器：add(文字, 定位) 會同時記下文字與定位。
function makeReport(){
  const rep={warns:[],gos:[],add(text,go){rep.warns.push(text);rep.gos.push(go||null);}};
  return rep;
}

function runChecks(ctx){
  const rep=makeReport(),env=ctx.env;
  S.sections.forEach(s=>{
    s.qs.forEach(q=>{
      if(q.inc===false)return;
      const c={s,q,qi:ctx.info[q.id],at:ctx.at[q.id],own:ctx.secOwn[s.id],env};
      QUESTION_CHECKS.forEach(check=>check(rep,c));
    });
    SECTION_CHECKS.forEach(check=>check(rep,{s,env}));
  });
  const doc={env,total:ctx.total,secs:ctx.secs,qn:ctx.qn};
  DOCUMENT_CHECKS.forEach(check=>check(rep,doc));
  return {warns:rep.warns,gos:rep.gos};
}
