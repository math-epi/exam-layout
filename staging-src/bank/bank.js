// © math.epi
// 這個檔案和 lock.js、cloud.js、net.js、bank.css 由考卷、講義兩個工作台共用（講義用 tools/build-bank.js 打包成一個檔）。
// 和工作台有關的事都交給 BANK_HOST（考卷的在 exam.js）：
//   doc 文件的名稱　html(文字) 排版成 HTML　figure(TikZ, 容器) 畫圖，畫不出來回傳 false　table(二維陣列) 表格元素　typeset(元素) 排數學式
//   used() 已經用過的題目代號（Set）　add(題目陣列) 放進文件，回傳 {note 提示文字, undo 復原}　options() 底部列的額外選項（可以沒有）
// 掛載題庫：開啟老師自己電腦裡的題庫檔（.json，或 lock.js 說明的加密檔 .exambank），或從雲端分享連結載入（cloud.js），依單元、難度、題型挑題，加進目前的考卷。
// 題庫只存在這個瀏覽器（IndexedDB），不會上傳；卸載就刪掉。
// 線上題庫（net.js）的題目先只有目錄（stub:true），畫到那一頁或加進考卷時才向伺服器拿內容。
//
// 題庫檔格式（type:'exam-bank'、v:1）：{type,v,title,items:[…]}，每題的欄位：
//   id 題庫內不重複的代號（必填）　stem 題目（必填，數學式用 $…$，空格用 \blank）
//   course 冊別　chapter 章　section 單元　level 難度（易／中／難）　type 題型（見 BANK_TYPES）
//   options 選項陣列　answer 答案（選擇題用 A、BD；填充題多個空格用全形分號；隔開）　solution 詳解　source 出處
//   figure 附圖　solutionFigure 詳解附圖　optionFigures 各選項的圖（陣列）　table 附表（二維陣列）
//   圖可以是 TikZ 字串，或圖片 {image:'data:image/png;base64,…',w,h}（照片、還沒重繪的圖）；附圖和詳解附圖有好幾張時用陣列
//   variant 0＝原題，其他＝改編　variantName 改編方式的名稱
//   publisher 出版社：同時掛載好幾家時可以篩選
//   unit 對應的共同單元 [冊別,章,單元]：各家章節編排不同時，用它把相同的單元合併成一列；沒有就看冊別、章和節號
//   units 大考題對應的課本單元：幾種選擇，每種是用到的所有單元 [冊別,章,節]，第一個是主要單元；unit 仍是年份
//   examStats 大考中心公布的統計（考古題原題才有），陣列，每筆 {exam 哪份考卷, no 題號, sub 第幾小題（可省略）, kind 答對率／得分率, rate 百分比, full 多選全對率（可省略）, disc 鑑別度百分比}
//   originStats 改編自哪一題大考題的統計，格式相同；卡片會標明是「原題」的數據
//   origin 原題的代號、duplicateOf 重複的那一題的代號：自動抽題用來避免同一份考卷抽到原題和它的改編
const BANK_DB='exam_bank',BANK_PAGE=20;
const BANK_TYPES={'單選題':'single','多選題':'multi','多重選擇題':'multi','是非題':'tf','填充題':'fill','選填題':'fill','混合題':'mixed','非選題':'calc','非選擇題':'calc','計算題':'calc','計算證明題':'calc','證明題':'calc','作圖題':'calc'};
const BANK_LEVELS=['易','中偏易','中','中偏難','難'],BANK_DIFFS=BANK_LEVELS; // 跟題目卡「難易度」選單的選項一致
const bankCache=new Map(); // 題庫 key → 題目陣列（關掉頁面就沒有了，下次再從 IndexedDB 讀）
// mode：範圍依課本單元（unit）或考試年份（year）；sections 是這個 mode 勾選的單元，other 是另一個 mode 的；whole：不限單元。sources：選定的出處（source.js），空的＝不限。off：沒有勾選的題庫（預設全部都用）
const bankFilter={mode:'unit',whole:false,sections:new Set(),other:new Set(),off:new Set(),levels:new Set(),types:new Set(),sources:new Set(),variant:'',text:'',page:0,sol:false,picked:false};
// 自動挑題避開出過的題（seen.js）：on 這一題出過就避開，kin 原題或改編題出過也避開；記在瀏覽器
const bankAvoid={on:true,kin:false};try{const v=localStorage.getItem(SEEN_OPT);if(v)[bankAvoid.on,bankAvoid.kin]=[v[0]==='1',v[1]==='1'];}catch(e){}
let bankSeen=new Map(); // seenMap 的結果，換題庫或改紀錄時重算
/** 自動挑題要不要避開這一題。 */
const bankSkip=x=>{const s=bankAvoid.on&&bankSeen.get(x.key);return !!s&&(s.same.length>0||bankAvoid.kin&&s.kin.length>0);};
const bankPicked=new Map(); // 題目鍵 → 題目
const bankWant=new Map(); // 自動挑題「直接填題數」：planCell（題型＋難度）→ 題數
// 自動挑題（plan.js）的設定：on 用「依比例分配」，types 題型 → 題數，ratio 易中難比重，units 各單元怎麼分（even 平均／size 依題庫多寡／own 自己設），own 單元 → 比重
const bankPlan={on:false,types:new Map(),ratio:PLAN_PRESETS.mid[1].slice(),units:'even',own:new Map(),seeds:new Map(),goal:null};
// 難易度比例記在瀏覽器，下次打開沿用：ratio 上次用的，mine 上次自己填的（按「自己填」時帶回來）
const RATIO_KEY='exam-bank-ratio',ratioOk=r=>Array.isArray(r)&&r.length===3&&r.every(v=>Number.isInteger(v)&&v>=0&&v<=100)&&r[0]+r[1]+r[2]===100; // 合計 100% 才記，免得記到改到一半的數字
try{const o=JSON.parse(localStorage.getItem(RATIO_KEY)||'{}');if(ratioOk(o.ratio))bankPlan.ratio=o.ratio;if(ratioOk(o.mine))bankPlan.mine=o.mine;}catch(e){}
function ratioSave(){if(!ratioOk(bankPlan.ratio))return;try{localStorage.setItem(RATIO_KEY,JSON.stringify({ratio:bankPlan.ratio,mine:bankPlan.mine}));}catch(e){}}
const bankSeed=u=>{if(!bankPlan.seeds.has(u))bankPlan.seeds.set(u,Math.random()/2);return bankPlan.seeds.get(u);};
// 「加密另存」只給製作題庫的人用：網址加上 ?bankmaker 才會出現。老師掛載加密題庫後不能改密碼，也不能另存成沒加密的檔案
const BANK_MAKER=new URLSearchParams(location.search).has('bankmaker');

/** 對題庫資料庫的兩個表（meta 清單、data 內容）做一次交易。 */
function bankDb(mode,fn){
  return new Promise((res,rej)=>{
    const o=indexedDB.open(BANK_DB,1);
    o.onupgradeneeded=()=>{o.result.createObjectStore('meta',{keyPath:'key'});o.result.createObjectStore('data');};
    o.onerror=()=>rej(o.error);
    o.onsuccess=()=>{
      const db=o.result;
      try{
        const tx=db.transaction(['meta','data'],mode),out=fn(tx.objectStore('meta'),tx.objectStore('data'));
        tx.oncomplete=()=>{db.close();res(out&&out.result);};
        tx.onerror=tx.onabort=()=>{db.close();rej(tx.error);};
      }catch(e){db.close();rej(e);}
    };
  });
}

const bankStr=v=>v==null?'':String(v);
const bankStrs=v=>Array.isArray(v)?v.map(bankStr):[];
/** 整理大考統計：答對率或鑑別度不是數字的整筆略過。 */
const bankStats=v=>(Array.isArray(v)?v:[]).filter(s=>s&&Number.isFinite(s.rate)&&Number.isFinite(s.disc))
  .map(s=>({exam:bankStr(s.exam),no:bankStr(s.no),sub:bankStr(s.sub),kind:s.kind==='得分率'?'得分率':'答對率',rate:s.rate,full:Number.isFinite(s.full)?s.full:null,disc:s.disc}));
/** 題目卡片上的大考統計，每筆一段。origin 為真時標明是改編前原題的數據。 */
const bankStatEls=(L,origin)=>L.map(s=>h('span',{class:'bkstat',title:(origin?'這題是改編題，數據是原題的，不是這一題的。':'')+'大考中心公布的統計。'+(s.kind==='得分率'?'多選題以得分率代替答對率'+(s.full===null?'':'，全對率 '+s.full+'%')+'。':'')+'鑑別度是高分組（前 33%）減低分組（後 33%）的'+s.kind+'。'},
  (origin?'原題 ':'')+s.exam+' 第 '+s.no+' 題'+(s.sub&&!origin?'（第 '+s.sub+' 小題）':'')+'　',h('b',{},s.kind+' '+s.rate+'%'),'　',h('b',{},'鑑別度 '+(s.disc/100).toFixed(2))));
/** 整理一張圖：TikZ 字串或圖片物件；空的、格式不對的回傳 ''。 */
function bankPic(v){
  if(v&&typeof v==='object')return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(v.image)?{image:v.image,w:+v.w||0,h:+v.h||0}:'';
  return bankStr(v).trim()?bankParallel(bankStr(v),true):'';
}
/* 平行符號：各家題庫的 //、\parallel、∥ 讀進來時一律換成 BANK_PAR（和數學式編輯器相同），「不平行」（\nparallel、\not\parallel、\cancel{//}、∦）一律換成 BANK_NPAR（\npar：斜的 // 加一撇反斜線；考卷、講義的預覽和類別檔各自定義）。題庫檔本身不改。
   只換數學式 $…$ 裡面的，網址和文字裡的斜線不動。後面直接接數字的 \parallel 是光碟印壞的分數線，不換。 */
