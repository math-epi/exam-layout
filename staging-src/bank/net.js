// © math.epi
/* ── 線上題庫：題目放在 mathedu.tw（外掛 server/mathedu-bank），老師用密碼登入，這裡只拿目錄和目前要看的題目。
   題目內容只放在記憶體，不存進瀏覽器；帳號能不能用、能用哪些題庫，每次都由伺服器判斷。 ── */
const NET_OPEN=false; // 開放給所有老師時改成 true；之前只有網址加 ?banktest 才看得到按鈕
const NET_ON=NET_OPEN||new URLSearchParams(location.search).has('banktest');
const NET_KEY='exam_bank_net',NET_PICK='exam_bank_net_books',NET_MAX=50; // 一次最多拿幾題，伺服器也有同樣限制
const NET_URL=(location.hostname==='localhost'&&localStorage.getItem('exam_bank_net_url'))||'https://mathedu.tw/wp-json/mathedu-bank/v1/call'; // 本機測試可以改用測試用的 WordPress
const NET_NOTE='輸入提供題庫的人給你的密碼。使用時會記錄帳號、時間、題庫、題數、裝置代號、瀏覽器和網路位址，供提供題庫的人查看。';
const NET_WHY={none:'密碼不對，請再確認一次',off:'這個密碼已經停用，請向提供題庫的人詢問',many:'這個密碼用過的裝置太多，已經自動暫停，請向提供題庫的人詢問',expired:'這個密碼已經過了使用期限，請向提供題庫的人詢問',closed:'線上題庫還沒有開放',slow:'試太多次了，請過 10 分鐘再試',login:'登入已經失效，請重新輸入密碼',book:'有題庫已經停用或更新，請重新選題',error:'線上題庫暫時有問題，請稍後再試',offline:'連不到線上題庫，請確認網路後再試一次'};
let netMe=null,netHits={text:'',set:new Set()}; // netMe＝{name,expires,books:[{id,key,title,count,on,items}]}

