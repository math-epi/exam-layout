#!/usr/bin/env node
// © math.epi
// 把「掛載題庫」的共用程式（staging-src/bank/ 的 lock、cloud、net、plan、seen、source、preset、bank 和 bank.css）打包成一個檔 shared/bank-picker.js，給講義排版工作台用。
// 用法：node tools/build-bank.js          產生 shared/bank-picker.js
//       node tools/build-bank.js --check  只檢查 shared/bank-picker.js 是否等於建置結果
// 講義頁的用法：const bank=BankPicker(HOST);bank.open()。HOST 除了 bank.js 檔頭寫的 BANK_HOST 各項，還要有
//   h、GD_ON、GD_API、GD_API_KEY、gdLoad、gdToken、gdFetch、gdErrText、gdPick（和考卷工作台同名同用法），以及 dark()：現在是不是深色
'use strict';
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),src=path.join(root,'staging-src'),out=path.join(root,'shared','bank-picker.js');
const read=f=>fs.readFileSync(path.join(src,f),'utf8').trimEnd()+'\n';
const main=read('index.src.html'),ver=/^const APP_VER='([\d.]+)';/m.exec(main)[1];
/** 從考卷工作台主程式拿一段共用的小函式；找不到或不只一個就停下來，不要做出缺東西的檔案。 */
function pick(re){const m=main.match(new RegExp(re.source,'gm'))||[];if(m.length!==1)throw new Error('主程式裡找不到唯一的 '+re.source.slice(0,40));return m[0]+'\n';}
const tools=[/^function modalBox\([\s\S]*?^\}$/,/^function toast\([\s\S]*?^\}$/,/^function repairCtrlChars\([\s\S]*?^\}$/,/^function anchorDl\(.*$/,/^const TYPE_COLOR=\{.*$/,/^const tcStyle=.*$/].map(pick).join('');
const css0=read('bank/bank.css').replace(/html\.dark/g,'html.bkdark')+pick(/^\.toast\{.*$/)+pick(/^\.addrow\{.*$/);
const js=tools+['lock','cloud','net','plan','seen','source','preset','bank'].map(f=>read('bank/'+f+'.js')).join('');
// 考卷工作台的顏色變數以淺色的色碼命名（--b- 底色、--t- 文字、--l- 線條），這裡照名稱補上；深色時改用講義自己的底色和文字色
const vars=[...new Set((css0+js).match(/--[btl]-[0-9a-f]{6}\b/g))].sort(),box='#bankDlg,#lockDlg,#cloudDlg,#seenDlg';
const dark={b:'var(--soft)',t:'var(--ink)',l:'var(--line)'};
const css=`${box}{${vars.map(v=>v+':#'+v.slice(4)).join(';')}}\n${box.split(',').map(x=>'html.bkdark '+x).join(',')}{${vars.map(v=>v+':'+(v==='--b-ffffff'?'var(--panel)':dark[v[2]])).join(';')}}\n`+css0;
const built=`/*! 掛載題庫（考卷、講義共用） v${ver}　© math.epi
   這是建置產物，不要直接改。原始檔在 math-epi/exam-layout 的 staging-src/bank/，改完執行 node tools/build-bank.js。 */
window.BankPicker=function(BANK_HOST){
const {h,GD_ON,GD_API,GD_API_KEY,gdLoad,gdToken,gdFetch,gdErrText,gdPick}=BANK_HOST,DEMO='';
document.head.append(h('style',{id:'bankCss'},${JSON.stringify(css)}));
${js}
return {version:'${ver}',open(){document.documentElement.classList.toggle('bkdark',!!BANK_HOST.dark());return openBankDlg();}};
};
`;
if(process.argv.includes('--check')){
  if(fs.existsSync(out)&&fs.readFileSync(out,'utf8')===built){console.log('OK：shared/bank-picker.js 與原始檔建置結果相同');process.exit(0);}
  console.error('不一致：請執行 node tools/build-bank.js');process.exit(1);
}
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,built);console.log('已建置 shared/bank-picker.js（v'+ver+'，'+built.length+' 字元）');