const BANK_PAR='\\mathrel{/\\!/}',BANK_NPAR='\\npar ',BANK_MATH=/(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])*\$)/;
const PAR_SRC=String.raw`(?:\\parallel(?![a-zA-Z])|[∥⫽]|／\s*／|(?<![:/])\/(?:\\[!,]|\s)*\/(?!\/))`;
const PAR_ANY=new RegExp(PAR_SRC+'|∦|\\\\nparallel'),PAR_ONLY=new RegExp('^\\s*'+PAR_SRC+'\\s*$');
const PAR_NOT=new RegExp(String.raw`\\(?:not|[bx]?cancel)(?![a-zA-Z])\s*(?:\{\s*${PAR_SRC}\s*\}|${PAR_SRC})|∦|\\nparallel(?![a-zA-Z])`,'g');
const PAR_RE=new RegExp(String.raw`\\mathrel\{\/\\!\/\}|(?:\\,)*(${PAR_SRC})(?:\\,)*(?!\s*\d)`,'g');
/** 一段數學式（含 $）。fig＝圖上的標示：兩邊都有東西才是平行，單獨一個 ∥ 是直的等號（標示等長）。 */
function parMath(t,fig){
  if(!PAR_ANY.test(t))return t;
  return t.replace(PAR_NOT,()=>BANK_NPAR).replace(PAR_RE,(m,sign,at,all)=>{
    if(!sign)return m; // 已經是 BANK_PAR
    const before=all.slice(0,at),after=all.slice(at+m.length);
    return /\\text\{$/.test(before)||(fig&&(/^\$+\s*$/.test(before)||/^\s*\$+$/.test(after)))?m:BANK_PAR;
  });
}
function bankParallel(s,fig){
  if(!PAR_ANY.test(s))return s;
  const L=s.split(BANK_MATH);
  // $a$//$b$：符號寫在兩段數學式中間，併成一段
  if(!fig)for(let i=2;i<L.length-1;i+=2)if(PAR_ONLY.test(L[i])&&!/^\$\$/.test(L[i-1]+L[i+1])&&!/^\$\$/.test(L[i+1])){L[i+1]=L[i-1].slice(0,-1)+BANK_PAR+L[i+1].slice(1);L[i-1]=L[i]='';}
  return L.map((t,i)=>i%2?parMath(t,fig):t).join('');
}
const bankPics=v=>(Array.isArray(v)?v:[v]).map(bankPic).filter(Boolean);

/* 聯立方程式的行距：各家題庫寫 cases，行距比數學式編輯器對齊後的式子擠。改成編輯器的寫法（\left\{＋aligned，換行加 4pt），預覽和 PDF 的行距才會完全相同。
   只加寬 cases 的換行不行：PDF 裡 cases 每行有固定高度，一般式子和分數要加的量不同。分段函數、矩陣、表格不動；看不出是不是聯立的也不動。 */
const SYS_ENV=/\\begin\{cases\}((?:(?!\\(?:begin|end)\{cases\})[\s\S])*)\\end\{cases\}|\\left\s*\\\{\s*\\begin\{array\}\{l\}((?:(?!\\(?:begin|end)\{array\})[\s\S])*)\\end\{array\}\s*\\right\s*\./g;
const SYS_REL=/[=<>]|\\(?:leqslant|geqslant|leqq|geqq|leq|geq|neq|le|ge|ne|lt|gt|in|perp|parallel|mathrel|npar)(?![a-zA-Z])/;
/** 切成一行一行；大括號、括號、內層環境裡的換行和 & 不算。每行是 {cells, gap}，gap 是換行處原本寫的間距。 */
function sysRows(t){
  const R=[{cells:[''],gap:''}];let d=0;
  t.replace(/\\begin\{[^{}]*\}|\\end\{[^{}]*\}|\\\\(\s*\[\s*-?[\d.]+\s*(?:pt|em|ex|mm|cm)\s*\])?|\\[a-zA-Z]+|\\[\s\S]|[\s\S]/g,(m,gap)=>{
    const w=R[R.length-1];
    if(!d&&/^\\\\/.test(m)){w.gap=(gap||'').replace(/\s/g,'');R.push({cells:[''],gap:''});return '';}
    if(!d&&m==='&'){w.cells.push('');return '';}
    if(m==='{'||m.startsWith('\\begin{'))d++;else if(m==='}'||m.startsWith('\\end{'))d--;
    w.cells[w.cells.length-1]+=m;return '';
  });
  if(R.length>1&&!R[R.length-1].cells.join('').trim())R.pop();
  return d?[]:R;
}
/** 這一行是不是條件式：關係符號要在第一個逗號、「若」「當」之前（分段函數的條件寫在後面；坐標括號裡的逗號不算），或是「x, y≥0」「x, y 為整數」這種範圍。 */
const sysRow=w=>{
  let t=w.cells[0].replace(/\\[,;:!]/g,' '),p;
  do{p=t;t=t.replace(/\([^()]*\)/g,'');}while(t!==p);
  if(SYS_REL.test(t.split(/[,，﹐]|\\text\s*\{[^{}]*[，,﹐若當]/)[0]))return true;
  const v=/^\s*([a-zA-Z](?:\s*[,，]\s*[a-zA-Z])+)\s*([\s\S]*)/.exec(t),L=v?v[1].split(/\s*[,，]\s*/):[];
  return !!v&&!w.cells[1]&&new Set(L).size===L.length&&(SYS_REL.test(v[2])||/^\\text\s*\{[^{}]*整數/.test(v[2]));
};
/** & 後面只能是編號或推得的結果（…①、⇒、∴），不能是分段函數的條件。 */
const SYS_TAIL=/^\s*(?:(?:\\[,;:! ]|\\q?quad(?![a-zA-Z])|\\text\s*\{)\s*)*(?:\\[cl]?dots|…|\\Rightarrow|\\therefore|∴|[①-⑳])/;
/** 開頭的負號包成 {-}：aligned 的 & 後面會把它當成減號，和後面的字空太開。 */
function sysMath(t){
  return t.replace(SYS_ENV,(m,a,b,at)=>{
    const R=sysRows(a===undefined?b:a);
    if(R.length<2||/=\s*$/.test(t.slice(0,at))||R.some(w=>w.cells.length>2||!sysRow(w)||(w.cells[1]&&!SYS_TAIL.test(w.cells[1]))))return m;
    return '\\left\\{\\begin{aligned}'+R.map((w,i)=>'&'+w.cells.map(c=>c.trim()).join('\\quad ').replace(/^(?:[-+]|\\[pm][mp](?![a-zA-Z]))/,'{$&}')+(i<R.length-1?'\\\\'+(w.gap||'[4pt]')+' ':'')).join('')+'\\end{aligned}\\right.';
  });
}
const bankSystem=s=>/\\begin\{(?:cases|array)\}/.test(s)?s.split(BANK_MATH).map((t,i)=>i%2?sysMath(t):t).join(''):s;

const bankTex=v=>bankSystem(bankParallel(bankStr(v)));

/** 大考題對應的課本單元：幾種選擇（例如數A、數B 各一種），每種是用到的所有單元 [冊別,章,節]，第一個是主要單元。沒有這個欄位或格式不對就是 null。 */
function bankUnits(v){
  const L=(Array.isArray(v)?v:[]).map(a=>(Array.isArray(a)?a:[]).filter(u=>Array.isArray(u)&&u.length===3).map(u=>bankStrs(u))).filter(a=>a.length);
  return L.length?L:null;
}

/** 解析題庫檔，整理欄位；不是題庫檔就丟出錯誤。locked＝題目來自加密題庫。 */
function bankParse(text,key,locked){
  let d;try{d=JSON.parse(text);}catch(e){throw new Error('檔案內容不是完整的 JSON');}
  if(!d||d.type!=='exam-bank'||!Array.isArray(d.items))throw new Error('這不是題庫檔');
  if(d.v!==1)throw new Error('題庫檔的格式版本是 '+d.v+'，這一版工作台只能讀版本 1');
  repairCtrlChars(d);
  const seen=new Set(),items=[];
  d.items.forEach(x=>{
    if(!x||typeof x!=='object')return;
    const id=bankStr(x.id).trim(),stem=bankTex(x.stem);
    if(!id||!stem.trim()||seen.has(id))return;
    seen.add(id);
    items.push({key:key+'/'+id,id,stem,locked:!!locked,publisher:bankStr(x.publisher),course:bankStr(x.course),chapter:bankStr(x.chapter),section:bankStr(x.section),unit:Array.isArray(x.unit)&&x.unit.length===3?bankStrs(x.unit):null,units:bankUnits(x.units),
      level:bankStr(x.level),type:bankStr(x.type),variant:parseInt(x.variant,10)||0,variantName:bankStr(x.variantName),family:bankStr(x.duplicateOf)||bankStr(x.origin)||id,source:bankStr(x.source),stats:bankStats(x.examStats),originStats:bankStats(x.originStats),
      options:bankStrs(x.options).map(bankTex),answer:bankTex(x.answer),solution:bankTex(x.solution),figures:bankPics(x.figure),solutionFigures:bankPics(x.solutionFigure),
      optionFigures:Array.isArray(x.optionFigures)?x.optionFigures.map(bankPic):[],table:Array.isArray(x.table)&&x.table.length?x.table.map(r=>bankStrs(r).map(t=>bankParallel(t))):null});
  });
  if(!items.length)throw new Error('題庫檔裡沒有可以用的題目');
  return {title:bankStr(d.title),items,skipped:d.items.length-items.length};
}

/** 存進 IndexedDB。同名的題庫視為更新：新的存好才刪舊的。lock 是記住的金鑰（加密題庫才有）。 */
async function bankKeep(key,name,r,data,extra){
  let old=[],kept=true;
  try{
    old=(await bankMetas()).filter(m=>m.name===name).map(m=>m.key);
    await bankDb('readwrite',(meta,st)=>{meta.put({key,name,count:r.items.length,t:Date.now(),...extra});st.put(data,key);old.forEach(k=>{meta.delete(k);st.delete(k);});});
  }catch(e){kept=false;}
  old.forEach(k=>bankForget(k));
  bankCache.set(key,r.items);
  return {key,name,count:r.items.length,skipped:r.skipped,kept,replaced:old.length>0,locked:!!extra.locked};
}
/** 掛載一個檔案；加密題庫會先問密碼，按取消回傳 null。瀏覽器裡存的仍是加密過的內容。 */
async function bankMount(file){
  const buf=await file.arrayBuffer(),key='b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),base=file.name.replace(/\.(json|exambank)$/i,'');
  const d=lockRead(buf);
  if(!d){const text=new TextDecoder().decode(buf),r=bankParse(text,key);return bankKeep(key,r.title||base,r,text,{});}
  let out=null;
  await lockAsk({title:'輸入題庫密碼',who:'題庫檔',note:'「'+(d.title||base)+'」有加密，要輸入密碼才能使用。',ok:'打開題庫',remember:true,run:async(pass,keep)=>{
    const k=await lockKey(pass,d.salt,d.iter),r=bankParse(await lockOpen(d,k),key,true);
    out=await bankKeep(key,r.title||base,r,buf,keep?{locked:true,lock:k}:{locked:true});
  }});
  return out;
}
/** 重新打開網頁後，解開之前掛載的加密題庫。 */
async function bankUnlock(m){
  const d=lockRead(await bankDb('readonly',(x,st)=>st.get(m.key)));
  return lockAsk({title:'輸入題庫密碼',who:'題庫檔',note:'「'+m.name+'」有加密，要輸入密碼才能使用。',ok:'打開題庫',remember:true,run:async(pass,keep)=>{
    const k=await lockKey(pass,d.salt,d.iter);bankCache.set(m.key,bankParse(await lockOpen(d,k),m.key,true).items);
    if(keep)await bankDb('readwrite',x=>x.put({...m,lock:k})).catch(()=>{});
  }});
}
/** 把已掛載的題庫另存成加密檔；電腦裡原本的檔案不會改變。 */
function bankEncrypt(m){
  return lockAsk({title:'加密另存題庫',note:'會下載一個加密檔，沒有密碼就打不開。密碼忘了沒有辦法救回，請記好密碼，並自己留一份沒加密的原始檔。',ok:'加密並下載',twice:true,run:async pass=>{
    const text=await bankDb('readonly',(x,st)=>st.get(m.key));
    if(typeof text!=='string')throw new Error('這個瀏覽器沒有存到題庫內容，請重新選檔後再試');
    anchorDl(m.name.replace(/[\\/:*?"<>|]/g,'_')+'.exambank',await lockMake(text,m.name,m.count,pass));
  }});
}
const bankMetas=async()=>(await bankDb('readonly',m=>m.getAll())).sort((a,b)=>a.t-b.t);
function bankForget(key){bankCache.delete(key);[...bankPicked.keys()].forEach(k=>{if(k.startsWith(key+'/'))bankPicked.delete(k);});}
async function bankItems(key){
  if(!bankCache.has(key)){
    const [m,v]=await Promise.all([bankDb('readonly',x=>x.get(key)),bankDb('readonly',(x,d)=>d.get(key))]);
    if(m.locked&&!m.lock)return null; // 還沒輸入密碼
    bankCache.set(key,bankParse(m.locked?await lockOpen(lockRead(v),m.lock):v,key,m.locked).items);
  }
  return bankCache.get(key);
}

/** 單元的鍵 [冊別,章,節號]。節名有節號（1-3 …）時只看節號：各家出版社的節名常常不同。冊別最後的「乙版」不看（南一選修的新版課本，章節和其他家相同）。 */
const bankUnitKey=([c,p,s])=>{
  c=c.replace(/乙版$/,'');const no=/^第\d+章總複習$/.test(s)?'總複習':(s.match(/^\d+-\d+/)||[s])[0];
  return (UNIT_SAME[[c,p,no].join('|')]||[c,UNIT_CHAPTER[c+'|'+p]||p,no]).join('\u0001');
};
/** 有些題庫檔的單元沒有標成共同單元，讀進來時在這裡併到內容相同的單元，題庫檔不用改。先是章名不同的，再是單一單元。 */
const UNIT_CHAPTER={
  '數學(二)|3 排列組合':'3 排列組合與機率','數學(二)|4 機率':'3 排列組合與機率','數學(三)B|3 平面向量':'3 平面上的比例','數學(四)B|1 空間概念與空間坐標系':'1 空間概念','數學(四)B|3 矩陣':'3 矩陣與資料表格',
  '選修數學甲(下)|1 二次曲線':'3 二次曲線','選修數學甲(下)|2 複數':'2 複數平面','選修數學甲(下)|3 隨機變數與二項分布':'1 分布與統計',
  '選修數學乙(下)|1 線性規劃':'3 線性規劃','選修數學乙(下)|2 複數':'2 複數平面','選修數學乙(下)|3 隨機變數與二項分布':'1 分布與統計'};
const UNIT_SAME={
  '數學(一)|1 數與式|1-2':['數學(一)','1 實數與指對數','1-1'], // 翰林 式的運算；其他家放在 1-1 實數
  '數學(四)B|3 平面上的比例|3-1':['數學(三)B','3 平面上的比例','3-3'],'數學(四)B|3 平面上的比例|3-2':['數學(三)B','3 平面上的比例','3-3'], // 龍騰放在四B，其他家在三B
  '數學(四)B|8 圓錐曲線|8-1':['數學(四)B','1 空間概念','1-3'],'數學(四)B|8 圓錐曲線|8-2':['數學(四)B','1 空間概念','1-3']}; // 龍騰 圓錐曲線
const bankUnit=x=>x.home||(x.home=bankUnitKey(x.unit||[x.course,x.chapter,x.section]));
/** 大考題對應的課本單元，換成單元的鍵。 */
const bankAlts=x=>x.alts||(x.alts=(x.units||[]).map(a=>[...new Set(a.map(bankUnitKey))]));
/** 大考題：unit 記的是年份，要用課本單元找的話看 units。 */
const bankIsExam=x=>!!x.units||/歷屆|歷年|改題|學測|指考|分科/.test(x.course);
/** 題目在不在選定的範圍裡。大考題用到好幾個單元時，全部都勾選了才算在範圍裡。 */
function bankInScope(x,f){
  if(f.mode==='year')return bankIsExam(x)&&(f.whole||f.sections.has(bankUnit(x)));
  return f.whole||(x.units?bankAlts(x).some(a=>a.every(u=>f.sections.has(u))):f.sections.has(bankUnit(x)));
}
/** 在目前的範圍裡，這一題算在哪個單元；跨單元的大考題算在主要單元。 */
function bankAt(x){
  const f=bankFilter;if(!x.units||f.mode==='year')return bankUnit(x);
  const L=bankAlts(x);return (L.find(a=>a.every(u=>f.sections.has(u)))||L[0])[0];
}
const bankOf=x=>x.key.slice(0,x.key.indexOf('/'));
/** 章或單元的名稱；幾家名稱不同時並列，例如「3-3 平面向量的應用／面積與二階行列式」。 */
const bankUnitName=L=>[...new Set(L.map((s,i)=>i?s.replace(/^\d+(-\d+)?\s*/,''):s))].filter((s,i,a)=>!i||s!==a[0].replace(/^\d+(-\d+)?\s*/,'')).join('／');
/** 冊別的簡稱：數學(三)A → 三A、數學(一) → 第一冊、選修數學甲(上) → 甲上；其他照原來的名稱。 */
const bankCourse=c=>{const a=/^數學\((.)\)([AB]?)$/.exec(c),b=/^選修數學([甲乙])\((.)\)$/.exec(c);return a?(a[2]?a[1]+a[2]:'第'+a[1]+'冊'):b?b[1]+b[2]:c;};
/** 每個單元一個短名稱，前面標出冊別，例如「三A　3-1 平面向量的運算」。L 是全部題目，use(x)：這一題所在的題庫有沒有勾選；回傳 單元的鍵 → {book 冊別, text 名稱, all 各家名稱}。
 *  各家節名不同時，用節號和共同單元相同、題數最多的那一個；都不同就用共同單元的名稱。只有一家、
 *  而且這個單元合併了好幾節時，寫成「8-1 向量的表示法 等 5 節」。名稱重複的（例如學測改題的數A、數B 都有「115 年」）再加上章名。 */
function bankUnitShort(L,use){
  const m=new Map(),out=new Map(),same=new Map(),most=c=>[...c].sort((a,b)=>b[1]-a[1])[0][0];
  const at=u=>{if(!m.has(u))m.set(u,{all:new Map(),own:new Map(),pubs:new Set(),std:''});return m.get(u);};
  L.forEach(x=>{const g=at(bankUnit(x));
    if(x.unit&&/^\d+-\d+\s*\S/.test(x.unit[2]))g.std=x.unit[2];
    const on=use(x);if(on)g.pubs.add(x.publisher);
    (on?[g.all,g.own]:[g.all]).forEach(c=>c.set(x.section,(c.get(x.section)||0)+1));
    if(x.units)x.units.flat().forEach(t=>{const o=at(bankUnitKey(t));if(!o.std)o.std=t[2];});});
  m.forEach((g,u)=>{
    const [c,p,no]=u.split('\u0001'),S=g.own.size?g.own:g.all,hit=new Map([...S].filter(([s])=>(s.match(/^\d+-\d+/)||[s])[0]===no));
    const first=[...S.keys()].sort((a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true}))[0];
    const text=(no==='總複習'||[...S.keys()].every(s=>/^第\d+章總複習$/.test(s))&&S.size?'總複習':g.pubs.size===1&&S.size>1?first+' 等 '+S.size+' 節':hit.size?most(hit):S.size!==1&&g.std||S.size&&most(S))||'未標示單元';
    const o={book:bankCourse(c),text,all:bankUnitName([...g.all.keys()]),chapter:p.replace(/^\d+\s*/,'')},k=o.book+'\u0001'+text;
    out.set(u,o);same.set(k,(same.get(k)||[]).concat(o));
  });
  const dup=new Set([...same.values()].filter(G=>G.length>1).flat()),books=new Set([...dup].map(o=>o.book));
  out.forEach(o=>{if(o.chapter&&(dup.has(o)||books.has(o.book)&&!/^\d+-\d+/.test(o.text)))o.text=o.chapter+'　'+o.text;});
  return out;
}
function bankMatch(x,f){
  return !f.off.has(bankOf(x))&&bankInScope(x,f)
    &&(!f.levels.size||f.levels.has(x.level))&&(!f.types.size||f.types.has(x.type))
    &&(!f.variant||(f.variant==='orig')===(x.variant===0))&&srcHit(x,f.sources)
    &&(!f.text||(x.net?netHit(x,f.text):f.text.toLowerCase().split(/\s+/).filter(Boolean).every(t=>(x.stem+' '+x.options.join(' ')+' '+x.source+' '+x.id).replaceAll(BANK_PAR,'//').replace(/\\npar(?![a-zA-Z]) ?/g,'∦').toLowerCase().includes(t))));
}

/* ── 自動抽題 ── */
const bankCell=x=>x.type+'\u0001'+x.level;
const bankOwnFamily=x=>bankOf(x)+'/'+x.family;
const bankFamily=x=>x.kin||bankOwnFamily(x);
/** 題目和選項去掉空白、標點和排版指令後的文字，用來找出不同題庫裡的同一題。 */
const bankSig=x=>x.sig||(x.sig=[x.stem,...x.options].join('|').replace(/\\(?:left|right|displaystyle|quad|[,;!: ])(?![a-zA-Z])/g,'').replace(/\\[dt]frac/g,'\\frac').replace(/[\s${}，。、；：,.;:？?（）()]/g,''));
/** 不同題庫的同一題算成同一道原題（kin），自動抽題就不會兩題都抽到；twins 是另外幾家也有這一題的出版社。 */
function bankLink(all){
  const by=new Map(),kin=new Map();
  all.forEach(x=>{x.kin='';x.twins=[];if(x.variant)return;const k=bankSig(x);if(!by.has(k))by.set(k,[]);by.get(k).push(x);});
  const root=k=>{while(kin.has(k))k=kin.get(k);return k;};
  by.forEach(L=>{
    if(L.length<2)return;
    const first=root(bankOwnFamily(L[0])),pubs=[...new Set(L.map(x=>x.publisher))];
    L.forEach(x=>{const k=root(bankOwnFamily(x));if(k!==first)kin.set(k,first);x.twins=pubs.filter(p=>p&&p!==x.publisher);});
  });
  if(kin.size)all.forEach(x=>{x.kin=root(bankOwnFamily(x));});
}
/** 可以抽的題目：符合範圍，不在考卷裡，也不是要避開的出過的題。 */
function bankPool(all,f,used){return all.filter(x=>!used.has(x.id)&&!bankSkip(x)&&bankMatch(x,{...f,levels:new Set(),types:new Set(),text:''}));}
/** 從 L 隨機抽 n 題；同一道原題和它的改編只抽其中一題（taken 記錄已經抽過的）。 */
function bankDraw(L,n,taken){
  const a=L.slice(),out=[];
  while(a.length&&out.length<n){
    const x=a.splice(Math.floor(Math.random()*a.length),1)[0],k=bankFamily(x);
    if(!taken.has(k)){taken.add(k);out.push(x);}
  }
  return out;
}

/* ── 視窗 ── */
const bankTypeStyle=t=>tcStyle(BANK_TYPES[t]||'calc');
const bankTypeColor=t=>TYPE_COLOR[BANK_TYPES[t]||'calc'].l; // 深色底部列用的亮色
/** 難易度：文字加上三格刻度（易 1 格、中 2 格、難 3 格）。 */
function bankLevelEl(lv){
  const i=BANK_LEVELS.indexOf(lv),n=i<0?0:i<1?1:i<4?2:3,c=['none','easy','mid','hard'][n];
  return h('span',{class:'bklv',style:`--c:var(--bk-${c})`},h('i',{'aria-hidden':'true'},[1,2,3].map(k=>h('b',{class:k<=n?'f':''}))),lv?'難度 '+lv:'未標示難度');
}
/** 大考題用到的課本單元，例如「三A 3-2 平面向量的內積＋三A 1-3 三角的和差角公式」。 */
function bankUnitsText(x){
  const f=bankFilter,i=bankAlts(x).findIndex(a=>a.every(u=>f.sections.has(u)));
  return x.units[Math.max(0,i)].map(([c,,s])=>bankCourse(c)+' '+s).join('＋');
}
/** 題目的內容：題幹、圖、表、選項；開了「顯示答案與詳解」也放答案。 */
function bankBody(x){
  const rich=t=>{const e=h('div',{style:'white-space:pre-line'});e.innerHTML=BANK_HOST.html(t);return e;};
  const drawing=b=>{
    const box=h('div',{class:'bkfig'});
    if(b.image){box.append(h('img',{src:b.image,alt:'',style:'max-width:min(100%,'+(b.w?Math.min(b.w,420):420)+'px);max-height:300px'}));return box;}
    if(!BANK_HOST.figure(b,box))box.append(h('div',{class:'hint'},'這張圖無法預覽，加入'+BANK_HOST.doc+'後編譯才會顯示。'));
    return box;
  };
  const body=h('div',{class:'bkbody'},rich(x.stem));
  body.append(...x.figures.map(drawing));
  if(x.table)body.append(h('div',{class:'bkfig'},BANK_HOST.table(x.table)));
  if(x.options.length||x.optionFigures.length){
    const n=Math.max(x.options.length,x.optionFigures.length);
    body.append(h('div',{class:'bkopts'},Array.from({length:n},(_,i)=>h('div',{class:'bkopt'},h('span',{},'('+String.fromCharCode(65+i)+') '),rich(x.options[i]||''),x.optionFigures[i]?drawing(x.optionFigures[i]):null))));
  }
  if(bankFilter.sol){
    body.append(h('div',{class:'bksol'},h('div',{class:'bkans'},'答案',rich(x.answer||'（題庫沒有附答案）')),x.solution?rich(x.solution):null,
      x.solutionFigures.map(drawing)));
  }
  return body;
}
function bankCard(x,used,onPick,onSwap){
  const inExam=used.has(x.id);
  const cb=h('input',{type:'checkbox',class:'bkpick',checked:bankPicked.has(x.key),disabled:inExam,'aria-label':'選這一題','data-bank':x.id,onchange:()=>{if(cb.checked)bankPicked.set(x.key,x);else bankPicked.delete(x.key);onPick();}});
  const body=bankBody(x);
  const meta=h('div',{class:'bkmeta'},h('span',{class:'bktype',style:bankTypeStyle(x.type)},x.type||'未標示題型'),bankLevelEl(x.level),
    [bankFilter.manyPubs?x.publisher:'',x.section,x.units?'單元：'+bankUnitsText(x):'',x.source,x.variant?x.variantName||'改編':''].filter(Boolean).map(t=>h('span',{},t)),bankStatEls(x.stats||[],false),bankStatEls(x.originStats||[],true),x.twins&&x.twins.length?h('span',{class:'bktwin',title:'自動抽題時，這幾家的同一題只會抽一題'},x.twins.join('、')+'也有這一題'):null,seenTag(bankSeen.get(x.key)),inExam?h('span',{class:'bkin'},'已在'+BANK_HOST.doc+'裡'):null,
    onSwap?h('button',{type:'button',class:'btn small','data-act':'swap',title:'換成同單元、同題型、同難度的另一題',onclick:()=>onSwap(x)},'換一題'):null);
  // 點卡片任何地方都能勾選；正在選取文字、或點到按鈕時不算
  return h('div',{class:'bkcard'+(inExam?' used':''),onclick:e=>{if(inExam||e.target.closest('button,input,a')||String(getSelection()))return;cb.click();}},cb,h('div',{style:'min-width:0'},meta,body));
}

/** 所有掛載的題目（電腦裡的題庫，加上打開的線上題庫）；broken 是讀不出來的題庫名稱，沒解鎖的題庫標 m.shut。 */
async function bankAll(metas){
  const all=[],broken=[];
  for(const m of metas){try{const L=await bankItems(m.key);m.shut=!L;for(const x of L||[])all.push(x);}catch(e){broken.push(m.name);}}
  if(netMe)for(const b of netMe.books)if(b.on)for(const x of b.items)all.push(x);
  return {all,broken};
}

async function openBankDlg(){
  if(document.getElementById('bankDlg'))return;
  const f=bankFilter,all=[];let metas=[],stored=true;
  const presets=h('div',{id:'bankPresets'}),mounts=h('div',{id:'bankMounts'}),scope=h('div',{id:'bankScope'}),sources=h('div',{id:'bankSrc'}),auto=h('div',{id:'bankAuto'}),filters=h('div',{id:'bankFilters'}),list=h('div',{id:'bankList'}),msg=h('div',{id:'bankMsg',role:'status'}),mix=h('div',{id:'bankMix'});
  const stat=(id,label)=>h('div',{id},h('dt',{},label),h('dd',{},'0')),stats=h('dl',{class:'bkstats'},stat('bankStAll','題庫'),stat('bankStHit','符合'),stat('bankStPick','已選')),setStat=(i,n)=>{stats.children[i].lastChild.textContent=n.toLocaleString('zh-TW');};
  const panes=h('div',{class:'bkpanes'},h('div',{class:'bkpane bkside'},presets,scope,mounts,sources,auto),h('div',{class:'bkpane bkmain'},filters,list));
  const file=h('input',{type:'file',accept:'.json,.exambank,application/json',multiple:true,hidden:true,id:'bankFile'});
  const add=h('button',{type:'button',class:'btn bkgo',id:'bankAdd'}),clear=h('button',{type:'button',class:'btn bkghost',id:'bankClear',onclick:()=>{bankPicked.clear();bankPlan.goal=null;f.picked=false;draw();}},'取消全部選取');
  let put=()=>{};
  const {ov}=modalBox('bankDlg','掛載題庫',null,close=>{
    put=async(list,note)=>{
      const used=BANK_HOST.used(),L=list.filter(x=>!used.has(x.id));if(!L.length)return;
      if(L.some(x=>x.stub)){
        ov.inert=true;say('讀取題目中…');
        try{await netFill(L);}catch(e){ov.inert=false;await netFail(e);return;}
        ov.inert=false;if(!ov.isConnected)return;
      }
      const r=BANK_HOST.add(L);L.forEach(x=>bankPicked.delete(x.key));bankPlan.goal=null;f.picked=false;close();
      toast('已加入 '+L.length+' 題。'+(note||'')+(r.note||''),r.undo);
    };
    add.onclick=()=>put([...bankPicked.values()]);
    return [h('div',{class:'bkhead'},h('h2',{},'掛載題庫',h('span',{class:'bksafe'},NET_ON?'電腦裡的題庫檔只在這個瀏覽器裡讀取，不會上傳':'只在這個瀏覽器裡讀取，不會上傳')),stats,
      h('span',{class:'addrow'},NET_ON?h('button',{type:'button',class:'btn bkghost',id:'bankNet',onclick:()=>netOpen()},'線上題庫…'):null,h('button',{type:'button',class:'btn bkghost',id:'bankPick',onclick:()=>file.click()},'選題庫檔…'),h('button',{type:'button',class:'btn bkghost',id:'bankCloud',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'),h('button',{type:'button',class:'btn bkghost',id:'bankClose',onclick:close},'關閉'))),
      file,msg,panes,h('div',{class:'bkfoot'},mix,BANK_HOST.options?BANK_HOST.options():null,clear,add)];
  },1500);
  const say=(t,bad,undo)=>{msg.replaceChildren(t,undo?h('button',{type:'button',class:'btn small',style:'margin-left:10px',onclick:undo},'復原'):'');msg.classList.toggle('bad',!!bad);};

  /* 線上題庫 */
  let picking=false; // 正在選冊：中間只顯示選冊表
  const NET_WAITING='正在用記住的帳號連線上題庫，請稍候…';
  const netOpen=async()=>{
    if(netTok){ // 已經登入，或這台電腦記住了登入：不用再問密碼
      const wait=!netMe||netWait;
      if(wait){say(NET_WAITING);try{await netResume();}catch(e){await netFail(e);}if(!ov.isConnected)return;}
      if(netMe){picking=netMe.books.length>0&&(!wait||!netMe.books.some(b=>b.on));await reload();if(msg.textContent===NET_WAITING)say('');return;}
      if(netTok)return; // 連不上網站，登入還留著，可以再按一次
    }
    if(await netLogin()){picking=!!netMe&&netMe.books.length>0&&!netMe.books.some(b=>b.on);await reload();say(netMe&&netMe.books.length?'已登入線上題庫。':'這個帳號目前沒有可以用的題庫，請向題庫管理者詢問。',!(netMe&&netMe.books.length));}
  };
  // 線上題庫出錯：帳號不能用時 netCall 已經登出；題庫停用或更新時重新讀清單
  const netFail=async e=>{if(e.why==='book')try{await netLoad();}catch(x){e=x;}await reload();say(e.message,true);};
  const netChoose=async L=>{
    say('讀取題庫目錄…');ov.inert=true;
    try{for(const b of netMe.books)if(b.on&&!L.includes(b))await netBook(b,false);await netOpenBooks(L);netSave();picking=false;}catch(e){ov.inert=false;picking=false;await netFail(e);return;}
    ov.inert=false;await reload();say('');
  };
  const reload=async()=>{
    try{metas=await bankMetas();stored=true;}catch(e){stored=false;}
    if(!stored)metas=[...bankCache].map(([key,items])=>({key,name:(metas.find(m=>m.key===key)||{}).name||'題庫',count:items.length}));
    const {all:got,broken}=await bankAll(metas);all.length=0;for(const x of got)all.push(x);
    if(netMe&&f.text&&netHits.text!==f.text)try{await netSearch(f.text);}catch(e){} // 換了題庫，重新找一次
    if(broken.length)say('這些題庫讀不出來，請卸載後重新選檔：'+broken.join('、'),true);
    // 換了題庫以後，已經不存在的條件要清掉，否則會一題都篩不到
    scopeFix();[...f.off].forEach(k=>{if(!all.some(x=>bankOf(x)===k))f.off.delete(k);});
    bankLink(all);bankSeen=seenMap(all);f.manyPubs=uniq('publisher').length>1;
    [['levels','level'],['types','type']].forEach(([k,p])=>[...f[k]].forEach(v=>{if(!all.some(x=>x[p]===v))f[k].delete(v);}));
    if(!all.some(x=>x.variant))f.variant='';
    if(f.sources.size){const has=new Set(all.flatMap(srcKeys));[...has].forEach(k=>has.add(srcCat(k)));f.sources.forEach(k=>{if(!has.has(k))f.sources.delete(k);});}
    draw();
  };
  // shared＝來自分享連結：檔案沒加密就提醒
  const mountFiles=async(L,shared)=>{
    const ok=[],bad=[],open=[];let lost=false;
    for(const fl of L){
      try{const r=await bankMount(fl);if(!r)continue;if(shared&&!r.locked)open.push(r.name);ok.push((r.replaced?'已更新「':'已掛載「')+r.name+'」'+r.count+' 題'+(r.skipped?'（另有 '+r.skipped+' 題缺題目或代號重複，沒有讀入）':''));if(!r.kept){lost=true;metas.push({key:r.key,name:r.name});}}
      catch(e){bad.push(fl.name+'：'+e.message);}
    }
    await reload();
    say([...ok,...bad].join('；')+(lost?'。這個瀏覽器無法記住題庫，關掉網頁後要重新選檔。':'')+(open.length?'。提醒：「'+open.join('」「')+'」沒有加密，拿到連結的人都能下載':''),bad.length>0);
  };
  file.onchange=()=>{const L=[...file.files];file.value='';mountFiles(L);};
  // 題庫檔也可以直接拖進視窗
  ov.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();ov.classList.add('over');}});
  ov.addEventListener('dragleave',e=>{if(!ov.contains(e.relatedTarget))ov.classList.remove('over');});
  ov.addEventListener('drop',e=>{e.preventDefault();e.stopPropagation();ov.classList.remove('over');const L=[...e.dataTransfer.files];if(L.length)mountFiles(L);});
  const changedFilter=()=>{f.page=0;drawList();};
  const chips=(label,values,set)=>h('span',{role:'group','aria-label':label},h('span',{class:'bklab'},label),h('span',{class:'bkseg'},
    values.map(v=>h('button',{type:'button','data-v':v,'aria-pressed':String(set.has(v)),onclick:e=>{if(set.has(v))set.delete(v);else set.add(v);e.currentTarget.setAttribute('aria-pressed',set.has(v));changedFilter();}},v||'未標示'))));
  const toTop=()=>{if(innerWidth<=900)filters.scrollIntoView({block:'start'});else filters.parentElement.scrollTop=0;};
  const uniq=p=>[...new Set(all.map(x=>x[p]))];
  const order=(L,O)=>L.sort((a,b)=>(O.indexOf(a)+1||99)-(O.indexOf(b)+1||99));
  const TYPES=Object.keys(BANK_TYPES);
  /** 目前的 mode 裡所有的單元，照冊別、章、節排；考試年份照題庫裡的順序。 */
  function scopeUnits(mode){
    const S=new Set();
    all.forEach(x=>{if(mode==='year'){if(bankIsExam(x))S.add(bankUnit(x));}else if(x.units)bankAlts(x).flat().forEach(u=>S.add(u));else if(!bankIsExam(x))S.add(bankUnit(x));});
    const L=[...S];if(mode==='year')return L;
    const cmp=(a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true});
    return L.map(u=>u.split('\u0001')).sort((a,b)=>netRank(a[0])-netRank(b[0])||cmp(a[0],b[0])||cmp(a[1],b[1])||cmp(a[2],b[2])).map(a=>a.join('\u0001'));
  }
  const setMode=m=>{if(f.mode===m)return;f.mode=m;f.whole=false;[f.sections,f.other]=[f.other,f.sections];};
  /** 題庫換了以後：沒有的單元取消勾選；只剩一種選範圍的方式時就用那一種。 */
  function scopeFix(){
    const has={unit:new Set(scopeUnits('unit')),year:new Set(scopeUnits('year'))},b=f.mode==='year'?'unit':'year';
    [[f.sections,f.mode],[f.other,b]].forEach(([S,m])=>[...S].forEach(u=>{if(!has[m].has(u))S.delete(u);}));
    if(!has[f.mode].size&&has[b].size)setMode(b);
  }
  const scoped=()=>f.whole||f.sections.size>0;
  const step=(n,t,hint)=>h('div',{class:'bkh bkstep'},h('span',{},h('i',{},n),t),hint);
  /** ① 選範圍：冊別 → 章 → 單元。題數是所有題庫合計；大考題跨單元的，要用到的單元都勾選了才算進來。 */
  function drawScope(){
    if(!all.length){scope.replaceChildren();return;}
    const both=scopeUnits('unit').length&&scopeUnits('year').length,L=scopeUnits(f.mode),name=unitNames(),num=new Map(L.map(u=>[u,0])),cross=new Map(),inc=(m,u)=>m.set(u,(m.get(u)||0)+1);
    all.forEach(x=>{
      if(f.mode==='year'){if(bankIsExam(x))inc(num,bankUnit(x));}
      else if(x.units){const A=bankAlts(x);new Set(A.filter(a=>a.length===1).flat()).forEach(u=>inc(num,u));new Set(A.filter(a=>a.length>1).flat()).forEach(u=>inc(cross,u));}
      else if(!bankIsExam(x))inc(num,bankUnit(x));
    });
    const tree=new Map(),kept=scope.querySelector('.bktree'),top=kept?kept.scrollTop:0;
    L.forEach(u=>{const [c,p]=u.split('\u0001');if(!tree.has(c))tree.set(c,new Map());const m=tree.get(c);if(!m.has(p))m.set(p,[]);m.get(p).push(u);});
    const sum=h('span',{class:'hint',id:'bankScopeSum'}),syncs=[];
    const after=()=>{syncs.forEach(s=>s());sumUp();drawMounts();drawAuto();changedFilter();};
    const sumUp=()=>{sum.textContent=f.whole?'全部範圍':f.sections.size?'已選 '+f.sections.size+(f.mode==='year'?' 個年份':' 個單元'):'請先勾選';};
    /** 一個勾選框管 units 全部；勾了單元就不再是「全部範圍」。 */
    const box=(units,attrs)=>{
      const b=h('input',{type:'checkbox',...attrs,onchange:()=>{f.whole=false;units.forEach(u=>{if(b.checked)f.sections.add(u);else f.sections.delete(u);});after();}});
      const sync=()=>{const n=units.filter(u=>f.sections.has(u)).length;b.checked=n===units.length;b.indeterminate=n>0&&n<units.length;};sync();syncs.push(sync);return b;
    };
    const groups=[...tree].map(([c,m])=>{
      const units=[...m.values()].flat(),n=h('em',{}),sync=()=>{const k=units.filter(u=>f.sections.has(u)).length;n.textContent=k?'已選 '+k:'';};sync();syncs.push(sync);
      const open=scopeOpen.has(c)?scopeOpen.get(c):tree.size===1||units.some(u=>f.sections.has(u));
      return h('details',{class:'bkbook',open,'data-book':c,ontoggle:e=>scopeOpen.set(c,e.target.open)},h('summary',{},h('b',{},bankCourse(c)||'未分類'),n),
        [...m].map(([p,us])=>h('div',{class:'bkunit'},h('label',{},box(us),h('b',{},p||'未分類')),
          h('div',{class:'bkunits'},us.map(u=>h('label',{title:name.all(u)},box([u],{'data-unit':u.split('\u0001').join('|')}),h('span',{},name.text(u)),
            h('em',{title:cross.has(u)?'另有 '+cross.get(u)+' 題大考題還用到別的單元，要把用到的單元都勾選才會出現':''},num.get(u)+' 題'+(cross.has(u)?'＋跨單元 '+cross.get(u):''))))))));
    });
    const whole=h('input',{type:'checkbox',id:'bankWhole',onchange:()=>{f.whole=whole.checked;if(f.whole)f.sections.clear();after();}});syncs.push(()=>{whole.checked=f.whole;});whole.checked=f.whole;
    const mode=h('div',{class:'bkseg bkfull',id:'bankMode2',role:'group','aria-label':'選範圍的方式'},[['unit','依課本單元'],['year','依考試年份']].map(([v,n])=>h('button',{type:'button','data-scope':v,'aria-pressed':String(f.mode===v),onclick:()=>{setMode(v);drawScope();drawMounts();drawAuto();changedFilter();}},n)));
    const list=h('div',{class:'bktree'},h('label',{class:'bkwhole'},whole,h('span',{},f.mode==='year'?'全部年份':'全部範圍（不限單元）')),groups);
    scope.replaceChildren(step('1','選範圍',sum),both?mode:'',list);list.scrollTop=top;sumUp();
  }
  /** 單元的鍵 → 顯示的名稱：name(u) 是文字，name.tag(u) 是把冊別標出來的畫面，滑鼠停在上面會列出各家的名稱。 */
  function unitNames(){
    const m=bankUnitShort(all,x=>!f.off.has(bankOf(x))),of=u=>m.get(u)||{book:'',text:'未標示單元',all:''},name=u=>{const o=of(u);return (o.book?o.book+'　':'')+o.text;};
    name.tag=u=>{const o=of(u);return h('span',{class:'bkname',title:o.all},o.book?h('b',{},o.book):null,h('span',{},o.text));};
    name.text=u=>of(u).text;name.all=u=>of(u).all;
    return name;
  }
  /** 單元照範圍清單的順序排。 */
  const byScope=L=>{const at=new Map(scopeUnits(f.mode).map((u,i)=>[u,i]));return [...new Set(L)].sort((a,b)=>(at.has(a)?at.get(a):1e9)-(at.has(b)?at.get(b):1e9));};
  /** 「避開出過的題」的開關，和「出過的考卷」視窗的入口。 */
  function avoidBox(){
    const n=seenList().length,A=bankAvoid,used=BANK_HOST.used(),want={...f,levels:new Set(),types:new Set(),text:''};
    const hit=n?all.filter(x=>bankSeen.has(x.key)&&!used.has(x.id)&&bankMatch(x,want)).map(x=>bankSeen.get(x.key)):[],same=hit.filter(s=>s.same.length).length,kin=hit.filter(s=>!s.same.length&&s.kin.length).length;
    const keep=()=>{try{localStorage.setItem(SEEN_OPT,(A.on?'1':'0')+(A.kin?'1':'0'));}catch(e){}drawAuto();};
    const box=(id,k,t,c,off)=>{const i=h('input',{type:'checkbox',id,checked:A[k]&&!off,disabled:!!off,onchange:()=>{A[k]=i.checked;keep();}});return h('label',{},i,h('span',{},t),h('em',{},c?c+' 題':''));};
    const open=h('button',{type:'button',class:'btn small',id:'bankSeenOpen',onclick:()=>openSeen(()=>{bankSeen=seenMap(all);drawAuto();drawList();})},n?'出過的考卷（'+n+' 份）…':BANK_HOST.examIds?'加入以前的考卷…':'讀回備份…');
    return h('div',{class:'bkavoid'},n?[box('bankAvoid','on','避開出過的題',same),box('bankAvoidKin','kin','原題或改編題出過的，也避開',kin,!A.on)]:h('p',{class:'hint'},'考卷印出來以後會記下用過的題，下次自動挑題可以避開。'),open);
  }
  /* 常用設定（preset.js） */
  const bankName=k=>{const m=metas.find(m=>m.key===k)||(netMe?netMe.books.find(b=>b.key===k):null);return m?m.name||m.title:'';};
  let inUse={on:[],off:[]}; // 範圍裡有題目的題庫，勾選的和沒勾選的；drawMounts 更新
  /** 帶入一組常用設定，回傳現在少了哪些單元、題庫、出處；不能帶入時回傳 null。 */
  async function presetApply(p){
    const closed=netMe?netMe.books.filter(b=>!b.on&&p.banks.includes(b.title)):[];
    if(closed.length){await netChoose([...netMe.books.filter(b=>b.on),...closed]);if(!ov.isConnected)return null;}
    const has=new Set(scopeUnits(p.mode)),units=p.units.filter(u=>has.has(u)),keys=[...new Set(all.map(bankOf))],here=new Set(keys.map(bankName)),gone=p.banks.filter(n=>!here.has(n));
    if(!p.whole&&!units.length){say('沒有帶入「'+p.name+'」：現在的題庫沒有這些單元。'+(gone.length?'請先掛載：'+gone.join('、'):''),true);return null;}
    setMode(p.mode);f.whole=!!p.whole;f.sections.clear();if(!f.whole)units.forEach(u=>f.sections.add(u));
    f.variant=all.some(x=>x.variant)?p.variant||'':'';f.sources.clear();
    const src=new Set(all.flatMap(srcKeys));[...src].forEach(k=>src.add(srcCat(k)));const sources=p.sources||[];sources.forEach(k=>{if(src.has(k))f.sources.add(k);});
    // 存的時候沒有的題庫先不勾；存的題庫一份都不在時，就用現在有的
    f.off.clear();const fresh=[];
    if(gone.length<p.banks.length){const hit=new Set(all.filter(x=>bankMatch(x,{...f,levels:new Set(),types:new Set(),sources:new Set(),text:''})).map(bankOf));keys.forEach(k=>{const n=bankName(k);if(p.banks.includes(n))return;f.off.add(k);if(hit.has(k)&&!(p.skip||[]).includes(n))fresh.push(n);});}
    presetPlan(p);ratioSave();f.page=0;f.picked=false;draw();
    const lost={units:p.whole?[]:p.units.filter(u=>!has.has(u)),banks:gone,sources:sources.filter(k=>!src.has(k))},note=[];
    if(gone.length)note.push('這些題庫現在沒有掛載：'+gone.join('、')+(gone.length===p.banks.length?'，先用現在有的題庫':''));
    if(lost.units.length)note.push('有 '+lost.units.length+' 個單元在現在的題庫裡找不到');
    if(lost.sources.length)note.push(f.sources.size?'有 '+lost.sources.length+' 項出處在現在的題庫裡找不到':'存的出處在現在的題庫裡都找不到，所以變成不限出處');
    if(fresh.length)note.push('存這組以後才有的題庫沒有勾選，要用請自己勾：'+fresh.join('、'));
    say('已帶入「'+p.name+'」。'+(note.length?note.join('；')+'。':''),gone.length+lost.units.length+lost.sources.length>0);
    return lost;
  }
  /** 建議的名稱：只選一冊時是「三A 平面向量」這種，否則留空。 */
  const presetHint=()=>{
    if(f.whole||!f.sections.size||f.mode==='year')return '';
    const L=[...f.sections].map(u=>u.split('\u0001')),one=i=>new Set(L.map(a=>a[i])).size===1;
    return one(0)?bankCourse(L[0][0])+(one(1)?' '+L[0][1].replace(/^[\d\s.、]+/,''):''):'';
  };
  const drawPresets=presetBox(presets,{now:()=>scoped()&&all.length?presetNow(inUse):null,apply:presetApply,hint:presetHint,quick:()=>quick,say});
  let quick=null; // 現在的設定可以直接抽題時：{n 題數, run 抽題}
  function drawAuto(){quick=null;drawAutoBody();drawPresets();}
  function drawAutoBody(){
    if(!all.length){auto.replaceChildren();return;}
    if(!scoped()){auto.replaceChildren(step('4','自動挑題'),h('p',{class:'hint'},'選好範圍以後，就可以在這裡設定題數。'));return;}
    const pool=bankPool(all,f,BANK_HOST.used()),P=bankPlan;
    const avoid=avoidBox();
    if(!pool.length){auto.replaceChildren(step('4','自動挑題'),avoid,h('p',{class:'hint'},'勾選的題庫在這個範圍沒有'+(bankAvoid.on&&bankSeen.size?'還沒出過的':'')+(f.sources.size?'這些出處的':'')+'題目。'));return;}
    const go=h('button',{type:'button',class:'btn primary',id:'bankDraw',title:'抽出來先列在畫面上，看過再加入'}),direct=h('button',{type:'button',class:'btn',id:'bankDirect',title:'抽題後不看題目，直接放進'+BANK_HOST.doc},'不看題目，直接帶入'+BANK_HOST.doc);
    const {body,total,draw}=(P.on?autoPlan:autoGrid)(pool,()=>paint());
    const paint=()=>{const n=total();go.textContent=n?'抽 '+n+' 題來看':'抽題來看';go.disabled=direct.disabled=!n;quick=n?{n,run:()=>go.click()}:null;drawPresets();};
    go.onclick=()=>{
      const {got,note,goal}=draw();
      bankPicked.clear();got.forEach(x=>bankPicked.set(x.key,x));P.goal=goal||null;
      f.picked=true;f.page=0;drawFilters();drawList();drawFoot();
      say('抽到 '+got.length+' 題；不滿意可以按「換一題」，或再抽一次。'+note);
      toTop();
    };
    direct.onclick=()=>{const {got,note}=draw();put(got,note);};
    const mode=h('div',{class:'bkseg bkfull',id:'bankMode',role:'group','aria-label':'自動挑題的方式'},[[false,'直接填題數'],[true,'依比例分配']].map(([v,n])=>h('button',{type:'button','data-mode':v?'plan':'grid','aria-pressed':String(P.on===v),onclick:()=>{P.on=v;drawAuto();}},n)));
    auto.replaceChildren(step('4','自動挑題'),avoid,mode,...body,h('div',{class:'bkacts'},go,direct));
    paint();
  }
  /** 自動挑題兩種填法共用的「各單元的題數」：nodes 畫面、weight 單元比重、show(plan) 更新題數。 */
  function autoUnits(pool,paint){
    const P=bankPlan,name=unitNames(),list=byScope(pool.map(bankAt)),count=new Map(list.map(u=>[u,h('em',{})]));
    const how=h('div',{class:'bkseg bkfull',id:'bankSpread',role:'group','aria-label':'各單元的題數怎麼分'},[['even','平均'],['size','依題庫多寡'],['own','自己設比重']].map(([k,n])=>h('button',{type:'button','data-spread':k,'aria-pressed':String(P.units===k),onclick:()=>{P.units=k;drawAuto();}},n)));
    const own=u=>{const i=h('input',{type:'number',min:0,max:99,value:(P.own.has(u)?P.own.get(u):1)||'',placeholder:'0','aria-label':name(u)+'的比重',oninput:()=>{P.own.set(u,Math.max(0,Math.min(99,parseInt(i.value,10)||0)));paint();}});return h('div',{class:'bkcell'},i);};
    const units=h('div',{class:'bkrows bkspread',id:'bankPlanUnits'},list.map(u=>h('label',{},name.tag(u),P.units==='own'?own(u):null,count.get(u))));
    const few=h('p',{class:'hint',id:'bankFew'});
    return {nodes:[autoSub('各單元的題數',P.units==='own'?'比重 0＝不抽這個單元':'系統會從每個單元抽幾題'),how,units,few],
      weight:(u,n)=>P.units==='own'?(P.own.has(u)?P.own.get(u):1):P.units==='size'?n:1,
      show:plan=>{
        count.forEach((e,u)=>{const n=plan.units.get(u)||0;e.textContent=plan.n?n+' 題':'';e.classList.toggle('zero',!n);});
        few.textContent=P.units==='even'&&plan.n&&plan.n<list.length?'總共 '+plan.n+' 題，比單元數（'+list.length+' 個）少，所以有些單元是 0 題。':'';
      }};
  }
  const autoSub=(t,hint)=>h('div',{class:'bksub'},t,hint?h('span',{class:'hint'},hint):null);
  /** 題庫裡這種題型的名稱：只有一種寫法就照題庫的。 */
  const kindName=(pool,k)=>{const raw=[...new Set(pool.filter(x=>planKind(x)===k).map(x=>x.type))];return raw.length===1&&raw[0]?raw[0]:PLAN_KINDS[k];};
  /** 依比例分配：填各題型幾題，選難易度比例和單元怎麼分。 */
  function autoPlan(pool,changed){
    const P=bankPlan,part=autoUnits(pool,()=>paint()),weight=part.weight;
    let plan;
    const num=(v,max,on,attrs)=>{const i=h('input',{type:'number',min:0,max,value:v||'',placeholder:'0',...attrs,oninput:()=>{on(Math.max(0,Math.min(max,parseInt(i.value,10)||0)));paint();}});return i;};
    const kinds=Object.keys(PLAN_KINDS).filter(k=>pool.some(x=>planKind(x)===k)),typeRow=new Map();
    const types=h('div',{class:'bkrows',id:'bankPlanTypes'},kinds.map(k=>{
      const label=kindName(pool,k),most=new Set(pool.filter(x=>planKind(x)===k).map(bankFamily)).size;
      const i=num(P.types.get(k),most,n=>{if(n)P.types.set(k,n);else P.types.delete(k);},{'data-kind':k,'aria-label':label+'的題數，最多 '+most+' 題',onchange:()=>{i.value=P.types.get(k)||'';}});
      const box=h('div',{class:'bkcell'},i,h('span',{},'/ '+most));typeRow.set(k,box);
      return h('label',{},h('span',{},label),box);
    }));
    const preset=h('div',{class:'bkseg bkfull',id:'bankPreset',role:'group','aria-label':'難易度比例'},Object.entries(PLAN_PRESETS).map(([k,[n,r]])=>h('button',{type:'button','data-preset':k,onclick:()=>setRatio(r)},n)),
      h('button',{type:'button','data-preset':'own',onclick:()=>{if(P.mine)setRatio(P.mine);ratio[0].focus();ratio[0].select();}},'自己填'));
    const setRatio=r=>{P.ratio=r.slice();ratio.forEach((i,j)=>{i.value=r[j];});ratioSave();paint();},ratioSum=h('p',{class:'hint',id:'bankRatioSum',role:'status'});
    const isPreset=()=>Object.values(PLAN_PRESETS).some(([,r])=>r.join()===P.ratio.join());
    const lvCount=PLAN_LEVELS.map(()=>h('small',{})),ratio=PLAN_LEVELS.map((l,j)=>num(P.ratio[j],100,n=>{P.ratio[j]=n;if(ratioOk(P.ratio)&&!isPreset())P.mine=P.ratio.slice();ratioSave();},{'data-level':l,'aria-label':'難度'+l+'的比例'}));
    const levels=h('div',{class:'bkratio'},PLAN_LEVELS.map((l,j)=>h('label',{style:'--c:var(--bk-'+['easy','mid','hard'][j]+')'},h('b',{},l),h('div',{class:'bkcell'},ratio[j],h('span',{},'%')),lvCount[j])));
    const bar=h('div',{class:'bkbars','aria-hidden':'true'},['easy','mid','hard'].map(c=>h('i',{style:'background:var(--bk-'+c+')'})));
    const paint=()=>{
      plan=planMake(pool,{types:P.types,ratio:P.ratio,weight,seed:bankSeed});
      typeRow.forEach((b,k)=>b.classList.toggle('on',!!plan.want.get(k)));
      const sum=P.ratio.reduce((a,b)=>a+b,0);
      [...preset.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.preset==='own'?!isPreset():PLAN_PRESETS[b.dataset.preset][1].join()===P.ratio.join())));
      ratioSum.textContent=!sum?'三格都是 0，會平均分給易、中、難。':sum!==100?'合計 '+sum+'%，不是 100%；會照這個比例換算題數。':'';
      lvCount.forEach((e,j)=>{e.textContent=plan.n?plan.levels[j]+' 題':'';});
      [...bar.children].forEach((e,j)=>{e.style.flex=sum?String(P.ratio[j]):'1';});
      part.show(plan);
      changed();
    };
    const draw=()=>{
      const got=planDraw(plan),miss=[],short=PLAN_LEVELS.filter((l,j)=>got.filter(x=>planLevel(x)===j).length<plan.goal[j]);
      if(got.length<plan.n)miss.push('有 '+(plan.n-got.length)+' 題抽不到，因為同一道原題和它的改編只會抽一題。');
      if(short.length)miss.push('難度「'+short.join('、')+'」的題目不夠，改用其他難度補足。');
      return {got,note:miss.join(''),goal:{levels:plan.goal,units:[...plan.units.keys()].filter(u=>weight(u,1)>0)}};
    };
    return {body:[autoSub('題型與題數'),types,autoSub('難易度比例','可以直接改數字'),preset,bar,levels,ratioSum,...part.nodes],total:()=>{if(!plan)paint();return plan.n;},draw};
  }
  /** 直接填題數：每種題型的易、中、難各填幾題，再平均分到各單元。題目不夠的格子標出缺幾題，不拿別的題型或難度補。 */
  function autoGrid(pool,changed){
    const part=autoUnits(pool,()=>paint()),kinds=Object.keys(PLAN_KINDS).filter(k=>pool.some(x=>planKind(x)===k)),cols=[0,1,2].concat(pool.some(x=>planLevel(x)<0)?[-1]:[]);
    const lvName=l=>PLAN_LEVELS[l]||'未標示',boxes=new Map(),rowSum=new Map(),colSum=new Map(),keys=new Set();
    const cellName=k=>{const [t,l]=k.split('\u0001');return kindName(pool,t)+'「'+lvName(+l)+'」';};
    const list=L=>L.map(([k,n,m])=>cellName(k)+'要 '+n+' 題，只有 '+m+' 題，缺 '+(n-m)+' 題').join('；')+'。';
    let plan;
    const cell=(t,l)=>{
      const k=t+'\u0001'+l;keys.add(k);
      const of=h('span',{}),lack=h('small',{}),box=h('div',{class:'bkcell'}),i=h('input',{type:'number',min:0,max:99,value:bankWant.get(k)||'',placeholder:'0','data-cell':t+'|'+l,
        oninput:()=>{const n=Math.max(0,Math.min(99,parseInt(i.value,10)||0));if(n)bankWant.set(k,n);else bankWant.delete(k);paint();},onchange:()=>{i.value=bankWant.get(k)||'';}});
      box.append(i,of);boxes.set(k,{i,of,lack,box});return h('td',{},box,lack);
    };
    const sum=(m,k)=>{const e=h('td',{class:'sum'});m.set(k,e);return e;};
    const table=h('table',{class:'bktab',id:'bankGrid'},h('tr',{},h('th',{},'題型'),cols.map(l=>h('th',{class:l<0?'':'lv'+l},lvName(l))),h('th',{},'合計')),
      kinds.map(t=>h('tr',{},h('th',{},kindName(pool,t)),cols.map(l=>cell(t,l)),sum(rowSum,t))),h('tr',{class:'sum'},h('th',{},'合計'),cols.map(l=>sum(colSum,l)),sum(colSum,'all')));
    const warn=h('p',{class:'hint bklack',id:'bankLack',role:'status'});
    // 換了範圍或題庫以後，表上沒有的題型仍記著，但不算進來
    const asked=()=>[...bankWant].filter(([k,n])=>n&&keys.has(k));
    const paint=()=>{
      const A=asked(),add=f=>A.filter(([k])=>f(...k.split('\u0001'))).reduce((a,[,n])=>a+n,0)||'–';
      plan=planMake(pool,{cells:new Map(A),weight:part.weight,seed:bankSeed});
      boxes.forEach(({i,of,lack,box},k)=>{
        const n=bankWant.get(k)||0,m=plan.max(k),miss=Math.max(0,n-m);
        of.textContent='/ '+m;lack.textContent=miss?'缺 '+miss+' 題':'';box.classList.toggle('on',!!n&&!miss);box.classList.toggle('lack',!!miss);box.classList.toggle('none',!m&&!n);
        i.setAttribute('aria-label',cellName(k)+'的題數，題庫有 '+m+' 題'+(miss?'，缺 '+miss+' 題':''));
      });
      rowSum.forEach((e,t)=>{e.textContent=add(a=>a===t);});colSum.forEach((e,l)=>{e.textContent=add((_,b)=>l==='all'||b===String(l));});
      const L=A.map(([k,n])=>[k,n,plan.max(k)]).filter(([,n,m])=>n>m);
      warn.textContent=L.length?'題目不夠：'+list(L)+'可以改題數，或多選幾個單元。':'';
      part.show(plan);changed();
    };
    const draw=()=>{
      const got=planDraw(plan),num=k=>got.filter(x=>planCell(x)===k).length,A=asked(),L=A.map(([k,n])=>[k,n,num(k)]).filter(([,n,m])=>n>m),note=[];
      if(L.length)note.push('題目不夠：'+list(L)+'沒有用別的題型或難度補。');
      if(L.some(([k,n,m])=>m<Math.min(n,plan.max(k))))note.push('同一道原題和它的改編只會抽一題。');
      if([...plan.units].some(([u,n])=>got.filter(x=>bankUnit(x)===u).length!==n))note.push('有些單元沒有足夠的這類題目，各單元的題數和左邊列的不完全一樣。');
      return {got,note:note.join(''),goal:{levels:plan.goal,units:[...plan.units.keys()].filter(u=>part.weight(u,1)>0)}};
    };
    return {body:[autoSub('各題型的易、中、難題數','斜線後面是題庫有的題數'),table,warn,...part.nodes],total:()=>{if(!plan)paint();return plan.n;},draw};
  }
  /** 已選題目的分配表：各單元、各難度幾題。剛自動挑題過的話，也列出設定的題數和沒抽到的單元。 */
  function mixTable(L){
    const name=unitNames(),by=new Map(),kind=new Map(),sum=[0,0,0,0],g=bankPlan.goal;
    L.forEach(x=>{const l=planLevel(x),j=l<0?3:l;[[by,bankAt(x)],[kind,planKind(x)]].forEach(([m,k])=>{if(!m.has(k))m.set(k,[0,0,0,0]);m.get(k)[j]++;});sum[j]++;});
    const cols=[0,1,2].concat(sum[3]?[3]:[]),n=L.length,units=byScope(by.keys()),none=g?g.units.filter(u=>!by.has(u)).map(name):[];
    const row=(t,a,cls)=>h('tr',{class:cls||''},h('th',{},t),cols.map(j=>h('td',{},a[j]?String(a[j]):'–')),h('td',{},String(a.reduce((p,q)=>p+q,0))));
    return h('details',{id:'bankMixTable',class:'bkdist',open:true},h('summary',{},'題目分配'),h('table',{},
      h('tr',{},h('th',{},'單元'),cols.map(j=>h('th',{},PLAN_LEVELS[j]||'未標示')),h('th',{},'合計')),units.map(u=>row(name.tag(u),by.get(u))),row('合計',sum,'sum'),
      h('tr',{},h('th',{colspan:cols.length+2},'題型')),Object.keys(PLAN_KINDS).filter(k=>kind.has(k)).map(k=>row(kindName(L,k),kind.get(k))),
      h('tr',{class:'pct'},h('th',{},'比例'),cols.map(j=>h('td',{},Math.round(sum[j]/n*100)+'%')),h('td',{})),
      g?h('tr',{class:'pct'},h('th',{},'抽題時的設定'),cols.map(j=>h('td',{},j<3?g.levels[j]+' 題':'')),h('td',{})):null),
      none.length?h('p',{class:'hint'},'沒有抽到的單元：'+none.slice(0,8).join('、')+(none.length>8?' 等 '+none.length+' 個':'')):null);
  }
  // 換一題：先找同單元，沒有再找範圍裡的其他單元；同題型、同難度，而且不和其他已選的題目同一道原題（可以換成這一題自己的改編）
  function swap(x){
    const taken=new Set([...bankPicked.values()].filter(z=>z.key!==x.key).map(bankFamily)),L0=bankPool(all,f,BANK_HOST.used()).filter(z=>z.key!==x.key&&bankCell(z)===bankCell(x)),same=bankDraw(L0.filter(z=>bankAt(z)===bankAt(x)),1,taken)[0],y=same||bankDraw(L0,1,taken)[0];
    if(!y){say('這個範圍裡沒有其他'+x.type+(x.level?'、難度「'+x.level+'」':'')+'的題目可以換。',true);return;}
    const L=[...bankPicked.values()].map(z=>z.key===x.key?y:z);bankPicked.clear();L.forEach(z=>bankPicked.set(z.key,z));say(same?'已換一題。':'已換一題；同單元沒有其他題目，換成別的單元。');drawList();drawFoot();
  }
  function drawFilters(){
    if(!all.length){filters.replaceChildren();return;}
    const txt=h('input',{type:'text',id:'bankText',placeholder:'找題目、出處或題號',value:f.text,'aria-label':'找題目'});
    let t=0;txt.oninput=()=>{clearTimeout(t);t=setTimeout(async()=>{f.text=txt.value.trim();if(netMe&&f.text)try{await netSearch(f.text);}catch(e){await netFail(e);return;}changedFilter();},250);};
    const only=h('input',{type:'checkbox',id:'bankOnly',checked:f.picked,onchange:()=>{f.picked=only.checked;changedFilter();}});
    const sol=h('input',{type:'checkbox',id:'bankSol',checked:f.sol,onchange:()=>{f.sol=sol.checked;drawList();}});
    filters.replaceChildren(h('div',{class:'bkbar'},txt,h('label',{class:'bksw'},only,'只看已選'),h('label',{class:'bksw'},sol,'顯示答案與詳解')),
      h('div',{class:'bkbar'},chips('難度',order(uniq('level'),BANK_LEVELS),f.levels),chips('題型',order(uniq('type'),TYPES),f.types)));
  }
  function drawNet(){
    if(!netMe)return [];
    const on=netMe.books.filter(b=>b.on),me=h('div',{class:'bkmount',id:'bankNetMe'},h('span',{},h('b',{},'線上題庫'),h('small',{},'授權給 '+netMe.name+(netMe.expires?'，可用到 '+netMe.expires.split('-').map(Number).join('/'):'')+'。使用情形會記錄。')),
      h('button',{type:'button',class:'btn small','data-act':'logout',onclick:async()=>{await netLogout();await reload();say('已登出線上題庫。');}},'登出'));
    if(!netMe.books.length)return [me];
    if(picking||!all.length)return [me,netPicker(netChoose,all.length?()=>{picking=false;draw();}:null)];
    return [me,h('div',{class:'bkmount',id:'bankNetOn'},h('span',{},h('b',{},on.length?'已打開 '+on.length+' 份':'還沒有選題庫'),h('small',{},on.map(b=>b.pub+' '+b.vol+(b.extra?' '+b.extra:'')).join('、'))),h('button',{type:'button',class:'btn small','data-act':'choose',onclick:()=>{picking=true;draw();}},on.length?'換題庫':'選題庫'))];
  }
  function drawMounts(){
    const none=!metas.length&&!netMe,drop=h('div',{class:'bkdrop'},h('b',{},'把題庫檔拖進來'),h('p',{},'也可以從電腦選檔，或貼上雲端的分享連結（.json 或加密的 .exambank）'),NET_ON?h('p',{},h('button',{type:'button',class:'btn primary',id:'bankNetGo',disabled:!!netWait,onclick:()=>netOpen()},netWait?'正在連線上題庫…':netTok?'開線上題庫…':'用密碼開線上題庫…')):null,h('button',{type:'button',class:'btn primary',onclick:()=>file.click()},'選題庫檔…'),' ',h('button',{type:'button',class:'btn',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'));
    // 每個題庫在範圍裡有幾題
    const hit=new Map(),total=new Map(),inc=(m,k)=>m.set(k,(m.get(k)||0)+1),want={...f,off:new Set(),levels:new Set(),types:new Set(),sources:new Set(),text:''};
    all.forEach(x=>{const k=bankOf(x);inc(total,k);if(bankMatch(x,want))inc(hit,k);});
    const tools=m=>[m.shut?h('button',{type:'button',class:'btn small primary','data-act':'unlock',onclick:async()=>{if(await bankUnlock(m)){await reload();say('已打開「'+m.name+'」。');}}},'輸入密碼'):null,
      BANK_MAKER&&stored&&!m.locked?h('button',{type:'button',class:'btn small','data-act':'lock',title:'用密碼加密，另存成 .exambank 檔',onclick:async()=>{if(await bankEncrypt(m))say('已下載「'+m.name+'」的加密檔。');}},'加密另存'):null,
      h('button',{type:'button',class:'btn small','data-act':'unmount',title:'從這個瀏覽器移除這份題庫；已經加進'+BANK_HOST.doc+'的題目不受影響',onclick:async()=>{
        try{if(stored)await bankDb('readwrite',(a,b)=>{a.delete(m.key);b.delete(m.key);});}catch(e){say('卸載失敗，題庫還留在這個瀏覽器裡，請再試一次。',true);return;}
        bankForget(m.key);metas=metas.filter(x=>x.key!==m.key);await reload();say('已卸載「'+m.name+'」。');}},'卸載')];
    const row=(key,name,note,acts)=>{
      const n=hit.get(key)||0,t=total.get(key)||0,cb=t&&scoped()?h('input',{type:'checkbox','data-use':name,checked:n>0&&!f.off.has(key),disabled:!n,onchange:()=>{if(cb.checked)f.off.delete(key);else f.off.add(key);drawMounts();drawAuto();changedFilter();}}):null;
      return h('div',{class:'bkmount'+(cb&&cb.checked?' on':'')},h('label',{},cb,h('span',{},h('b',{},name),h('small',{},!t?note:scoped()?[h('strong',{},n.toLocaleString('zh-TW')+' 題'),'在範圍內，共 '+t.toLocaleString('zh-TW')+' 題'+note]:'共 '+t.toLocaleString('zh-TW')+' 題'+note))),acts);
    };
    const rows=[...metas.map(m=>[m.key,m.name,m.locked?m.shut?'已上鎖，共 '+m.count.toLocaleString('zh-TW')+' 題':'，加密題庫':'',tools(m)]),
      ...(netMe?netMe.books.filter(b=>b.on).map(b=>[b.key,b.title,'，線上題庫',null]):[])];
    inUse={on:rows.filter(([k])=>hit.get(k)&&!f.off.has(k)).map(r=>r[1]),off:rows.filter(([k])=>f.off.has(k)).map(r=>r[1])};
    const live=rows.filter(([k])=>!scoped()||hit.get(k)||!total.get(k)),out=rows.filter(r=>!live.includes(r)),pickable=live.filter(([k])=>hit.get(k)).map(([k])=>k),every=pickable.every(k=>!f.off.has(k));
    const flip=scoped()&&pickable.length>1?h('button',{type:'button',class:'btn small',id:'bankUseAll',onclick:()=>{pickable.forEach(k=>every?f.off.add(k):f.off.delete(k));drawMounts();drawAuto();changedFilter();}},every?'全部不選':'全選'):null;
    const vr=h('div',{class:'bkseg',id:'bankVariant',role:'group','aria-label':'原題或改編題'},[['','原題和改編'],['orig','只用原題'],['var','只用改編']].map(([v,n])=>h('button',{type:'button','data-variant':v,'aria-pressed':String(f.variant===v),onclick:()=>{f.variant=v;drawMounts();drawAuto();changedFilter();}},n)));
    const choosing=picking&&!!netMe;
    mounts.replaceChildren(...(none?[drop]:choosing||!all.length?[...drawNet(),...rows.map(r=>row(...r))]:[
      step('2','選題庫',flip||h('span',{class:'hint'},scoped()?'':'選好範圍後，會列出各有幾題')),...live.map(r=>row(...r)),
      out.length?h('details',{class:'bkout',open:mounts.outOpen,ontoggle:e=>{mounts.outOpen=e.target.open;}},h('summary',{},'另外 '+out.length+' 份題庫在這個範圍沒有題目'),out.map(r=>row(...r))):'',
      all.some(x=>x.variant)?vr:'',...drawNet()]));
    const bare=!all.length||(picking&&!!netMe); // 還沒有題目，或正在選冊
    filters.parentElement.hidden=stats.hidden=presets.hidden=scope.hidden=sources.hidden=auto.hidden=bare;panes.classList.toggle('empty',bare);setStat(0,all.length);drawSources();
  }
  /** ③ 選出處：課本、習作、講義、段考…，點開再選各家的細項。題數是範圍內、勾選的題庫合計；不選就是不限。 */
  function drawSources(){
    if(!all.length){sources.replaceChildren();return;}
    if(!scoped()){sources.replaceChildren(step('3','選出處'),h('p',{class:'hint'},'選好範圍以後，可以只選課本、習作、講義或段考的題目。'));return;}
    const S=f.sources,L=all.filter(x=>bankMatch(x,{...f,levels:new Set(),types:new Set(),sources:new Set(),text:''})),lost=L.filter(x=>x.noSrc).length,tree=srcTree(L,S);
    if(!tree.length){sources.replaceChildren(step('3','選出處'),h('p',{class:'hint'},lost?'線上題庫的網站還沒更新，目前不能依出處選題。':'勾選的題庫在這個範圍沒有題目。'));return;}
    const kept=sources.querySelector('.bktree'),top=kept?kept.scrollTop:0,syncs=[],sum=h('span',{class:'hint',id:'bankSrcSum'});
    const sync=()=>{syncs.forEach(s=>s());sum.textContent=S.size?'只用：'+srcText(S):'不選就是不限';};
    const after=()=>{sync();drawAuto();changedFilter();};
    const keysOf=c=>[...new Set(all.flatMap(srcKeys))].filter(k=>srcCat(k)===c);
    const box=(k,attrs,state)=>{const b=h('input',{type:'checkbox',...attrs,onchange:()=>{srcSet(S,k,b.checked,keysOf(srcCat(k+'\u0001')));after();}});syncs.push(()=>{const v=state();b.checked=v===true;b.indeterminate=v===null;});return b;};
    const any=h('input',{type:'checkbox',id:'bankSrcAny',onchange:()=>{S.clear();after();}});syncs.push(()=>{any.checked=!S.size;});
    const cats=tree.map(g=>h('details',{class:'bkbook bksrc',open:srcOpen.has(g.cat),'data-src':g.cat,ontoggle:e=>{if(e.target.open)srcOpen.add(g.cat);else srcOpen.delete(g.cat);}},
      h('summary',{},box(g.cat,{'aria-label':g.name+'，整類'},()=>S.has(g.cat)||([...S].some(k=>k.startsWith(g.cat+'\u0001'))?null:false)),h('b',{},g.name),h('em',{},g.n.toLocaleString('zh-TW')+' 題')),
      g.pubs.map(([p,items])=>h('div',{class:'bksrcp',role:'group','aria-label':p||g.name},p?h('b',{},p):null,h('div',{},items.map(([k,t,n])=>h('label',{class:n?'':'zero'},box(k,{'data-src-item':k.split('\u0001').join('|')},()=>S.has(k)||S.has(g.cat)),h('span',{},t),h('em',{},n.toLocaleString('zh-TW')))))))));
    const list=h('div',{class:'bktree'},h('label',{class:'bkwhole'},any,h('span',{},'不限出處')),cats);
    sources.replaceChildren(step('3','選出處'),sum,list,lost?h('p',{class:'hint'},'有 '+lost.toLocaleString('zh-TW')+' 題線上題庫的題目還查不到出處，選了出處就不會列出來。'):'');
    sync();list.scrollTop=top;
  }
  const scopeOpen=new Map(); // 範圍清單裡，老師打開或收起過的冊別
  const srcOpen=new Set(); // 出處清單裡打開的大類
  let drawNo=0;
  function drawList(){
    const no=++drawNo;
    if(!all.length){list.replaceChildren();return;}
    if(!f.picked&&!scoped()){setStat(1,0);list.replaceChildren(h('div',{class:'bkask'},h('b',{},'先選範圍'),h('p',{},'在左邊勾選章節，例如三A 的平面向量；接著選題庫，這裡就會列出範圍內的題目。')));return;}
    const hit=f.picked?[...bankPicked.values()]:all.filter(x=>bankMatch(x,f)),pages=Math.max(1,Math.ceil(hit.length/BANK_PAGE));f.page=Math.min(f.page,pages-1);
    setStat(1,f.picked?all.filter(x=>bankMatch(x,f)).length:hit.length);
    const used=BANK_HOST.used(),go=d=>()=>{f.page+=d;drawList();toTop();};
    const pager=()=>pages>1?h('span',{class:'addrow'},h('button',{type:'button',class:'btn small',disabled:f.page===0,onclick:go(-1)},'上一頁'),h('span',{class:'hint'},(f.page+1)+' / '+pages),h('button',{type:'button',class:'btn small',disabled:f.page>=pages-1,onclick:go(1)},'下一頁')):null;
    const show=hit.slice(f.page*BANK_PAGE,(f.page+1)*BANK_PAGE),wait=show.some(x=>x.stub);
    // 線上題庫：先拿這一頁的題目，拿到再畫；這段時間換了頁或條件就不畫
    if(wait)netFill(show).then(()=>{if(no===drawNo&&ov.isConnected)drawList();},e=>{if(no===drawNo&&ov.isConnected){if(e.why==='offline'||e.why==='error'){cards.replaceChildren(h('div',{class:'hint'},e.message+'　'),h('button',{type:'button',class:'btn small',onclick:()=>drawList()},'再試一次'));}else netFail(e);}});
    const cards=h('div',{class:'bkcards'},wait?h('div',{class:'hint'},'讀取題目中…'):show.map(x=>bankCard(x,used,drawFoot,f.picked?swap:null)));
    list.replaceChildren(f.picked&&hit.length?mixTable(hit):'',h('div',{class:'bkcount'},h('b',{id:'bankCount'},f.picked?'已選 '+hit.length+' 題':hit.length?'符合 '+hit.length+' 題':'沒有符合的題目，請放寬條件，或多勾選幾個題庫。'),pager()),cards,h('div',{class:'bkcount'},h('span',{}),pager()||''));
    BANK_HOST.typeset(cards);
  }
  function drawFoot(){
    const n=bankPicked.size,by=new Map();bankPicked.forEach(x=>by.set(x.type,(by.get(x.type)||0)+1));
    add.textContent='加入'+BANK_HOST.doc+(n?'（'+n+' 題）':'');add.disabled=!n;clear.hidden=!n;setStat(2,n);stats.children[2].classList.toggle('on',n>0);
    const L=order([...by.keys()],TYPES),color=t=>'--c:'+bankTypeColor(t);
    if(n)mix.replaceChildren(h('div',{class:'bkmix','aria-hidden':'true'},L.map(t=>h('i',{style:color(t)+';flex:'+by.get(t)}))),h('div',{class:'bkkey'},L.map(t=>h('span',{style:color(t)},(t||'未標示題型')+' '+by.get(t)))));
    else mix.replaceChildren(all.length?'還沒有選題目。勾選右邊的題目，或用左邊的自動挑題。':'');
  }
  function draw(){drawScope();drawMounts();drawAuto();drawFilters();drawList();drawFoot();}
  const back=netTok&&(!netMe||netWait)?netResume():null; // 這台電腦記住了登入
  if(back)back.catch(()=>{}); // 錯誤在下面處理
  drawFoot();say(back?NET_WAITING:'讀取中…');await reload();
  if(back)try{await back;await reload();}catch(e){await netFail(e);}
  if(['讀取中…',NET_WAITING].includes(msg.textContent))say('');
}