const netGet=(s,k)=>{try{return s.getItem(k)||'';}catch(e){return '';}};
const netPut=(s,k,v)=>{try{if(v)s.setItem(k,v);else s.removeItem(k);}catch(e){}};
let netTok=NET_ON?netGet(sessionStorage,NET_KEY)||netGet(localStorage,NET_KEY):'';
function netUA(){
  const u=navigator.userAgent,f=L=>(L.find(x=>x[0].test(u))||[0,'other'])[1];
  return f([[/Edg/,'Edge'],[/OPR/,'Opera'],[/Firefox|FxiOS/,'Firefox'],[/Chrome|CriOS/,'Chrome'],[/Safari/,'Safari']])+'/'+f([[/iPhone|iPad/,'iOS'],[/Android/,'Android'],[/Windows/,'Windows'],[/CrOS/,'ChromeOS'],[/Mac/,'macOS'],[/Linux/,'Linux']]);
}
/** 這個瀏覽器的隨機代號：伺服器用來計算一個帳號在幾台裝置上用過。 */
let netDevId='';
function netDevice(){
  const K='exam_bank_device';
  if(!netDevId){netDevId=netGet(localStorage,K)||[...crypto.getRandomValues(new Uint8Array(4))].map(b=>b.toString(16).padStart(2,'0')).join('');netPut(localStorage,K,netDevId);}
  return netDevId;
}
/** 呼叫伺服器；失敗時丟出的錯誤有 why。帳號不能用了就登出，已經讀進來的題目一起清掉。 */
async function netCall(q){
  let d;
  // 用 text/plain 送，不會觸發跨網域的預先詢問
  try{d=await (await fetch(NET_URL,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...q,token:netTok,dev:netDevice(),ua:netUA()}),signal:AbortSignal.timeout(30000)})).json();}
  catch(e){d={ok:false,why:'offline'};}
  if(d&&d.ok===true)return d;
  const why=d&&NET_WHY[d.why]?d.why:'error';
  if(['off','many','expired','closed','login'].includes(why))netForget();
  throw Object.assign(new Error(NET_WHY[why]),{why});
}
function netForget(){
  if(netMe)netMe.books.forEach(b=>bankForget(b.key));
  netMe=null;netTok='';netHits={text:'',set:new Set()};netPut(sessionStorage,NET_KEY,'');netPut(localStorage,NET_KEY,'');
}
/** 問密碼並登入；按取消回傳 false。 */
async function netLogin(){
  let rule='';try{rule=(await netCall({op:'notice'})).text;}catch(e){} // 提醒文字由題庫主人在網站後台設定
  return lockAsk({title:'開啟線上題庫',note:[rule?h('b',{id:'netRule',style:'display:block;margin:4px 0 6px;color:var(--ink)'},rule):null,NET_NOTE],ok:'登入',remember:true,run:async(pass,keep)=>{
    const d=await netCall({op:'login',pass:pass.trim(),keep});
    netForget();netTok=d.token;netPut(keep?localStorage:sessionStorage,NET_KEY,d.token);
    await netLoad();
  }});
}
async function netLogout(){try{await netCall({op:'logout'});}catch(e){}netForget();}
/** 讀取帳號資料和可用的題庫。上次勾選的題庫會自動打開；第一次用而且不超過 3 份就全部打開。 */
async function netLoad(){
  const d=await netCall({op:'books'}),old=netMe?netMe.books:[],saved=netGet(localStorage,NET_PICK),pick=saved?saved.split('\n'):null;
  old.forEach(b=>{if(!d.books.some(x=>x.id===b.id))bankForget(b.key);});
  netMe={name:d.name,expires:d.expires,books:d.books.map(b=>old.find(o=>o.id===b.id)||{...b,key:'n'+b.id,on:false,items:null})};
  for(const b of netMe.books)if(!b.on&&(pick?pick.includes(b.title):netMe.books.length<=3))await netBook(b,true);
}
/** 打開或收起一份題庫。打開時只下載目錄（單元、題型、難度），沒有題目內容。 */
async function netBook(b,on){
  if(on&&!b.items)b.items=(await netCall({op:'index',book:b.id})).rows.map(([hash,id,course,chapter,section,unit,level,type,variant,publisher,family,sig])=>({key:b.key+'/'+id,net:b.id+'/'+hash,stub:true,id,stem:'',locked:true,publisher,course,chapter,section,unit,level,type,variant,variantName:'',family,sig,source:'',options:[],answer:'',solution:'',figures:[],solutionFigures:[],optionFigures:[],table:null}));
  b.on=on;netHits.text='';if(!on)bankForget(b.key);
}
const netSave=()=>netPut(localStorage,NET_PICK,netMe.books.filter(b=>b.on).map(b=>b.title).join('\n')||'\n');
/** 補上題目內容，只拿 L 裡還沒讀過的。 */
async function netFill(L){
  const need=L.filter(x=>x.stub);
  for(let i=0;i<need.length;i+=NET_MAX){
    const part=need.slice(i,i+NET_MAX),d=await netCall({op:'get',items:part.map(x=>x.net)});
    part.forEach(x=>{
      const raw=d.items[x.net];if(!raw)return;
      const y=bankParse(JSON.stringify({type:'exam-bank',v:1,items:[raw]}),x.key.slice(0,x.key.indexOf('/')),true).items[0];
      Object.assign(x,y,{key:x.key,family:x.family,stub:false});
    });
  }
  if(need.some(x=>x.stub))throw Object.assign(new Error(NET_WHY.book),{why:'book'});
}
/** 文字搜尋由伺服器找，只回傳符合的題目代號。 */
async function netSearch(text){
  if(!text||!netMe)return;
  const books=netMe.books.filter(b=>b.on).map(b=>b.id),d=books.length?await netCall({op:'search',text,books}):{items:[]};
  netHits={text,set:new Set(d.items)};
}
const netHit=(x,text)=>netHits.text===text&&netHits.set.has(x.net);
