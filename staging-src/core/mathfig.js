/* ============================================================
 * 核心｜數學繪圖工具畫的圖
 * ------------------------------------------------------------
 * 工具：https://github.com/math-epi/math-figure （畫圖的視窗在 ui/mathfig.js）。
 * 這種圖和別的向量圖一樣放在圖庫（S.figs），多一個欄位：
 *   f.body     學生版的 TikZ（舊版工作台打開也只會印出學生版，不會漏答案）
 *   f.mf.data  畫圖的條件，「再改這張圖」時交回給工具
 *   f.mf.full  教師版的 TikZ；和學生版相同時沒有這一欄
 * 沒有 f.mf 的圖（所有舊圖），輸出和以前完全相同。
 * ============================================================ */

/** 這次印的是有答案的版本（簡答版、詳解版）。 */
const mfTeacher=()=>!!S.cfg.showAnswers;

/** 依版本取圖：教師版的內容不同時回傳換好內容的副本，否則就是原本的圖。 */
function mfPick(f,teacher){
  return f&&f.mf&&f.mf.full&&teacher?Object.assign({},f,{body:f.mf.full,svg:''}):f;
}

/** 只留下看得懂的欄位；不是工具的資料回傳 null。讀圖庫檔和收工具的訊息都用它。 */
function mfClean(m){
  const d=m&&m.data;
  if(!d||typeof d!=='object'||typeof d.kind!=='string'||!d.S||typeof d.S!=='object')return null;
  return Object.assign({data:JSON.parse(JSON.stringify(d))},typeof m.full==='string'&&m.full.trim()?{full:m.full}:{});
}

/* 工具的 TikZ 開頭固定是座標單位和標籤字級，收進圖庫後變成最外層的 scope */
const MF_HEAD=/^\s*\\begin\{scope\}\[((?:[xyz]=(?:-?[\d.]+cm|\{\([^()]*\)\}),\s*)+)every node\/\.style=\{inner sep=0pt,\s*font=\\fontsize\{([\d.]+)\}\{[\d.]+\}\\selectfont\}\]\n([\s\S]*)\n\\end\{scope\}\s*$/;

/** 工具畫的圖 → {v: x、y、z 一單位的向量（公分）, fs: 標籤字級（pt）, body: 裡面的指令}；其他的圖回傳 null。 */
function mfHead(body){
  const m=MF_HEAD.exec(String(body||''));if(!m)return null;
  const v=[[1,0],[0,1],[0,0]];
  for(const x of m[1].matchAll(/([xyz])=(?:(-?[\d.]+)cm|\{\((-?[\d.]+)cm,\s*(-?[\d.]+)cm\)\})/g)){
    const i='xyz'.indexOf(x[1]);
    v[i]=x[2]!==undefined?(i?[0,+x[2]]:[+x[2],0]):[+x[3],+x[4]];
  }
  return {v,fs:+m[2],body:m[3]};
}

/** 「字固定大小」時拿掉工具設的字級，讓全卷圖上的字一樣大。 */
function mfNoFont(body){
  return MF_HEAD.test(body)?body.replace(/(inner sep=0pt),\s*font=\\fontsize\{[\d.]+\}\{[\d.]+\}\\selectfont/,'$1'):body;
}

/** 工具的圖不跟著考卷的行距倍率：標籤裡兩行的式子（分段函數、參數式）才不會被撐高、壓到旁邊的線。印 PDF 時加在 tikzpicture 的選項裡。 */
function mfTight(body){return MF_HEAD.test(body)?',execute at begin picture={\\linespread{1}\\selectfont}':'';}

/** 兩行以上的標籤：每一列的高度改成和 PDF 相同（分段函數是 1.2 倍行高，array 是 1 倍）。預覽畫工具的圖時用。 */
function mfRows(tex){
  const rows=(k,b,gap)=>{const r=k*14/12,bar=`\\Rule{0em}{${(r*.7).toFixed(3)}em}{${(r*.3).toFixed(3)}em}`;return b.split('\\\\').map(x=>bar+x).join('\\\\'+gap);};
  return tex.replace(/(\\begin\{cases\})([\s\S]*?)(\\end\{cases\})/g,(m,a,b,c)=>a+rows(1.2,b,'[-0.2em]')+c)
    .replace(/(\\begin\{array\}\{[^{}]*\})([\s\S]*?)(\\end\{array\})/g,(m,a,b,c)=>a+rows(1,b,'[-0.4em]')+c);
}

/** 線段 a—b 落在區域裡的部分（loops 是一圈或多圈頂點，奇偶規則）。預覽畫斜線塗色用。 */
function mfInside(a,b,loops){
  const dx=b[0]-a[0],dy=b[1]-a[1],t=[];
  loops.forEach(L=>L.forEach((p,i)=>{
    const q=L[(i+1)%L.length],s1=dx*(p[1]-a[1])-dy*(p[0]-a[0]),s2=dx*(q[1]-a[1])-dy*(q[0]-a[0]);
    if((s1>0)===(s2>0))return;
    const k=s1/(s1-s2),x=p[0]+(q[0]-p[0])*k,y=p[1]+(q[1]-p[1])*k;
    t.push(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
  }));
  t.sort((m,n)=>m-n);
  const out=[],at=k=>[a[0]+dx*k,a[1]+dy*k];
  for(let i=0;i+1<t.length;i+=2){const m=Math.max(0,t[i]),n=Math.min(1,t[i+1]);if(n-m>1e-6)out.push([at(m),at(n)]);}
  return out;
}
