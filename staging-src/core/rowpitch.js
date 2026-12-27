/* ============================================================
 * 多行算式的行距｜預覽和 Word 照 PDF 的算法
 * ------------------------------------------------------------
 * PDF（LaTeX）裡聯立方程式、等號對齊、矩陣的行距會跟著內文的行距倍率放大；MathJax 和 Word 不會，兩行會擠在一起。
 * 這裡照 LaTeX 的算法算出每種表格的行距，給預覽（rowPitchFilter）和 Word（output/word/math.js 的 wxRowGapLines）用。
 * 只改畫面和 Word，不碰題目內容，也不影響 LaTeX 和 PDF。
 * 要改回 MathJax 原本的行距：讓 rowPitchLs() 一律回傳 0。
 * ============================================================ */

const ROW_PITCH_TEXT=14.5/12;     // 行距倍率 1 的時候，內文一行的高度（單位：字高），和 LaTeX 的 12pt 字配 14.5pt 行高相同
const ROW_PITCH_MATH=.935;        // 預覽的算式比內文小一點（.paper mjx-container 的 font-size）
/** 用 MathJax 原本的行距（em）分辨表格種類。stretch＝列高倍率（\arraystretch），jot＝列和列之間多出來的空白（pt） */
const ROW_PITCH_KINDS=[
  {base:.2,stretch:1.2,jot:0},    // 帶大括號的聯立（cases）
  {base:.3,stretch:1,jot:3},      // 等號對齊（aligned、gathered、align）
  {base:.4,stretch:1,jot:0}       // 矩陣、array
];
let rowPitchPic=0;                // Word 要把算式畫成圖片時的行距倍率（這時算式不在頁面上，沒有題目可查）

/** 全卷的行距倍率。學測版型沒填時，LaTeX 用 1.35 */
function rowPitchGlobal(C){return num(C.lineSpacing)||(GS_ST(layoutKeyOf(C))?1.35:1.5);}
/** 頁面上某個位置的行距倍率：先看這題自己的設定，再看全卷；不在考卷預覽裡（編輯器、圖上的標籤）回傳 0＝不調整 */
function rowPitchLs(node){
  const el=node&&(node.nodeType===1?node:node.parentElement);if(!el)return rowPitchPic;
  if(!el.closest('.paper'))return 0;
  const own=el.closest('[data-ls]');
  return own&&parseFloat(own.dataset.ls)||rowPitchGlobal(S.cfg);
}
/** 讀表格的 rowspacing：算出種類，以及每一列後面用 \\[4pt] 加的空白（pt）。MathJax 的 1em＝10pt；認不得的表格回傳 null */
function rowPitchRead(spacing,rows){
  const v=String(spacing||'').trim().split(/\s+/).map(s=>parseFloat(s)*(/pt$/.test(s)?1:10)),base=v[v.length-1];
  const kind=v.every(isFinite)&&ROW_PITCH_KINDS.find(k=>Math.abs(k.base*10-base)<.01);
  // 有加空白時每列一個值，最後一個是原本的行距；只有一個值就是都沒加
  return kind?{kind,extra:Array.from({length:Math.max(0,rows-1)},(_,i)=>i<v.length?v[i]-base:0)}:null;
}

/** MathJax 的後處理：每一列放一根看不見的支柱（和 LaTeX 的 \strut 一樣，七成在基線上、三成在下），原本就比較高的列不會再加寬 */
function rowPitchFilter({math,data}){
  const ls=rowPitchLs(math.start&&math.start.node);if(!ls)return;
  const pt=1/(bodyPt(S.cfg)*ROW_PITCH_MATH),em=x=>x.toFixed(3)+'em';
  for(const t of data.getList('mtable')){
    if(t.attributes.get('data-mjx-smallmatrix'))continue;
    const rows=t.childNodes,r=rowPitchRead(t.attributes.get('rowspacing'),rows.length);if(!r)continue;
    const line=ROW_PITCH_TEXT*ls*r.kind.stretch/ROW_PITCH_MATH;
    for(const row of rows){
      const cell=row.childNodes.find(c=>c.isKind('mtd'));
      if(cell)cell.appendChild(data.nodeFactory.create('node','mspace',[],{width:'0',height:em(line*.7),depth:em(line*.3)}));
    }
    t.attributes.set('rowspacing',[...r.extra,0].map(x=>em((r.kind.jot+x)*pt)).join(' '));
  }
}
