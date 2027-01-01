// © math.epi
// 按 ⌘P／Ctrl+P 或用瀏覽器選單列印。
// 按鍵：打開「列印 / 存檔」，游標停在「編譯成 PDF」，讓老師先用品質最好的；再按一次不會送出列印。
// 老師已經選了快速列印（openPrint 的視窗開著）時，按一次就送出列印。
// 瀏覽器選單：攔不住，也來不及重新分頁。列印視窗開著就印排好的那幾頁；否則印預覽的複本，拿掉操作用的標籤。
const PRINT_MAC=/Mac|iPhone|iPad/.test(navigator.platform),PRINT_KEY=PRINT_MAC?'⌘P':'Ctrl+P';

// Mac 的 Control+P 是「游標往上一行」，不能攔
const isPrintKey=e=>(PRINT_MAC?e.metaKey&&!e.ctrlKey:e.ctrlKey&&!e.metaKey)&&!e.altKey&&!e.shiftKey&&histKey(e)==='p';

/** 有沒有開著要先處理的視窗（⌘P 和 ⌘S 共用）。 */
const dlgBlocked=()=>[...document.querySelectorAll('[aria-modal="true"],.ocr-modal,#texDlg,#pdfDlg,#restoreDlg,#repDlg,#bkDlg')].some(e=>e.getClientRects().length);

document.addEventListener('keydown',e=>{
  if(!isPrintKey(e))return;
  e.preventDefault();e.stopPropagation();
  if(e.repeat)return;
  if(prState){prState.print();return;}
  if(document.getElementById('saveDlg'))return;
  if(dlgBlocked()){histNote('請先關閉目前的視窗，再按 '+PRINT_KEY+' 列印',4000);return;}
  openSave();
  document.getElementById(CAN_COMPILE?'saveCompile':'saveClose').focus({preventScroll:true});   // 游標也離開題目欄位，打字才不會改到題目
},true);

const QP_CSS=`.prn-quick .qp-gap{height:10mm}
.prn-quick .qp-t{display:table;table-layout:fixed;width:100%;border-collapse:collapse}
.prn-quick .qp-h{display:table-header-group;break-inside:avoid}.prn-quick .qp-f{display:table-footer-group;break-inside:avoid}.prn-quick .qp-b{display:table-row-group}
.prn-quick .paper{box-shadow:none!important;margin:0!important;padding-top:0!important;padding-bottom:0!important}
.prn-quick .gapz,.prn-quick .as-tune{display:none!important}
.prn-quick .pgn,.prn-quick .gs-head{visibility:hidden}   /* 頁數是估計的，不印 */
.prn-quick .qp-keep{display:flow-root;break-inside:avoid}
.prn-quick .pvq,.prn-quick .pvcalc,.prn-quick .figwrap{break-inside:avoid}
.prn-quick .pv-sec{break-after:avoid}
.prn-quick .pv-pb{break-before:page;height:0;margin:0;padding:0;border:0;overflow:hidden;font-size:0}
.prn-quick .qz-cols>.pv-pb{break-before:auto}
.prn-quick .qp-msg{padding:20mm;font:16px/1.8 'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif}
`;

// 目前看得到的整份預覽；專注出題只有一題、main.tex 分頁沒有預覽，都回傳空的
function quickPrintPaper(){
  if(FX.on||outTab!=='preview')return null;
  return [...document.querySelectorAll('#outMain>div:not(.pv-stage) .paper')].find(p=>p.offsetWidth)||null;
}

// 圖和排在圖旁邊的題目包成一塊，換頁時才不會圖文分開。orig 是畫面上的，copy 是要印的複本
function quickPrintKeep(orig,copy){
  const a=[...orig.children],b=[...copy.children];
  for(let i=0;i<a.length;i++){
    if(!a[i].classList.contains('figwrap'))continue;
    const r=a[i].getBoundingClientRect(),box=h('div',{class:'qp-keep'});let bot=r.bottom,j=i+1;
    for(;j<a.length&&!a[j].classList.contains('pv-pb');j++){
      const t=a[j].getBoundingClientRect();
      if(j>i+1&&(t.top>=bot-1||t.top<r.top-1))break;   // 已經在圖的下面，或換到下一欄
      bot=Math.max(bot,t.bottom);
    }
    b[i].before(box);box.append(...b.slice(i,j));i=j-1;
  }
}

function quickPrintHost(paper,mm){
  const host=h('div',{class:'prn-quick'});
  if(!paper){host.append(h('div',{class:'qp-msg'},'這個畫面沒有整份考卷可以印。請回到工作台，按 '+PRINT_KEY+'，或按上方的「列印 / 存檔」。'));return host;}
  const p=paper.cloneNode(true);
  p.querySelectorAll('.pcur,.sel,.figsel,.hit').forEach(e=>e.classList.remove('pcur','sel','figsel','hit'));
  [paper,...paper.querySelectorAll('.qz-cols')].forEach((o,i)=>quickPrintKeep(o,i?p.querySelectorAll('.qz-cols')[i-1]:p));
  p.style.zoom=String(mm[0]*MM2PX/paper.offsetWidth);
  const row=(c,...kids)=>h('div',{class:c},h('div',{style:'display:table-row'},h('div',{style:'display:table-cell'},...kids)));
  const gap=()=>h('div',{class:'qp-gap'});
  host.append(h('div',{class:'qp-t'},row('qp-h',gap()),row('qp-b',p),row('qp-f',gap())));   // 上下留白放在表格的頭尾，每一頁都會重複
  return host;
}

let quickPrintUndo=null;
window.addEventListener('beforeprint',()=>{
  if(quickPrintUndo||document.body.classList.contains('prn'))return;   // 工作台自己的列印，已經準備好了
  const res=prState&&prState.ready();
  if(res){quickPrintUndo=printStage(res.host,res.mm);return;}
  const mm=paperMM(),paper=quickPrintPaper(),host=quickPrintHost(paper,mm);
  document.body.prepend(host);   // 放最前面：圖裡用編號引用的漸層、剪裁，會先找到複本裡的
  const undo=printStage(host,mm,QP_CSS);
  quickPrintUndo=()=>{
    undo();host.remove();
    if(paper)toast('剛才印的是預覽，只適合看草稿。印正式考卷請按 '+PRINT_KEY+'，選「編譯成 PDF」。',null,{label:'打開「列印 / 存檔」',fn:openSave});
  };
});
window.addEventListener('afterprint',()=>{const u=quickPrintUndo;quickPrintUndo=null;if(u)u();});

