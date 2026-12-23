// © math.epi
// 掛載題庫：開啟老師自己電腦裡的題庫檔（.json，或 lock.js 說明的加密檔 .exambank；要連網授權的加密檔和使用者名單在 issue.js），或從雲端分享連結載入（cloud.js），依單元、難度、題型挑題，加進目前的考卷。
// 題庫只存在這個瀏覽器（IndexedDB），不會上傳；卸載就刪掉。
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
const bankLogin=new Map(); // 題庫 key → 登入資料（版本 2 的加密題庫）；每次打開視窗都用它重新取得授權
const bankFilter={pubs:new Set(),sections:new Set(),levels:new Set(),types:new Set(),variant:'',text:'',page:0,sol:false,picked:false};
const bankPicked=new Map(); // 題目鍵 → 題目
const bankWant=new Map(); // 自動抽題：「題型＋難度」→ 題數
// 「加密另存」和「發放題庫」只給製作題庫的人用：網址加上 ?bankmaker 才會出現。老師掛載加密題庫後不能改密碼，也不能另存成沒加密的檔案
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
  return bankStr(v).trim()?bankStr(v):'';
}
const bankPics=v=>(Array.isArray(v)?v:[v]).map(bankPic).filter(Boolean);

/** 解析題庫檔，整理欄位；不是題庫檔就丟出錯誤。locked＝題目來自加密題庫。 */
function bankParse(text,key,locked){
  let d;try{d=JSON.parse(text);}catch(e){throw new Error('檔案內容不是完整的 JSON');}
  if(!d||d.type!=='exam-bank'||!Array.isArray(d.items))throw new Error('這不是題庫檔');
  if(d.v!==1)throw new Error('題庫檔的格式版本是 '+d.v+'，這一版工作台只能讀版本 1');
  repairCtrlChars(d);
  const seen=new Set(),items=[];
  d.items.forEach(x=>{
    if(!x||typeof x!=='object')return;
    const id=bankStr(x.id).trim(),stem=bankStr(x.stem);
    if(!id||!stem.trim()||seen.has(id))return;
    seen.add(id);
    items.push({key:key+'/'+id,id,stem,locked:!!locked,publisher:bankStr(x.publisher),course:bankStr(x.course),chapter:bankStr(x.chapter),section:bankStr(x.section),unit:Array.isArray(x.unit)&&x.unit.length===3?bankStrs(x.unit):null,
      level:bankStr(x.level),type:bankStr(x.type),variant:parseInt(x.variant,10)||0,variantName:bankStr(x.variantName),family:bankStr(x.duplicateOf)||bankStr(x.origin)||id,source:bankStr(x.source),
      options:bankStrs(x.options),answer:bankStr(x.answer),solution:bankStr(x.solution),figures:bankPics(x.figure),solutionFigures:bankPics(x.solutionFigure),
      optionFigures:Array.isArray(x.optionFigures)?x.optionFigures.map(bankPic):[],table:Array.isArray(x.table)&&x.table.length?x.table.map(bankStrs):null});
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
  return {key,name,count:r.items.length,skipped:r.skipped,kept,replaced:old.length>0,locked:!!extra.locked,fid:extra.fid,from:extra.from};
}
/** 掛載一個檔案；加密題庫會先問密碼，按取消回傳 null。瀏覽器裡存的仍是加密過的內容。last 是這一批共用的 {fids 這一批的題庫代號,pass,keep,who,grant}：同一組密碼只輸入一次，也只問伺服器一次；之前打開過同一位主人的題庫就不用再輸入。 */
async function bankMount(file,last){
  const buf=await file.arrayBuffer(),key='b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),base=file.name.replace(/\.(json|exambank)$/i,'');
  const d=lockRead(buf);
  if(!d){const text=new TextDecoder().decode(buf),r=bankParse(text,key);return bankKeep(key,r.title||base,r,text,{});}
  let out=null;
  const done=async(text,extra)=>{const r=bankParse(text,key,true);out=await bankKeep(key,r.title||base,r,buf,{locked:true,...extra});};
  const enter=async(who,keep)=>{
    if(last.who!==who)last.grant=await lockGrant(who,last.fids);
    last.who=who;last.keep=keep;
    const text=await lockOpen(d,last.grant);bankLogin.set(key,who);
    await done(text,{net:true,fid:d.fid,from:who.from,...(keep?{lock:who}:{})});
  };
  const run=async(pass,keep)=>{
    if(d.net)await enter(await lockLogin(pass,d.salt,d.iter,d.url),keep);
    else{const k=await lockKey(pass,d.salt,d.iter);await done(await lockOpen(d,k),keep?{lock:k}:{});}
    last.pass=pass;last.keep=keep;
  };
  if(d.net){
    const from=lockFrom(d),old=last.who&&last.who.from===from?null:(await bankMetas().catch(()=>[])).filter(m=>m.from===from).map(m=>({who:m.lock||bankLogin.get(m.key),keep:!!m.lock})).find(x=>x.who);
    if(old)try{await enter(old.who,old.keep);return out;}catch(e){if(e.stop==='offline')throw e;}
    else if(last.who&&last.who.from===from){await enter(last.who,last.keep);return out;}
  }else if(last.pass)try{await run(last.pass,last.keep);return out;}catch(e){} // 不是同一組密碼就照常詢問
  await lockAsk({title:'輸入題庫密碼',note:'「'+(d.title||base)+'」有加密，要輸入密碼才能使用。'+(d.net?LOCK_NOTE:''),ok:'打開題庫',remember:true,run});
  return out;
}
/** 重新打開網頁後，解開之前掛載的加密題庫。 */
async function bankUnlock(m){
  const d=lockRead(await bankDb('readonly',(x,st)=>st.get(m.key)));
  return lockAsk({title:'輸入題庫密碼',note:'「'+m.name+'」有加密，要輸入密碼才能使用。'+(d.net?LOCK_NOTE:''),ok:'打開題庫',remember:true,run:async(pass,keep)=>{
    const k=d.net?await lockLogin(pass,d.salt,d.iter,d.url):await lockKey(pass,d.salt,d.iter);
    bankCache.set(m.key,bankParse(await lockOpen(d,d.net?await lockGrant(k,[d.fid]):k),m.key,true).items);
    // 同一位主人發的題庫一起打開
    const same=d.net?(await bankMetas().catch(()=>[m])).filter(x=>x.from===m.from):[m];
    for(const x of same){if(d.net)bankLogin.set(x.key,k);const {lock,...rest}=x;await bankDb('readwrite',st=>st.put(keep?{...rest,lock:k}:rest)).catch(()=>{});}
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
function bankForget(key){bankCache.delete(key);bankLogin.delete(key);[...bankPicked.keys()].forEach(k=>{if(k.startsWith(key+'/'))bankPicked.delete(k);});}
/** grant 是版本 2 的授權（lockGrant 的結果）。 */
async function bankItems(key,grant){
  if(!bankCache.has(key)){
    const [m,v]=await Promise.all([bankDb('readonly',x=>x.get(key)),bankDb('readonly',(x,d)=>d.get(key))]);
    if(m.locked&&!m.lock&&!grant)return null; // 還沒輸入密碼
    bankCache.set(key,bankParse(m.locked?await lockOpen(lockRead(v),grant||m.lock):v,key,m.locked).items);
  }
  return bankCache.get(key);
}

/** 單元的鍵 [冊別,章,節號]。節名有節號（1-3 …）時只看節號：各家出版社的節名常常不同。 */
const bankUnit=x=>{const [c,p,s]=x.unit||[x.course,x.chapter,x.section];return [c,p,(s.match(/^\d+-\d+/)||[s])[0]].join('\u0001');};
/** 章或單元的名稱；幾家名稱不同時並列，例如「3-3 平面向量的應用／面積與二階行列式」。 */
const bankUnitName=L=>[...new Set(L.map((s,i)=>i?s.replace(/^\d+(-\d+)?\s*/,''):s))].filter((s,i,a)=>!i||s!==a[0].replace(/^\d+(-\d+)?\s*/,'')).join('／');
function bankMatch(x,f){
  return (!f.pubs.size||f.pubs.has(x.publisher))&&(!f.sections.size||f.sections.has(bankUnit(x)))
    &&(!f.levels.size||f.levels.has(x.level))&&(!f.types.size||f.types.has(x.type))
    &&(!f.variant||(f.variant==='orig')===(x.variant===0))
    &&(!f.text||f.text.toLowerCase().split(/\s+/).filter(Boolean).every(t=>(x.stem+' '+x.options.join(' ')+' '+x.source+' '+x.id).toLowerCase().includes(t)));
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

/* ── 加進考卷 ── */
function bankAnswer(x,kind){
  if(kind==='single'||kind==='multi'){
    const L=[...x.answer.toUpperCase()].filter(c=>/[A-Z1-9]/.test(c)).map(c=>/[1-9]/.test(c)?+c:c.charCodeAt(0)-64);
    return [...new Set(L)].sort((a,b)=>a-b).join(',');
  }
  return kind==='fill'?x.answer.split('；').map(s=>s.trim().replace(/^\$+|\$+$/g,'')).join('\\ansep '):'';
}
function bankFig(name,pic){
  const id=S.nextFig++,f={id,name,body:'',svg:'',notes:'',scale:1};
  if(pic.image)Object.assign(f,{kind:'image',file:'img-'+id+(pic.image.startsWith('data:image/png')?'.png':'.jpg'),data:pic.image,w:pic.w,h:pic.h});
  else f.body=pic;
  S.figs.push(f);return id;
}
const bankNo=(i,n)=>n>1?' '+(i+1):'';
function bankTable(name,rows){const f=newTable(rows.map(r=>r.slice()));f.name=name;f.header=false;return f.id;}

/** 題庫的詳解用 (A)(B) 稱呼選項；考卷選項標成 (1)(2) 時一起換掉。數學式裡的 (A) 可能是點或集合，不動。 */
function bankSol(sol,n){
  if(optStyle()==='letter')return sol;
  return sol.split(/(\$\$[\s\S]*?\$\$|\$[^$]*\$)/).map((t,k)=>k%2?t:t.replace(/(?<![A-Za-z0-9\\])([(（])([A-I])([)）])/g,(m,l,c,e)=>{const i=c.charCodeAt(0)-64;return i<=n?l+i+e:m;})).join('');
}

/** 題庫的一題 → 考卷的一題（附圖、附表一起放進圖庫）。 */
function bankToQ(x,type,sub){
  const kind=sub||(type==='mixed'?(x.options.length?'single':'open'):TYPE_INFO[type].kinds[0]),q=newQ(kind),nm='題庫 '+x.id;
  q.stem=x.stem;q.nl=x.stem.includes('\n');q.sol=x.solution;q.collapsed=true;q.src=x.source;q.diff=BANK_DIFFS.includes(x.level)?x.level:'';q.bank={id:x.id,section:x.section,...(x.locked?{locked:true}:{})};
  if(kind==='single'||kind==='multi'){
    if(type==='tf')q.tf=true;
    q.sol=bankSol(x.solution,Math.max(x.options.length,x.optionFigures.length));
    q.opts=x.options.length?x.options.slice():(type==='tf'?tfOpts():q.opts);
    x.optionFigures.forEach((b,i)=>{if(b)optFigsSet(q,i,String(bankFig(nm+' 選項 '+String.fromCharCode(65+i),b)));});
  }
  q.ans=bankAnswer(x,kind);
  if(kind==='open'&&x.answer.trim())q.ansText=x.answer.trim(); // 改成選填題時用（switchkind.js）
  if((kind==='calc'||kind==='open')&&x.answer.trim()&&!q.sol.includes(x.answer.trim()))q.sol='答：'+x.answer.trim()+(q.sol?'\n'+q.sol:'');
  const ids=[];
  x.figures.forEach((b,i,L)=>ids.push(bankFig(nm+' 附圖'+bankNo(i,L.length),b)));
  if(x.table)ids.push(bankTable(nm+' 附表',x.table));
  setFigIds(q,ids);
  setSolFigs(q,x.solutionFigures.map((b,i,L)=>bankFig(nm+' 詳解附圖'+bankNo(i,L.length),b)));
  // 欄數多的表格放在題目旁邊會太擠，改放在題目下面
  if(x.table&&Math.max(...x.table.map(r=>r.length))>5&&!hasFigMark(q)){q.stem=q.stem.replace(/\s+$/,'')+'\n'+FIG_MARK;q.figW=60;}
  if(S.cfg.autoFixCjk!==false)mathCjkApply(q,true);
  return q;
}
/** 混合題 → [題幹敘述,小題…]；分不出小題時回傳 null（拆題規則見 mixed.js）。附圖、附表放在題幹敘述，出處和難易度印在第一小題。 */
function bankMixed(x){
  if(x.options.length||x.optionFigures.some(Boolean))return null;
  const r=mixSplit(x);if(r.why)return null;
  const none={options:[],answer:'',solution:'',figures:[],solutionFigures:[],table:null},pics=mixPics(r.subs.map(s=>s.solution),x.solutionFigures);
  return [bankToQ({...x,...none,stem:r.stem||'請回答下列問題：',figures:x.figures,table:x.table},'mixed','group'),
    ...r.subs.map((s,i)=>bankToQ({...x,...none,stem:s.stem,options:s.options,answer:s.answer,solution:s.solution,solutionFigures:pics[i],...(i?{source:'',level:''}:{})},'mixed',s.kind))];
}
const bankUsed=()=>new Set(S.sections.flatMap(s=>s.qs).map(q=>q.bank&&q.bank.id).filter(Boolean));

/** 每題放進考卷裡同題型的最後一個大題；沒有就照題型順序新增一個大題。回傳沒有拆成小題的混合題有幾題。 */
function bankAdd(list){
  HIST.commit();
  let last=null,whole=0;
  list.forEach(x=>{
    const type=BANK_TYPES[x.type]||'calc';
    let s=[...S.sections].reverse().find(y=>y.type===type);
    if(!s){
      s=newSection(type);
      const rank=TYPE_ORDER.indexOf(type),at=S.sections.findIndex(y=>TYPE_ORDER.indexOf(y.type)>rank);
      S.sections.splice(at<0?S.sections.length:at,0,s);
    }
    const L=type==='mixed'&&bankMixed(x);if(type==='mixed'&&!L)whole++;
    s.qs.push(...(L||[bankToQ(x,type)]));last=s.qs[s.qs.length-1];
  });
  lastFocusQ=last?last.id:null;settingsBuilt=false;rerender();HIST.commit();
  return whole;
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
  const rich=(t,st)=>{const e=h('div',{style:'white-space:pre-line;'+(st||'')});e.innerHTML=richHtml(fracFix(t,'s'),inMath=>inMath?quizBlank('2','',true,''):'<span class="bkblank"></span>');return e;};
  const drawing=b=>{
    const box=h('div',{class:'bkfig'});
    if(b.image){box.append(h('img',{src:b.image,alt:'',style:'max-width:min(100%,'+(b.w?Math.min(b.w,420):420)+'px);max-height:300px'}));return box;}
    let sv='';try{sv=tikzToSvg(b);}catch(e){}
    if(!sv){box.append(h('div',{class:'hint'},'這張圖無法預覽，加入考卷後編譯才會顯示。'));return box;}
    mjQ=mjQ.then(()=>mathSvgReady(sv)).then(el=>{if(el){el.style.maxWidth='100%';el.style.height='auto';box.append(el);}}).catch(()=>{});
    return box;
  };
  const body=h('div',{class:'bkbody'},rich(x.stem));
  body.append(...x.figures.map(drawing));
  if(x.table)body.append(h('div',{class:'bkfig'},tableEl({rows:x.table,header:false})));
  if(x.options.length||x.optionFigures.length){
    const n=Math.max(x.options.length,x.optionFigures.length);
    body.append(h('div',{class:'bkopts'},Array.from({length:n},(_,i)=>h('div',{class:'bkopt'},h('span',{},'('+String.fromCharCode(65+i)+') '),rich(x.options[i]||''),x.optionFigures[i]?drawing(x.optionFigures[i]):null))));
  }
  if(bankFilter.sol){
    body.append(h('div',{class:'bksol'},h('div',{class:'bkans'},'答案',rich(x.answer||'（題庫沒有附答案）')),x.solution?rich(x.solution):null,
      x.solutionFigures.map(drawing)));
  }
  const meta=h('div',{class:'bkmeta'},h('span',{class:'bktype',style:bankTypeStyle(x.type)},x.type||'未標示題型'),bankLevelEl(x.level),
    [bankFilter.manyPubs?x.publisher:'',x.section,x.source,x.variant?x.variantName||'改編':''].filter(Boolean).map(t=>h('span',{},t)),x.twins&&x.twins.length?h('span',{class:'bktwin',title:'自動抽題時，這幾家的同一題只會抽一題'},x.twins.join('、')+'也有這一題'):null,inExam?h('span',{class:'bkin'},'已在考卷裡'):null,
    onSwap?h('button',{type:'button',class:'btn small','data-act':'swap',title:'換成同範圍、同題型、同難度的另一題',onclick:()=>onSwap(x)},'換一題'):null);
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
  const add=h('button',{type:'button',class:'btn bkgo',id:'bankAdd'}),clear=h('button',{type:'button',class:'btn bkghost',id:'bankClear',onclick:()=>{bankPicked.clear();f.picked=false;draw();}},'取消全部選取');
  let put=()=>{};
  const {ov}=modalBox('bankDlg','掛載題庫',null,close=>{
    put=(list,note)=>{
      const used=bankUsed(),L=list.filter(x=>!used.has(x.id));if(!L.length)return;
      const whole=bankAdd(L);L.forEach(x=>bankPicked.delete(x.key));f.picked=false;close();
      toast('已加入 '+L.length+' 題。'+(note||'')+(whole?'有 '+whole+' 題混合題分不出各小題的題型，先整題放進考卷，請自己調整。':''),()=>HIST.undo());
    };
    add.onclick=()=>put([...bankPicked.values()]);
    return [h('div',{class:'bkhead'},h('h2',{},'掛載題庫',h('span',{class:'bksafe'},'只在這個瀏覽器裡讀取，不會上傳')),stats,
      h('span',{class:'addrow'},BANK_MAKER?h('button',{type:'button',class:'btn bkghost',id:'bankIssue',title:'把題庫檔加密，並管理每位使用者的密碼和期限',onclick:()=>openBankIssue()},'發放題庫…'):null,h('button',{type:'button',class:'btn bkghost',id:'bankPick',onclick:()=>file.click()},'選題庫檔…'),h('button',{type:'button',class:'btn bkghost',id:'bankCloud',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'),h('button',{type:'button',class:'btn bkghost',id:'bankClose',onclick:close},'關閉'))),
      file,msg,panes,h('div',{class:'bkfoot'},mix,clear,add)];
  },1500);
  const say=(t,bad)=>{msg.textContent=t;msg.classList.toggle('bad',!!bad);};

  const reload=async()=>{
    try{metas=await bankMetas();stored=true;}catch(e){stored=false;}
    if(!stored)metas=[...bankCache].map(([key,items])=>({name:'題庫',...metas.find(m=>m.key===key),key,count:items.length}));
    all.length=0;const broken=[];
    const asked=new Map(); // 同一組密碼只問伺服器一次
    for(const m of metas){
      m.stop='';let grant=null;
      if(m.net){
        const who=m.lock||bankLogin.get(m.key);
        if(!who){m.shut=true;continue;}
        const k=who.url+who.id;if(!asked.has(k))asked.set(k,lockGrant(who,metas.filter(x=>{const w=x.lock||bankLogin.get(x.key);return x.net&&w&&w.url+w.id===k;}).map(x=>x.fid)).catch(e=>e));
        grant=await asked.get(k);
        if(grant instanceof Error||!Object.hasOwn(grant.halves,m.fid)){m.stop=grant instanceof Error?grant.stop||'off':'book';m.shut=true;bankCache.delete(m.key);[...bankPicked.keys()].forEach(p=>{if(p.startsWith(m.key+'/'))bankPicked.delete(p);});continue;}
        m.expires=grant.expires;m.user=grant.name;
      }
      try{const L=await bankItems(m.key,grant);m.shut=!L;for(const x of L||[])all.push(x);}catch(e){broken.push(m.name);}
    }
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
    const ok=[],bad=[],open=[],last={fids:[]};let lost=false;
    for(const fl of L){try{const d=lockRead(await fl.slice(0,65536).arrayBuffer());if(d&&d.net)last.fids.push(d.fid);}catch(e){}}
    for(const fl of L){
      try{const r=await bankMount(fl,last);if(!r)continue;if(shared&&!r.locked)open.push(r.name);ok.push((r.replaced?'已更新「':'已掛載「')+r.name+'」'+r.count+' 題'+(r.skipped?'（另有 '+r.skipped+' 題缺題目或代號重複，沒有讀入）':''));if(!r.kept){lost=true;metas.push({key:r.key,name:r.name,locked:r.locked,net:bankLogin.has(r.key),fid:r.fid,from:r.from});}}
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
  function drawAuto(){
    if(!all.length){auto.replaceChildren();return;}
    const pool=bankPool(all,f,bankUsed()),count=new Map(),types=order(uniq('type'),TYPES),levels=order(uniq('level'),BANK_LEVELS);
    // 可抽的題數以「原題」計：原題和它的改編只能抽一題
    const fam=new Map();pool.forEach(x=>{const c=bankCell(x);if(!fam.has(c))fam.set(c,new Set());fam.get(c).add(bankFamily(x));});fam.forEach((v,k)=>count.set(k,v.size));
    const go=h('button',{type:'button',class:'btn primary',id:'bankDraw',title:'抽出來先列在畫面上，看過再加入'}),direct=h('button',{type:'button',class:'btn',id:'bankDirect',title:'抽題後不看題目，直接放進考卷'},'不看題目，直接帶入考卷');
    const total=()=>[...bankWant].reduce((a,[k,n])=>a+Math.min(n,count.get(k)||0),0);
    const paint=()=>{const n=total();go.textContent=n?'抽 '+n+' 題來看':'抽題來看';go.disabled=direct.disabled=!n;};
    const draw=()=>{
      const taken=new Set(),got=[];let ask=0;
      // 可抽題數少的格子先抽，避免同一道原題被別格先用掉
      [...bankWant].filter(([k,n])=>n&&count.get(k)).sort((a,b)=>count.get(a[0])-count.get(b[0])).forEach(([k,n])=>{n=Math.min(n,count.get(k));ask+=n;got.push(...bankDraw(pool.filter(x=>bankCell(x)===k),n,taken));});
      got.sort((a,b)=>types.indexOf(a.type)-types.indexOf(b.type)||levels.indexOf(a.level)-levels.indexOf(b.level));
      return {got,note:got.length<ask?'有 '+(ask-got.length)+' 題抽不到，因為同一道原題和它的改編只會抽一題。':''};
    };
    go.onclick=()=>{
      const {got,note}=draw();
      bankPicked.clear();got.forEach(x=>bankPicked.set(x.key,x));
      f.picked=true;f.page=0;drawFilters();drawList();drawFoot();
      say('抽到 '+got.length+' 題；不滿意可以按「換一題」，或取消勾選。'+note);
      toTop();
    };
    direct.onclick=()=>{const {got,note}=draw();put(got,note);};
    const cell=(t,l)=>{
      const k=t+'\u0001'+l,max=count.get(k)||0;if(!max)return h('td',{},h('div',{class:'bkcell none',title:'這個範圍沒有這種題目'},'—'));
      const box=h('div',{class:'bkcell'}),mark=()=>box.classList.toggle('on',!!bankWant.get(k));
      const i=h('input',{type:'number',min:0,max,value:bankWant.get(k)?Math.min(bankWant.get(k),max):'',placeholder:'0','data-cell':t+'|'+l,'aria-label':(t||'未標示題型')+'、難度'+(l||'未標示')+'的題數，最多 '+max+' 題',
        oninput:()=>{const n=Math.max(0,Math.min(max,parseInt(i.value,10)||0));if(n)bankWant.set(k,n);else bankWant.delete(k);mark();paint();},onchange:()=>{i.value=bankWant.get(k)||'';}});
      box.append(i,h('span',{},'/ '+max));mark();return h('td',{},box);
    };
    auto.replaceChildren(h('div',{class:'bkh'},'題數',h('span',{class:'hint'},'每格填要抽幾題')),
      h('table',{class:'bktab'},h('tr',{},h('th',{},'題型'),levels.map(l=>h('th',{},l||'未標示'))),types.map(t=>h('tr',{},h('th',{},t||'未標示'),levels.map(l=>cell(t,l))))),h('div',{class:'bkacts'},go,direct));
    paint();
  }
  // 換一題：同範圍、同題型、同難度，而且不和其他已選的題目同一道原題（可以換成這一題自己的改編）
  function swap(x){
    const taken=new Set([...bankPicked.values()].filter(z=>z.key!==x.key).map(bankFamily)),y=bankDraw(bankPool(all,f,bankUsed()).filter(z=>z.key!==x.key&&bankCell(z)===bankCell(x)),1,taken)[0];
    if(!y){say('這個範圍裡沒有其他'+x.type+(x.level?'、難度「'+x.level+'」':'')+'的題目可以換。',true);return;}
    const L=[...bankPicked.values()].map(z=>z.key===x.key?y:z);bankPicked.clear();L.forEach(z=>bankPicked.set(z.key,z));say('已換一題。');drawList();drawFoot();
  }
  function drawFilters(){
    if(!all.length){filters.replaceChildren();return;}
    const txt=h('input',{type:'text',id:'bankText',placeholder:'找題目、出處或題號',value:f.text,'aria-label':'找題目'});
    let t=0;txt.oninput=()=>{clearTimeout(t);t=setTimeout(()=>{f.text=txt.value.trim();changedFilter();},250);};
    const only=h('input',{type:'checkbox',id:'bankOnly',checked:f.picked,onchange:()=>{f.picked=only.checked;changedFilter();}});
    const sol=h('input',{type:'checkbox',id:'bankSol',checked:f.sol,onchange:()=>{f.sol=sol.checked;drawList();}});
    filters.replaceChildren(h('div',{class:'bkbar'},txt,h('label',{class:'bksw'},only,'只看已選'),h('label',{class:'bksw'},sol,'顯示答案與詳解')),
      h('div',{class:'bkbar'},chips('難度',order(uniq('level'),BANK_LEVELS),f.levels),chips('題型',order(uniq('type'),TYPES),f.types)));
  }
  function drawMounts(){
    mounts.replaceChildren(...(metas.length?metas.map(m=>h('div',{class:'bkmount'},h('span',{},h('b',{},m.name),h('small',{},m.count.toLocaleString('zh-TW')+' 題'+(m.locked?m.shut&&!m.stop?'，已上鎖':'，加密題庫':'')),
        m.stop?h('small',{class:'bad','data-stop':m.stop},{expired:'有效期限已過，不能使用',offline:'要連上網路才能使用',book:'這份題庫已停用',many:'裝置太多，密碼已暫停'}[m.stop]||'這組密碼已停用'):
          m.net&&!m.shut?h('small',{'data-user':m.user},[m.user&&'授權給 '+m.user,m.expires&&'可用到 '+lockDay(m.expires)].filter(Boolean).join('，')):null),
      m.stop==='offline'?h('button',{type:'button',class:'btn small','data-act':'retry',onclick:()=>reload()},'重試'):null,
      m.shut&&m.stop!=='offline'&&m.stop!=='book'?h('button',{type:'button',class:'btn small primary','data-act':'unlock',onclick:async()=>{if(await bankUnlock(m)){await reload();say('已打開「'+m.name+'」。');}}},'輸入密碼'):null,
      BANK_MAKER&&stored&&!m.locked?h('button',{type:'button',class:'btn small','data-act':'lock',title:'用密碼加密，另存成 .exambank 檔',onclick:async()=>{if(await bankEncrypt(m))say('已下載「'+m.name+'」的加密檔。');}},'加密另存'):null,
      h('button',{type:'button',class:'btn small','data-act':'unmount',title:'從這個瀏覽器移除這份題庫；已經加進考卷的題目不受影響',onclick:async()=>{
        try{if(stored)await bankDb('readwrite',(a,b)=>{a.delete(m.key);b.delete(m.key);});}catch(e){say('卸載失敗，題庫還留在這個瀏覽器裡，請再試一次。',true);return;}
        bankForget(m.key);metas=metas.filter(x=>x.key!==m.key);await reload();say('已卸載「'+m.name+'」。');}},'卸載')))
      :[h('div',{class:'bkdrop'},h('b',{},'把題庫檔拖進來'),h('p',{},'也可以從電腦選檔，或貼上雲端的分享連結（.json 或加密的 .exambank）'),h('button',{type:'button',class:'btn primary',onclick:()=>file.click()},'選題庫檔…'),' ',h('button',{type:'button',class:'btn',onclick:()=>openBankCloud(mountFiles)},'從雲端載入…'))]));
    filters.parentElement.hidden=stats.hidden=!all.length;panes.classList.toggle('empty',!all.length);setStat(0,all.length);
  }
  function drawList(){
    if(!all.length){list.replaceChildren();return;}
    const hit=f.picked?[...bankPicked.values()]:all.filter(x=>bankMatch(x,f)),pages=Math.max(1,Math.ceil(hit.length/BANK_PAGE));f.page=Math.min(f.page,pages-1);
    setStat(1,f.picked?all.filter(x=>bankMatch(x,f)).length:hit.length);
    const used=bankUsed(),go=d=>()=>{f.page+=d;drawList();toTop();};
    const pager=()=>pages>1?h('span',{class:'addrow'},h('button',{type:'button',class:'btn small',disabled:f.page===0,onclick:go(-1)},'上一頁'),h('span',{class:'hint'},(f.page+1)+' / '+pages),h('button',{type:'button',class:'btn small',disabled:f.page>=pages-1,onclick:go(1)},'下一頁')):null;
    const cards=h('div',{class:'bkcards'},hit.slice(f.page*BANK_PAGE,(f.page+1)*BANK_PAGE).map(x=>bankCard(x,used,drawFoot,f.picked?swap:null)));
    list.replaceChildren(h('div',{class:'bkcount'},h('b',{id:'bankCount'},f.picked?'已選 '+hit.length+' 題':hit.length?'符合 '+hit.length+' 題':'沒有符合的題目，請放寬條件。'),pager()),cards,h('div',{class:'bkcount'},h('span',{}),pager()||''));
    typeset(cards);
  }
  function drawFoot(){
    const n=bankPicked.size,by=new Map();bankPicked.forEach(x=>by.set(x.type,(by.get(x.type)||0)+1));
    add.textContent=n?'加入考卷（'+n+' 題）':'加入考卷';add.disabled=!n;clear.hidden=!n;setStat(2,n);stats.children[2].classList.toggle('on',n>0);
    const L=order([...by.keys()],TYPES),color=t=>'--c:'+bankTypeColor(t);
    if(n)mix.replaceChildren(h('div',{class:'bkmix','aria-hidden':'true'},L.map(t=>h('i',{style:color(t)+';flex:'+by.get(t)}))),h('div',{class:'bkkey'},L.map(t=>h('span',{style:color(t)},(t||'未標示題型')+' '+by.get(t)))));
    else mix.replaceChildren(all.length?'還沒有選題目。勾選右邊的題目，或填題數抽題。':'');
  }
  function draw(){drawMounts();drawScope();drawAuto();drawFilters();drawList();drawFoot();}
  drawFoot();say('讀取中…');await reload();if(msg.textContent==='讀取中…')say('');
}
