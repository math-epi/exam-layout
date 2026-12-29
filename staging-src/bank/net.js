// © math.epi
/* ── 線上題庫：題目放在 mathedu.tw（外掛 server/mathedu-bank），老師登入後，這裡只拿目錄和目前要看的題目。
   題目內容只放在記憶體，不存進瀏覽器；帳號能不能用、能用哪些題庫，每次都由伺服器判斷。 ── */
const NET_OPEN=true; // 改成 false 就收起登入按鈕，只有網址加 ?banktest 才看得到
const NET_ON=NET_OPEN||new URLSearchParams(location.search).has('banktest');
const NET_KEY='exam_bank_net',NET_PICK='exam_bank_net_books',NET_MAX=50; // 一次最多拿幾題，伺服器也有同樣限制
const NET_URL=(location.hostname==='localhost'&&localStorage.getItem('exam_bank_net_url'))||'https://mathedu.tw/wp-json/mathedu-bank/v1/call'; // 本機測試可以改用測試用的 WordPress
const NET_NOTE='為了保護題庫版權，系統會保留使用紀錄，包含帳號、時間、題庫、題數、裝置、瀏覽器和網路位址。';
const NET_WHY={none:'email 或密碼不對，請再確認一次',off:'這個帳號已經停用，請向題庫管理者詢問',many:'這個帳號用過的裝置太多，已經自動暫停，請向題庫管理者詢問',expired:'這個帳號已經過了使用期限，請向題庫管理者詢問',closed:'線上題庫還沒有開放',slow:'試太多次了，請過 15 分鐘再試。忘記密碼的話，可以按「忘記密碼？」重新設定',login:'登入已經失效，請重新登入',book:'有題庫已經停用或更新，請重新選題',email:'email 的格式不對，請再確認一次',error:'線上題庫暫時有問題，請稍後再試',offline:'連不到線上題庫，請確認網路後再試一次'};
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
  const tok=netTok;let d;
  // 用 text/plain 送，不會觸發跨網域的預先詢問
  try{d=await (await fetch(NET_URL,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...q,token:tok,dev:netDevice(),ua:netUA()}),signal:AbortSignal.timeout(30000)})).json();}
  catch(e){d={ok:false,why:'offline'};}
  if(d&&d.ok===true)return d;
  const why=d&&NET_WHY[d.why]?d.why:'error';
  // 在別的分頁重新登入過：這個分頁的登入已經作廢，改用那邊記住的，不要把它清掉
  if(why==='login'){if(netTok===tok)netTok=netGet(localStorage,NET_KEY)||tok;if(netTok&&netTok!==tok)return netCall(q);}
  if(['off','many','expired','closed','login'].includes(why))netForget();
  throw Object.assign(new Error(NET_WHY[why]),{why});
}
/** 忘掉這個分頁的登入；瀏覽器裡存的若是別的分頁剛登入的，就留著。 */
function netForget(){
  if(netMe)netMe.books.forEach(b=>bankForget(b.key));
  for(const s of [sessionStorage,localStorage])if(netGet(s,NET_KEY)===netTok)netPut(s,NET_KEY,'');
  netMe=null;netTok='';netHits={text:'',set:new Set()};
}
/** 清掉瀏覽器裡存的登入，不管是哪個分頁存的。 */
const netWipe=()=>{netPut(sessionStorage,NET_KEY,'');netPut(localStorage,NET_KEY,'');};
/** 忘記密碼：輸入 email，伺服器寄出設定密碼的連結。不管 email 有沒有登記，伺服器的回答都一樣。 */
function netForgot(){
  const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dlg.close();}};
  const dlg=modalBox('lockDlg','忘記密碼',()=>window.removeEventListener('keydown',esc,true),close=>{
    const mail=h('input',{type:'email',id:'netMail',name:'email',autocomplete:'email',required:true,'aria-label':'email',placeholder:'email',style:'display:block;width:100%;margin-top:10px;padding:9px 12px;font-size:16px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)'});
    const st=h('div',{id:'netMailSt',role:'status',style:'min-height:1.7em;margin-top:8px'}),go=h('button',{type:'submit',class:'btn primary',id:'netMailGo'},'寄連結給我'),no=h('button',{type:'button',class:'btn',id:'lockNo',onclick:close},'取消');
    const submit=async e=>{
      e.preventDefault();if(go.disabled)return;go.disabled=true;st.style.color='';st.textContent='處理中…';
      try{await netCall({op:'forgot',email:mail.value.trim()});go.remove();mail.disabled=true;no.textContent='關閉';no.focus();st.textContent='如果這個 email 有登記，幾分鐘內會收到信。打開信裡的連結，就能設定新密碼，連結 30 分鐘內有效。沒收到的話，請看垃圾信件匣，或請題庫管理者幫你換密碼。';}
      catch(x){st.style.color='var(--danger)';st.textContent=x.message;go.disabled=false;}
    };
    setTimeout(()=>mail.focus(),0);
    return [h('form',{onsubmit:submit},h('div',{style:'font-weight:700;font-size:17px'},'忘記密碼'),h('div',{class:'hint',style:'margin-top:4px'},'輸入題庫管理者幫你登記的 email，我們會寄一個連結，讓你重新設定密碼。沒有登記 email 的帳號，請直接請題庫管理者換。'),mail,st,
      h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:8px'},no,go))];
  },460);
  window.addEventListener('keydown',esc,true);
}
/** 問密碼並登入；按取消回傳 false。 */
async function netLogin(){
  let rule='';try{rule=(await netCall({op:'notice'})).text;}catch(e){} // 提醒文字由題庫主人在網站後台設定
  return lockAsk({title:'開啟線上題庫',note:[rule?h('b',{id:'netRule',style:'display:block;margin:4px 0 6px;color:var(--ink)'},rule):null,NET_NOTE],ok:'登入',mail:'自己設過密碼的老師，輸入 email 和密碼。拿到的是像 abcd-efgh-jkmn 這種密碼的老師，email 空著，只輸入密碼。',remember:'在這台電腦記住，到使用期限以前都不用再輸入（公用電腦請不要勾）',forgot:netForgot,run:async(pass,keep,email)=>{
    const d=await netCall({op:'login',email,pass:pass.normalize('NFKC').trim(),keep});
    netForget();netWipe();netTok=d.token;netPut(keep?localStorage:sessionStorage,NET_KEY,d.token);
    await netLoad();
  }});
}
async function netLogout(){try{await netCall({op:'logout'});}catch(e){}netForget();netWipe();}
/** 讀取帳號資料和可用的題庫，並打開上次選的題庫。第一次用時一份都不打開，由老師選；只有一份就直接打開。 */
async function netLoad(){
  const d=await netCall({op:'books'}),old=netMe?netMe.books:[],saved=netGet(localStorage,NET_PICK),pick=saved?saved.split('\n'):null;
  old.forEach(b=>{if(!d.books.some(x=>x.id===b.id))bankForget(b.key);});
  netMe={name:d.name,expires:d.expires,books:d.books.map(b=>old.find(o=>o.id===b.id)||{...b,...netPlace(b.title),key:'n'+b.id,on:false,items:null})};
  await netOpenBooks(netMe.books.filter(b=>pick?pick.includes(b.title):d.books.length===1));
}
/** 用記住的登入讀取帳號和題庫。同一時間只讀一次，讀到一半關掉視窗再打開也接著等。 */
let netWait=null;
const netResume=()=>netWait||(netWait=netLoad().finally(()=>{netWait=null;}));
/** 打開 L 裡的題庫，同時最多下載 4 份目錄。 */
async function netOpenBooks(L){
  const wait=L.filter(b=>!b.on);
  await Promise.all([1,2,3,4].map(async()=>{while(wait.length)await netBook(wait.shift(),true);}));
}
/** 從題庫名稱看出放在選冊表的哪一格，例如「115上 南一 數學(三)A」→ 南一、數學(三)A；extra 是同一格有好幾份時用來區分的字。 */
function netPlace(title){
  const m=/^(?:\d+[上下]?\s+)?(\S+)\s+(.+)$/.exec(title.replace(/（[^（）]*(?:重繪|驗算|\d+ ?題)[^（）]*）/g,'').trim());
  if(!m)return {pub:'其他',vol:title,extra:''};
  const v=/^(選修數學[甲乙])\(?([上下])\)?(.*)$/.exec(m[2])||/^(數學)\(?([一二三四])\)?([AB]?)(.*)$/.exec(m[2]);
  if(!v)return {pub:m[1],vol:m[2],extra:''};
  const ab=v.length>4?v[3]:'';
  return {pub:m[1],vol:v[1]+'('+v[2]+')'+ab,extra:v[v.length-1].trim().replace(/^（(.*)）$/,'$1')};
}
/** 選冊表的列順序：數學(一)…(四)B、選修甲、選修乙，其他放最後。 */
const netRank=v=>{const a='一二三四'.indexOf(v[3]);return /^選修/.test(v)?20+(v[4]==='乙'?2:0)+(v[6]==='下'?1:0):/^數學\(/.test(v)&&a>=0?a*2+(v.endsWith('B')?1:0):99;};
/** 選冊表：直排冊別、橫排出版社，點格子選擇。done(要打開的題庫) 在按下按鈕時呼叫；cancel 有值才有「取消」。 */
function netPicker(done,cancel){
  const books=netMe.books,pick=new Set(books.filter(b=>b.on)),uniq=k=>[...new Set(books.map(b=>b[k]))],pubs=uniq('pub'),vols=uniq('vol').sort((a,b)=>netRank(a)-netRank(b)),boxes=new Map();
  const go=h('button',{type:'button',class:'btn primary',id:'netGo',onclick:()=>done(books.filter(b=>pick.has(b)))});
  const paint=()=>{boxes.forEach((i,b)=>{i.checked=pick.has(b);});const n=[...pick].reduce((a,b)=>a+b.count,0);go.textContent=pick.size?'打開 '+pick.size+' 份（'+n.toLocaleString('zh-TW')+' 題）':'請先選題庫';go.disabled=!pick.size;};
  const cell=b=>{const i=h('input',{type:'checkbox','data-net':b.title,'aria-label':b.title,onchange:()=>{if(i.checked)pick.add(b);else pick.delete(b);paint();}});boxes.set(b,i);return h('label',{class:'bknetc'},i,h('span',{},b.extra?h('small',{},b.extra):null,b.count.toLocaleString('zh-TW')+' 題'));};
  const row=L=>{const all=L.every(b=>pick.has(b));L.forEach(b=>all?pick.delete(b):pick.add(b));paint();};
  const el=h('div',{class:'bknetp',id:'netPick'},h('div',{class:'bkh'},'選擇要用的題庫',h('span',{class:'hint'},'點冊別可以選整列，下次會記得')),
    h('table',{},h('thead',{},h('tr',{},h('th',{},'冊別'),pubs.map(p=>h('th',{},p)))),h('tbody',{},vols.map(v=>{const L=books.filter(b=>b.vol===v);
      return h('tr',{},h('th',{},h('button',{type:'button',title:'選整列',onclick:()=>row(L)},v)),pubs.map(p=>h('td',{},L.filter(b=>b.pub===p).map(cell))));}))),
    h('div',{class:'bknetgo'},cancel?h('button',{type:'button',class:'btn',onclick:cancel},'取消'):null,go));
  paint();return el;
}
/** 打開或收起一份題庫。打開時只下載目錄（單元、題型、難度），沒有題目內容。 */
async function netBook(b,on){
  if(on&&!b.items)b.items=(await netCall({op:'index',book:b.id})).rows.map(([hash,id,course,chapter,section,unit,level,type,variant,publisher,family,sig,units,source])=>({key:b.key+'/'+id,net:b.id+'/'+hash,stub:true,id,stem:'',locked:true,publisher,course,chapter,section,unit,units:bankUnits(units),level,type,variant,variantName:'',family,sig,source:source||'',noSrc:source===undefined,options:[],answer:'',solution:'',figures:[],solutionFigures:[],optionFigures:[],table:null}));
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
      Object.assign(x,y,{key:x.key,family:x.family,units:x.units,stub:false,noSrc:false});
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
