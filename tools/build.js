// 建置：把 staging-src/index.src.html 裡的 /*@include 路徑*/ 換成 staging-src 底下對應檔案的內容，輸出 staging/index.html。
// 用法：node tools/build.js          產生 staging/index.html
//       node tools/build.js --check  只檢查 staging/index.html 是否等於建置結果（不一致就回報並結束碼 1）
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),src=path.join(root,'staging-src'),out=path.join(root,'staging','index.html');
const built=fs.readFileSync(path.join(src,'index.src.html'),'utf8').replace(/^\/\*@include ([\w./-]+)\*\/$/gm,(m,f)=>{
  const p=path.join(src,f);if(!p.startsWith(src))throw new Error('路徑不合法：'+f);
  return fs.readFileSync(p,'utf8');
});
if(process.argv.includes('--check')){
  const cur=fs.readFileSync(out,'utf8');
  if(cur===built){console.log('OK：staging/index.html 與原始檔建置結果相同');process.exit(0);}
  console.error('不一致：staging/index.html 不等於 staging-src 的建置結果。請改 staging-src 後執行 node tools/build.js');process.exit(1);
}
fs.writeFileSync(out,built);console.log('已建置 staging/index.html（'+built.length+' 字元）');
