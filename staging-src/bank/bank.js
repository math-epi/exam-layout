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
//   origin 原題的代號、duplicateOf 重複的那一題的代號：自動抽題用來避免同一份考卷抽到原題和它的改編
const BANK_DB='exam_bank',BANK_PAGE=20;
const BANK_TYPES={'單選題':'single','多選題':'multi','多重選擇題':'multi','是非題':'tf','填充題':'fill','選填題':'fill','混合題':'mixed','非選題':'calc','非選擇題':'calc','計算題':'calc','計算證明題':'calc','證明題':'calc','作圖題':'calc'};
const BANK_LEVELS=['易','中偏易','中','中偏難','難'],BANK_DIFFS=BANK_LEVELS; // 跟題目卡「難易度」選單的選項一致
const bankCache=new Map(); // 題庫 key → 題目陣列（關掉頁面就沒有了，下次再從 IndexedDB 讀）
const bankFilter={pubs:new Set(),sections:new Set(),levels:new Set(),types:new Set(),variant:'',text:'',page:0,sol:false,picked:false};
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

const bankTex=v=>bankParallel(bankStr(v));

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
    items.push({key:key+'/'+id,id,stem,locked:!!locked,publisher:bankStr(x.publisher),course:bankStr(x.course),chapter:bankStr(x.chapter),section:bankStr(x.section),unit:Array.isArray(x.unit)&&x.unit.length===3?bankStrs(x.unit):null,
      level:bankStr(x.level),type:bankStr(x.type),variant:parseInt(x.variant,10)||0,variantName:bankStr(x.variantName),family:bankStr(x.duplicateOf)||bankStr(x.origin)||id,source:bankStr(x.source),
      options:bankStrs(x.options).map(t=>bankParallel(t)),answer:bankTex(x.answer),solution:bankTex(x.solution),figures:bankPics(x.figure),solutionFigures:bankPics(x.solutionFigure),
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
const bankUnit=x=>{const [c,p,s]=x.unit||[x.course,x.chapter,x.section];return [c.replace(/乙版$/,''),p,(s.match(/^\d+-\d+/)||[s])[0]].join('\u0001');};
/** 章或單元的名稱；幾家名稱不同時並列，例如「3-3 平面向量的應用／面積與二階行列式」。 */
const bankUnitName=L=>[...new Set(L.map((s,i)=>i?s.replace(/^\d+(-\d+)?\s*/,''):s))].filter((s,i,a)=>!i||s!==a[0].replace(/^\d+(-\d+)?\s*/,'')).join('／');
/** 冊別的簡稱：數學(三)A → 三A、數學(一) → 第一冊、選修數學甲(上) → 甲上；其他照原來的名稱。 */
const bankCourse=c=>{const a=/^數學\((.)\)([AB]?)$/.exec(c),b=/^選修數學([甲乙])\((.)\)$/.exec(c);return a?(a[2]?a[1]+a[2]:'第'+a[1]+'冊'):b?b[1]+b[2]:c;};
/** 每個單元一個短名稱，前面標出冊別，例如「三A　3-1 平面向量的運算」。L 是全部題目，pubs 是選到的出版社；回傳 單元的鍵 → {book 冊別, text 名稱, all 各家名稱}。
 *  各家節名不同時，用節號和共同單元相同、題數最多的那一個；都不同就用共同單元的名稱。只有一家、
 *  而且這個單元合併了好幾節時，寫成「8-1 向量的表示法 等 5 節」。名稱重複的（例如學測改題的數A、數B 都有「115 年」）再加上章名。 */
function bankUnitShort(L,pubs){
  const m=new Map(),out=new Map(),same=new Map(),most=c=>[...c].sort((a,b)=>b[1]-a[1])[0][0];
  L.forEach(x=>{const u=bankUnit(x);if(!m.has(u))m.set(u,{all:new Map(),own:new Map(),pubs:new Set(),std:''});const g=m.get(u);
    if(x.unit&&/^\d+-\d+\s*\S/.test(x.unit[2]))g.std=x.unit[2];
    const on=!pubs.size||pubs.has(x.publisher);if(on)g.pubs.add(x.publisher);
    (on?[g.all,g.own]:[g.all]).forEach(c=>c.set(x.section,(c.get(x.section)||0)+1));});
  m.forEach((g,u)=>{
    const [c,p,no]=u.split('\u0001'),S=g.own.size?g.own:g.all,hit=new Map([...S].filter(([s])=>(s.match(/^\d+-\d+/)||[s])[0]===no));
    const first=[...S.keys()].sort((a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true}))[0];
    const text=(g.pubs.size===1&&S.size>1?first+' 等 '+S.size+' 節':hit.size?most(hit):S.size>1&&g.std||most(S))||'未標示單元';
    const o={book:bankCourse(c),text,all:bankUnitName([...g.all.keys()]),chapter:p.replace(/^\d+\s*/,'')},k=o.book+'\u0001'+text;
    out.set(u,o);same.set(k,(same.get(k)||[]).concat(o));
  });
  const dup=new Set([...same.values()].filter(G=>G.length>1).flat()),books=new Set([...dup].map(o=>o.book));
  out.forEach(o=>{if(o.chapter&&(dup.has(o)||books.has(o.book)&&!/^\d+-\d+/.test(o.text)))o.text=o.chapter+'　'+o.text;});
  return out;
}
function bankMatch(x,f){
  return (!f.pubs.size||f.pubs.has(x.publisher))&&(!f.sections.size||f.sections.has(bankUnit(x)))
    &&(!f.levels.size||f.levels.has(x.level))&&(!f.types.size||f.types.has(x.type))
    &&(!f.variant||(f.variant==='orig')===(x.variant===0))
    &&(!f.text||(x.net?netHit(x,f.text):f.text.toLowerCase().split(/\s+/).filter(Boolean).every(t=>(x.stem+' '+x.options.join(' ')+' '+x.source+' '+x.id).replaceAll(BANK_PAR,'//').replace(/\\npar(?![a-zA-Z]) ?/g,'∦').toLowerCase().includes(t))));
}

/* ── 自動抽題 ── */
const bankCell=x=>x.type+'\u0001'+x.level;
const bankOwnFamily=x=>x.key.slice(0,x.key.indexOf('/'))+'/'+x.family;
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
/** 可以抽的題目：符合範圍，而且不在考卷裡。 */
function bankPool(all,f,used){return all.filter(x=>!used.has(x.id)&&bankMatch(x,{...f,levels:new Set(),types:new Set(),text:''}));}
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
function bankCard(x,used,onPick,onSwap){
  const inExam=used.has(x.id);
  const cb=h('input',{type:'checkbox',class:'bkpick',checked:bankPicked.has(x.key),disabled:inExam,'aria-label':'選這一題','data-bank':x.id,onchange:()=>{if(cb.checked)bankPicked.set(x.key,x);else bankPicked.delete(x.key);onPick();}});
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
  const meta=h('div',{class:'bkmeta'},h('span',{class:'bktype',style:bankTypeStyle(x.type)},x.type||'未標示題型'),bankLevelEl(x.level),
    [bankFilter.manyPubs?x.publisher:'',x.section,x.source,x.variant?x.variantName||'改編':''].filter(Boolean).map(t=>h('span',{},t)),x.twins&&x.twins.length?h('span',{class:'bktwin',title:'自動抽題時，這幾家的同一題只會抽一題'},x.twins.join('、')+'也有這一題'):null,inExam?h('span',{class:'bkin'},'已在'+BANK_HOST.doc+'裡'):null,
    onSwap?h('button',{type:'button',class:'btn small','data-act':'swap',title:'換成同單元、同題型、同難度的另一題',onclick:()=>onSwap(x)},'換一題'):null);
  // 點卡片任何地方都能勾選；正在選取文字、或點到按鈕時不算
  return h('div',{class:'bkcard'+(inExam?' used':''),onclick:e=>{if(inExam||e.target.closest('button,input,a')||String(getSelection()))return;cb.click();}},cb,h('div',{style:'min-width:0'},meta,body));
}

async function openBankDlg(){
  if(document.getElementById('bankDlg'))return;
  const f=bankFilter,all=[];let metas=[],stored=true;
  const mounts=h('div',{id:'bankMounts'}),scope=h('div',{id:'bankScope'}),auto=h('div',{id:'bankAuto'}),filters=h('div',{id:'bankFilters'}),list=h('div',{id:'bankList'}),msg=h('div',{id:'bankMsg',role:'status'}),mix=h('div',{id:'bankMix'});
  const stat=(id,label)=>h('div',{id},h('dt',{},label),h('dd',{},'0')),stats=h('dl',{class:'bkstats'},stat('bankStAll','題庫'),stat('bankStHit','符合'),stat('bankStPick','已選')),setStat=(i,n)=>{stats.children[i].lastChild.textContent=n.toLocaleString('zh-TW');};
  const panes=h('div',{class:'bkpanes'},h('div',{class:'bkpane bkside'},mounts,scope,auto),h('div',{class:'bkpane bkmain'},filters,list));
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
  const say=(t,bad)=>{msg.textContent=t;msg.classList.toggle('bad',!!bad);};

  /* 線上題庫 */
  let picking=false; // 正在選冊：中間只顯示選冊表
  const netOpen=async()=>{if(await netLogin()){picking=!!netMe&&netMe.books.length>0&&!netMe.books.some(b=>b.on);await reload();say(netMe&&netMe.books.length?'已登入線上題庫。':'這個帳號目前沒有可以用的題庫，請向題庫管理者詢問。',!(netMe&&netMe.books.length));}};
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
    all.length=0;const broken=[];
    for(const m of metas){try{const L=await bankItems(m.key);m.shut=!L;for(const x of L||[])all.push(x);}catch(e){broken.push(m.name);}}
    if(netMe&&f.text&&netHits.text!==f.text)try{await netSearch(f.text);}catch(e){} // 換了題庫，重新找一次
    if(netMe)for(const b of netMe.books)if(b.on)for(const x of b.items)all.push(x);
    if(broken.length)say('這些題庫讀不出來，請卸載後重新選檔：'+broken.join('、'),true);
    // 換了題庫以後，已經不存在的條件要清掉，否則會一題都篩不到
    {const units=new Set(all.map(bankUnit));[...f.sections].forEach(u=>{if(!units.has(u))f.sections.delete(u);});}
    bankLink(all);f.manyPubs=uniq('publisher').length>1;
    [['pubs','publisher'],['levels','level'],['types','type']].forEach(([k,p])=>[...f[k]].forEach(v=>{if(!all.some(x=>x[p]===v))f[k].delete(v);}));
    if(!all.some(x=>x.variant))f.variant='';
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
  function drawScope(){
    if(!all.length){scope.replaceChildren();return;}
    const tree=new Map(),names=new Map(),pubs=uniq('publisher');
    const name=(k,v)=>{if(!names.has(k))names.set(k,new Set());names.get(k).add(v);},chap=u=>u.slice(0,u.lastIndexOf('\u0001'));
    all.filter(x=>!f.pubs.size||f.pubs.has(x.publisher)).forEach(x=>{const u=bankUnit(x),c=chap(u);name(u,x.section);name(c,x.chapter);if(!tree.has(c))tree.set(c,new Map());const m=tree.get(c);m.set(u,(m.get(u)||0)+1);});
    const sum=h('span',{class:'hint',id:'bankScopeSum'});
    const after=()=>{sum.textContent=f.sections.size?'已選 '+f.sections.size+' 個單元':'沒有勾選＝全部單元';drawAuto();changedFilter();};
    const most=Math.max(...[...tree.values()].flatMap(m=>[...m.values()]));
    const groups=[...tree].map(([c,m])=>{
      const units=[...m.keys()],head=h('input',{type:'checkbox'}),subs=units.map(u=>h('input',{type:'checkbox',checked:f.sections.has(u),'data-unit':[...names.get(u)][0],onchange:e=>{if(e.target.checked)f.sections.add(u);else f.sections.delete(u);sync();after();}}));
      const sync=()=>{const n=subs.filter(b=>b.checked).length;head.checked=n===subs.length;head.indeterminate=n>0&&n<subs.length;};sync();
      head.onchange=()=>{subs.forEach((b,i)=>{b.checked=head.checked;if(b.checked)f.sections.add(units[i]);else f.sections.delete(units[i]);});sync();after();};
      return h('div',{class:'bkunit'},h('label',{},head,h('b',{},[c.split('\u0001')[0],bankUnitName([...names.get(c)])].filter(Boolean).join('　')||'未分類')),
        h('div',{class:'bkunits'},units.map((u,i)=>h('label',{},subs[i],h('span',{},bankUnitName([...names.get(u)])||'未標示單元'),h('em',{},m.get(u)+' 題'),h('i',{'aria-hidden':'true',style:'--w:'+Math.round(m.get(u)/most*100)+'%'})))));
    });
    const vr=h('div',{class:'bkseg',id:'bankVariant',role:'group','aria-label':'原題或改編題'},[['','原題和改編'],['orig','只用原題'],['var','只用改編']].map(([v,n])=>h('button',{type:'button','data-variant':v,'aria-pressed':String(f.variant===v),onclick:()=>{f.variant=v;[...vr.children].forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.variant===v)));drawAuto();changedFilter();}},n)));
    // 換出版社以後單元清單會變，沒有列出來的單元要取消勾選，否則會篩不到題目
    const pub=h('div',{class:'bkseg',id:'bankPubs',role:'group','aria-label':'出版社'},pubs.map(v=>h('button',{type:'button','data-pub':v,'aria-pressed':String(f.pubs.has(v)),onclick:()=>{
      if(f.pubs.has(v))f.pubs.delete(v);else f.pubs.add(v);
      const units=new Set(all.filter(x=>!f.pubs.size||f.pubs.has(x.publisher)).map(bankUnit));[...f.sections].forEach(u=>{if(!units.has(u))f.sections.delete(u);});
      drawScope();drawAuto();changedFilter();}},v||'未標示')));
    scope.replaceChildren(pubs.length>1?h('div',{class:'bkpubs'},h('div',{class:'bkh'},'出版社',h('span',{class:'hint'},'沒有選＝全部')),pub):'',h('div',{class:'bkh'},'範圍',sum),h('div',{class:'bktree'},groups),all.some(x=>x.variant)?vr:'');
    sum.textContent=f.sections.size?'已選 '+f.sections.size+' 個單元':'沒有勾選＝全部單元';
  }
  /** 單元的鍵 → 顯示的名稱：name(u) 是文字，name.tag(u) 是把冊別標出來的畫面，滑鼠停在上面會列出各家的名稱。 */
  function unitNames(){
    const m=bankUnitShort(all,f.pubs),of=u=>m.get(u)||{book:'',text:'未標示單元',all:''},name=u=>{const o=of(u);return (o.book?o.book+'　':'')+o.text;};
    name.tag=u=>{const o=of(u);return h('span',{class:'bkname',title:o.all},o.book?h('b',{},o.book):null,h('span',{},o.text));};
    return name;
  }
  function drawAuto(){
    if(!all.length){auto.replaceChildren();return;}
    const pool=bankPool(all,f,BANK_HOST.used()),P=bankPlan;
    const go=h('button',{type:'button',class:'btn primary',id:'bankDraw',title:'抽出來先列在畫面上，看過再加入'}),direct=h('button',{type:'button',class:'btn',id:'bankDirect',title:'抽題後不看題目，直接放進'+BANK_HOST.doc},'不看題目，直接帶入'+BANK_HOST.doc);
    const {body,total,draw}=(P.on?autoPlan:autoGrid)(pool,()=>paint());
    const paint=()=>{const n=total();go.textContent=n?'抽 '+n+' 題來看':'抽題來看';go.disabled=direct.disabled=!n;};
    go.onclick=()=>{
      const {got,note,goal}=draw();
      bankPicked.clear();got.forEach(x=>bankPicked.set(x.key,x));P.goal=goal||null;
      f.picked=true;f.page=0;drawFilters();drawList();drawFoot();
      say('抽到 '+got.length+' 題；不滿意可以按「換一題」，或再抽一次。'+note);
      toTop();
    };
    direct.onclick=()=>{const {got,note}=draw();put(got,note);};
    const mode=h('div',{class:'bkseg bkfull',id:'bankMode',role:'group','aria-label':'自動挑題的方式'},[[false,'直接填題數'],[true,'依比例分配']].map(([v,n])=>h('button',{type:'button','data-mode':v?'plan':'grid','aria-pressed':String(P.on===v),onclick:()=>{P.on=v;drawAuto();}},n)));
    auto.replaceChildren(h('div',{class:'bkh'},'自動挑題'),mode,...body,h('div',{class:'bkacts'},go,direct));
    paint();
  }
  /** 自動挑題兩種填法共用的「各單元的題數」：nodes 畫面、weight 單元比重、show(plan) 更新題數。 */
  function autoUnits(pool,paint){
    const P=bankPlan,name=unitNames(),list=[...new Set(pool.map(bankUnit))],count=new Map(list.map(u=>[u,h('em',{})]));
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
    // 換了範圍或出版社以後，表上沒有的題型仍記著，但不算進來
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
    L.forEach(x=>{const l=planLevel(x),j=l<0?3:l;[[by,bankUnit(x)],[kind,planKind(x)]].forEach(([m,k])=>{if(!m.has(k))m.set(k,[0,0,0,0]);m.get(k)[j]++;});sum[j]++;});
    const cols=[0,1,2].concat(sum[3]?[3]:[]),n=L.length,units=[...new Set(all.map(bankUnit))].filter(u=>by.has(u)),none=g?g.units.filter(u=>!by.has(u)).map(name):[];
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
    const taken=new Set([...bankPicked.values()].filter(z=>z.key!==x.key).map(bankFamily)),L0=bankPool(all,f,BANK_HOST.used()).filter(z=>z.key!==x.key&&bankCell(z)===bankCell(x)),same=bankDraw(L0.filter(z=>bankUnit(z)===bankUnit(x)),1,taken)[0],y=same||bankDraw(L0,1,taken)[0];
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
    mounts.replaceChildren(...drawNet(),...(metas.length?metas.map(m=>h('div',{class:'bkmount'},h('span',{},h('b',{},m.name),h('small',{},m.count.toLocaleString('zh-TW')+' 題'+(m.locked?m.shut?'，已上鎖':'，加密題庫':''))),
      m.shut?h('button',{type:'button',class:'btn small primary','data-act':'unlock',onclick:async()=>{if(await bankUnlock(m)){await reload();say('已打開「'+m.name+'」。');}}},'輸入密碼'):null,
      BANK_MAKER&&stored&&!m.locked?h('button',{type:'button',class:'btn small','data-act':'lock',title:'用密碼加密，另存成 .exambank 檔',onclick:async()=>{if(await bankEncrypt(m))say('已下載「'+m.name+'」的加密檔。');}},'加密另存'):null,
      h('button',{type:'button',class:'btn small','data-act':'unmount',title:'從這個瀏覽器移除這份題庫；已經加進'+BANK_HOST.doc+'的題目不受影響',onclick:async()=>{
        try{if(stored)await bankDb('readwrite',(a,b)=>{a.delete(m.key);b.delete(m.key);});}catch(e){say('卸載失敗，題庫還留在這個瀏覽器裡，請再試一次。',true);return;}
        bankForget(m.key);metas=metas.filter(x=>x.key!==m.key);await reload();say('已卸載「'+m.name+'」。');}},'卸載')))
      :netMe?[]:[h('div',{class:'bkdrop'},h('b',{},'把題庫檔拖進來'),h('p',{},'也可以從電腦選檔，或貼上雲端的分享連結（.json 或加密的 .exambank）'),NET_ON?h('p',{},h('button',{type:'button',class:'btn primary',onclick:()=>netOpen()},'用密碼開線上題庫…')):null,h('button',{type:'button',class:'btn primary',onclick:()=>file.click()},'選題庫檔…'),' ',h('button',{type:'button',class:'btn',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'))]));
    const bare=!all.length||(picking&&!!netMe); // 還沒有題目，或正在選冊
    filters.parentElement.hidden=stats.hidden=scope.hidden=auto.hidden=bare;panes.classList.toggle('empty',bare);setStat(0,all.length);
  }
  let drawNo=0;
  function drawList(){
    const no=++drawNo;
    if(!all.length){list.replaceChildren();return;}
    const hit=f.picked?[...bankPicked.values()]:all.filter(x=>bankMatch(x,f)),pages=Math.max(1,Math.ceil(hit.length/BANK_PAGE));f.page=Math.min(f.page,pages-1);
    setStat(1,f.picked?all.filter(x=>bankMatch(x,f)).length:hit.length);
    const used=BANK_HOST.used(),go=d=>()=>{f.page+=d;drawList();toTop();};
    const pager=()=>pages>1?h('span',{class:'addrow'},h('button',{type:'button',class:'btn small',disabled:f.page===0,onclick:go(-1)},'上一頁'),h('span',{class:'hint'},(f.page+1)+' / '+pages),h('button',{type:'button',class:'btn small',disabled:f.page>=pages-1,onclick:go(1)},'下一頁')):null;
    const show=hit.slice(f.page*BANK_PAGE,(f.page+1)*BANK_PAGE),wait=show.some(x=>x.stub);
    // 線上題庫：先拿這一頁的題目，拿到再畫；這段時間換了頁或條件就不畫
    if(wait)netFill(show).then(()=>{if(no===drawNo&&ov.isConnected)drawList();},e=>{if(no===drawNo&&ov.isConnected){if(e.why==='offline'||e.why==='error'){cards.replaceChildren(h('div',{class:'hint'},e.message+'　'),h('button',{type:'button',class:'btn small',onclick:()=>drawList()},'再試一次'));}else netFail(e);}});
    const cards=h('div',{class:'bkcards'},wait?h('div',{class:'hint'},'讀取題目中…'):show.map(x=>bankCard(x,used,drawFoot,f.picked?swap:null)));
    list.replaceChildren(f.picked&&hit.length?mixTable(hit):'',h('div',{class:'bkcount'},h('b',{id:'bankCount'},f.picked?'已選 '+hit.length+' 題':hit.length?'符合 '+hit.length+' 題':'沒有符合的題目，請放寬條件。'),pager()),cards,h('div',{class:'bkcount'},h('span',{}),pager()||''));
    BANK_HOST.typeset(cards);
  }
  function drawFoot(){
    const n=bankPicked.size,by=new Map();bankPicked.forEach(x=>by.set(x.type,(by.get(x.type)||0)+1));
    add.textContent='加入'+BANK_HOST.doc+(n?'（'+n+' 題）':'');add.disabled=!n;clear.hidden=!n;setStat(2,n);stats.children[2].classList.toggle('on',n>0);
    const L=order([...by.keys()],TYPES),color=t=>'--c:'+bankTypeColor(t);
    if(n)mix.replaceChildren(h('div',{class:'bkmix','aria-hidden':'true'},L.map(t=>h('i',{style:color(t)+';flex:'+by.get(t)}))),h('div',{class:'bkkey'},L.map(t=>h('span',{style:color(t)},(t||'未標示題型')+' '+by.get(t)))));
    else mix.replaceChildren(all.length?'還沒有選題目。勾選右邊的題目，或用左邊的自動挑題。':'');
  }
  function draw(){drawMounts();drawScope();drawAuto();drawFilters();drawList();drawFoot();}
  drawFoot();say('讀取中…');await reload();
  if(netTok&&!netMe)try{await netLoad();await reload();}catch(e){await netFail(e);}
  if(msg.textContent==='讀取中…')say('');
}
