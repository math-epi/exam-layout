// © math.epi
// 發放題庫（只給製作題庫的人用，網址加 ?bankmaker 才會出現）：把題庫檔加密成要連網授權的檔（lock.js 的版本 2），並管理每位使用者的密碼、期限、可用的題庫。
// 題庫檔只要加密一次，大家用同一個檔；新增使用者、改期限、註銷、換密碼都只動授權伺服器（docs/bank-server.gs）上的名單，馬上生效，不用重發檔案。
// 這個瀏覽器的 localStorage 存 {url,admin 管理碼,salt,books:[{fid,name,title,key,half,off}],users:[{id,name,pass,expires,off,books}]}，沒有加密；
// 裡面有密碼和題庫的金鑰，弄丟就不能再替已經發出去的檔案新增使用者，所以要匯出備份。users 的 books 是 null 表示全部題庫（包括以後加密的）。
const ISSUE_KEY='exam_bank_issue';
/** 看得懂、不容易抄錯的隨機密碼（沒有 0、o、1、l、i）。 */
function issuePass(){
  const A='abcdefghjkmnpqrstuvwxyz23456789',out=[];
  while(out.length<12)for(const v of crypto.getRandomValues(new Uint8Array(16)))if(v<A.length*8&&out.length<12)out.push(A[v%A.length]);
  return out.join('').replace(/(.{4})(?=.)/g,'$1-');
}
const issueRand=n=>lockB64(crypto.getRandomValues(new Uint8Array(n)));
function issueRead(d){
  const st=v=>typeof v==='string'?v:'',L=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];d=d&&typeof d==='object'?d:{};
  return {url:st(d.url),admin:st(d.admin),salt:st(d.salt)||issueRand(16),
    books:L(d.books).map(b=>({fid:st(b.fid),name:st(b.name),title:st(b.title),key:st(b.key),half:st(b.half),off:!!b.off})).filter(b=>b.fid&&b.key&&b.half),
    users:L(d.users).map(u=>({id:st(u.id),name:st(u.name),pass:st(u.pass),expires:lockDayOk(u.expires)?u.expires:'',off:!!u.off,many:!!u.many,limit:+u.limit||0,devices:Array.isArray(u.devices)?u.devices:[],books:Array.isArray(u.books)?u.books.map(st):null})).filter(u=>u.id&&u.pass)};
}
async function issueAdmin(D,op,more){
  const r=await lockCall(D.url,{op,admin:D.admin,...more});
  if(!r.ok)throw new Error(r.why==='admin'?'管理碼不對':'授權伺服器處理失敗，請再試一次');
  return r;
}
/** 這位使用者的鑰匙包：可用題庫的金鑰，用密碼算出的金鑰加密。login 是 lockLogin 的結果。 */
const issuePack=(D,u,login)=>lockBox(login.key,JSON.stringify(Object.fromEntries(D.books.filter(b=>!u.books||u.books.includes(b.fid)).map(b=>[b.fid,b.key]))));
const issueLogin=(D,pass)=>lockLogin(pass,lockUn64(D.salt),LOCK_ITER,D.url);
/** 把一批使用者的鑰匙包更新到伺服器；伺服器上沒有的使用者會用 init 補上，已經有的只改鑰匙包。 */
async function issueRepack(D,users,onStep){
  const out=[];
  for(const [i,u] of users.entries()){onStep('更新使用者的授權 '+(i+1)+' / '+users.length+'…');out.push({id:u.id,init:{name:u.name,expires:u.expires,off:u.off,limit:u.limit},pack:await issuePack(D,u,await issueLogin(D,u.pass))});}
  if(out.length)await issueAdmin(D,'put',{users:out});
}
/** 逐一加密，一次只讀一個檔。檔名相同的題庫沿用原本的金鑰，已經發出去的舊檔仍然能用。回傳 {done,bad,fresh 新的題庫數}。 */
async function issueMake(D,files,save,onStep){
  const bad=[];let done=0,fresh=0;
  for(const [i,f] of files.entries()){
    onStep('加密中 '+(i+1)+' / '+files.length+'：'+f.name);
    try{
      const buf=await f.arrayBuffer();if(lockRead(buf))throw new Error('這是已經加密的檔案，請選沒加密的原始檔（.json）');
      const text=new TextDecoder().decode(buf),name=f.name.replace(/\.json$/i,''),r=bankParse(text,'issue'),title=r.title||name,old=D.books.find(b=>b.name===name),b=old||{fid:crypto.randomUUID(),name,key:issueRand(32),half:issueRand(32),off:false};
      await issueAdmin(D,'put',{books:[{fid:b.fid,half:b.half,init:{name}}]});
      await save(name+'.exambank',await lockMakeNet(text,title,r.items.length,D.salt,D.url,b));
      b.title=title;if(!old){D.books.push(b);fresh++;}done++;
    }catch(e){bad.push(f.name+'：'+e.message);}
  }
  return {done,bad,fresh};
}

/** 要按兩次才會做的按鈕：第一次按會改成 ask，5 秒內再按才執行。 */
function issueSure(label,ask,run,attr){
  let t=0;const b=h('button',{type:'button',class:'btn small',...attr,onclick:()=>{
    if(t){clearTimeout(t);t=0;b.textContent=label;b.classList.remove('danger');run();return;}
    b.textContent=ask;b.classList.add('danger');t=setTimeout(()=>{t=0;b.textContent=label;b.classList.remove('danger');},5000);
  }},label);return b;
}

function openBankIssue(){
  if(document.getElementById('issueDlg'))return;
  let D,busy=false;try{D=issueRead(JSON.parse(localStorage.getItem(ISSUE_KEY)));}catch(e){D=issueRead();}
  const css='padding:7px 9px;font-size:15px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);max-width:100%';
  const msg=h('div',{id:'issueMsg',role:'status',style:'min-height:1.7em;margin-top:8px;white-space:pre-line;overflow-wrap:anywhere'}),say=(t,bad)=>{msg.textContent=t;msg.style.color=bad?'var(--danger)':'';};
  const main=h('div',{id:'issueMain'}),h3=(t,...x)=>h('div',{style:'display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:16px 0 6px'},h('b',{},t),x);
  const keep=()=>{try{localStorage.setItem(ISSUE_KEY,JSON.stringify(D));}catch(e){say('這個瀏覽器存不了資料，關掉前請先匯出備份。',true);}};
  /** 做一件會連伺服器的事：做的時候整個視窗不能按；失敗就顯示原因，資料還原成伺服器成功前的樣子。 */
  const act=async(doing,fn)=>{
    if(busy)return;busy=true;main.inert=true;say(doing);const back=JSON.stringify(D);
    try{const t=await fn();keep();say(t||'');}catch(e){if(e.kept)keep();else D=issueRead(JSON.parse(back));say(e.message.replace(/。$/,'')+'。',true);}
    busy=false;main.inert=false;draw();
  };
  const backup=()=>anchorDl('題庫發放備份.json',new Blob([JSON.stringify({type:'exam-bank-issue',v:1,...D},null,1)],{type:'application/json'}));
  const restore=h('input',{type:'file',accept:'.json,application/json',hidden:true,id:'issueLoad',onchange:async()=>{
    const f=restore.files[0];restore.value='';if(!f)return;
    try{const d=JSON.parse(await f.text());if(!d||d.type!=='exam-bank-issue'||d.v!==1)throw 0;D=issueRead(d);keep();draw();sync();}catch(e){say('這不是題庫發放的備份檔。',true);}
  }});
  /** 名稱、期限、註銷也可以直接在試算表改，打開視窗時以試算表為準。 */
  const sync=()=>D.url&&D.admin?act('連接授權伺服器…',async()=>{
    const r=await issueAdmin(D,'list'),on=new Map(r.users.map(u=>[u.id,u])),bk=new Map(r.books.map(b=>[b.fid,b]));
    D.books.forEach(b=>{const s=bk.get(b.fid);b.off=!s||s.off;});
    D.users.forEach(u=>{const s=on.get(u.id);u.lost=!s;if(s){u.name=s.name;u.expires=lockDayOk(s.expires)?s.expires:'';u.off=s.off;u.many=s.many;u.limit=s.limit;u.devices=s.devices;}});
  }):null;
  const change=(L,set,done)=>act('更新中…',async()=>{L.forEach(u=>{Object.assign(u,set);if(set.clear){u.devices=[];delete u.clear;}});await issueAdmin(D,'put',{users:L.map(u=>({id:u.id,...set}))});return done;});

  function drawSetup(){
    const url=h('input',{type:'url',id:'issueUrl',value:D.url,placeholder:'https://script.google.com/macros/s/…/exec','aria-label':'授權伺服器網址',style:css+';width:100%'}),admin=h('input',{type:'password',id:'issueAdmin',value:D.admin,placeholder:'管理碼','aria-label':'管理碼',autocomplete:'off',style:css+';width:100%;margin-top:6px'});
    main.replaceChildren(h3('連接授權伺服器'),h('div',{class:'hint',style:'margin-bottom:6px'},'貼上你的授權伺服器網址和管理碼。只要設定一次，會記在這個瀏覽器。已經有備份檔的話，按「匯入備份」就好。'),url,admin,
      h('div',{class:'addrow',style:'margin-top:8px'},h('button',{type:'button',class:'btn primary',id:'issueConn',onclick:()=>act('連接中…',async()=>{const u=url.value.trim();if(D.books.length&&u!==D.url)throw new Error('已經有題庫綁定原本的伺服器，不能換網址');D.url=u;D.admin=admin.value.trim();await issueAdmin(D,'list');return '已經連上授權伺服器。';})},'連接'),h('button',{type:'button',class:'btn',onclick:()=>restore.click()},'匯入備份')));
  }
  function bookPick(u){
    const all=h('input',{type:'radio',name:'ibk',checked:!u.books}),some=h('input',{type:'radio',name:'ibk',checked:!!u.books}),L=D.books.map(b=>h('input',{type:'checkbox',value:b.fid,checked:!u.books||u.books.includes(b.fid),onchange:()=>{some.checked=true;}}));
    modalBox('issueBooks','可以用的題庫',null,close=>[h('b',{},(u.name||'')+' 可以用的題庫'),h('label',{style:'display:flex;gap:8px;margin-top:8px'},all,'全部（包括以後加密的）'),h('label',{style:'display:flex;gap:8px'},some,'只有勾選的'),
      h('div',{style:'max-height:45vh;overflow:auto;margin:6px 0 0 24px'},D.books.map((b,i)=>h('label',{style:'display:flex;gap:8px'},L[i],b.name))),
      h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:10px'},h('button',{type:'button',class:'btn',onclick:close},'取消'),h('button',{type:'button',class:'btn primary',id:'issueBooksOk',onclick:()=>{
        const v=some.checked?L.filter(x=>x.checked).map(x=>x.value):null;close();act('更新中…',async()=>{u.books=v;await issueRepack(D,[u],say);return '已更新「'+u.name+'」可以用的題庫。';});}},'確定'))],480);
  }
  /** 使用紀錄（最近 500 筆）；可以只看一個帳號。 */
  const showLog=()=>act('讀取使用紀錄…',async()=>{
    const L=(await issueAdmin(D,'log')).log,body=h('tbody',{}),cols=['時間','帳號','題庫檔','裝置代號','瀏覽器與系統','結果'],td='padding:5px 8px;border-top:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere';
    const who=h('select',{id:'issueLogWho','aria-label':'只看這個帳號',style:css+';width:auto',onchange:()=>fill()},h('option',{value:''},'全部帳號'),[...new Set(L.map(x=>x[1]))].map(n=>h('option',{value:n},n)));
    const fill=()=>{const R=L.filter(x=>!who.value||x[1]===who.value);body.replaceChildren(...(R.length?R.map(x=>h('tr',{},x.map((v,i)=>h('td',{style:td+(i===0?';white-space:nowrap':'')+(i===5&&v!=='成功'?';color:var(--danger)':'')},v)))):[h('tr',{},h('td',{colspan:6,style:td},'還沒有紀錄。'))]));};fill();
    modalBox('issueLog','使用紀錄',null,close=>[h('div',{style:'display:flex;gap:10px;align-items:center;flex-wrap:wrap'},h('b',{style:'font-size:17px'},'使用紀錄'),who,h('span',{class:'hint'},'最近 500 筆，同樣的情形 6 小時內只記一次'),h('button',{type:'button',class:'btn',style:'margin-left:auto',onclick:close},'關閉')),
      h('div',{style:'overflow:auto;max-height:65vh;margin-top:10px'},h('table',{style:'width:100%;min-width:720px;border-collapse:collapse;font-size:13.5px'},h('thead',{},h('tr',{},cols.map(c=>h('th',{style:'text-align:left;padding:5px 8px'},c)))),body))],1000);
  });
  function devices(u){
    const n=h('input',{type:'number',min:1,max:99,value:u.limit||5,id:'issueLimit','aria-label':'裝置上限',style:css+';width:70px'});
    modalBox('issueDev','使用的裝置',null,close=>[h('b',{},u.name+' 30 天內用過的裝置'),
      h('div',{style:'max-height:40vh;overflow:auto;margin:8px 0'},(u.devices||[]).length?u.devices.map(d=>h('div',{},d.ua+'　最近使用 '+lockDay(d.last)+'　',h('span',{class:'hint'},'代號 '+d.dev))):h('span',{class:'hint'},'還沒有使用過。')),
      h('div',{class:'addrow'},'超過',n,'台就自動暫停',h('button',{type:'button',class:'btn small',id:'issueLimitOk',onclick:()=>{const v=Math.floor(+n.value);if(!(v>=1&&v<=99)){n.focus();return;}close();change([u],{limit:v},'「'+u.name+'」的裝置上限改成 '+v+' 台。');}},'儲存上限')),
      h('div',{class:'hint',style:'margin-top:6px'},'換瀏覽器、清除瀏覽資料、用無痕視窗，都會算成新的裝置。'),
      h('div',{class:'addrow',style:'justify-content:flex-end;margin-top:10px'},h('button',{type:'button',class:'btn',id:'issueClear',onclick:()=>{close();change([u],{clear:true},'已清除「'+u.name+'」的裝置，重新計算。');}},'清除裝置紀錄'),h('button',{type:'button',class:'btn',onclick:close},'關閉'))],520);
  }
  function drawUser(u){
    const date=h('input',{type:'date',value:u.expires,max:'9999-12-31','data-f':'expires','aria-label':u.name+'的有效期限',style:css,onchange:()=>{if(date.validity.badInput)return;change([u],{expires:date.value},'已把「'+u.name+'」的期限改成'+(date.value?' '+lockDay(date.value):'不限期')+'，不用重發檔案。');}});
    const st=u.lost?'伺服器上沒有':u.off?u.many?'裝置太多，已暫停':'已註銷':u.expires&&u.expires<new Date(Date.now()+288e5).toISOString().slice(0,10)?'已過期':'使用中';
    return h('tr',{'data-user':u.name},h('td',{},h('b',{},u.name),h('div',{class:'hint',style:st==='使用中'?'':'color:var(--danger)'},st)),
      h('td',{},h('code',{style:'user-select:all;overflow-wrap:anywhere'},u.pass)),h('td',{},date),
      h('td',{},h('button',{type:'button',class:'btn small','data-act':'books',onclick:()=>bookPick(u)},u.books?u.books.filter(f=>D.books.some(b=>b.fid===f)).length+' 冊':'全部')),
      h('td',{},h('button',{type:'button',class:'btn small','data-act':'dev',title:'查看裝置、設定上限',onclick:()=>devices(u)},(u.devices||[]).length+' / '+(u.limit||5))),
      h('td',{},h('div',{style:'display:flex;gap:4px;flex-wrap:wrap'},
        u.lost?h('button',{type:'button',class:'btn small',onclick:()=>act('更新中…',async()=>{await issueRepack(D,[u],say);u.lost=false;return '已重新加入「'+u.name+'」。';})},'重新加入'):
        u.off?h('button',{type:'button',class:'btn small','data-act':'on',onclick:()=>change([u],{off:false,clear:true},'「'+u.name+'」可以繼續使用了，裝置數重新計算。')},'恢復'):issueSure('註銷','確定註銷？',()=>change([u],{off:true},'已註銷「'+u.name+'」。這組密碼從現在起不能再打開任何題庫。'),{'data-act':'off'}),
        issueSure('換密碼','確定換掉？',()=>act('更新中…',async()=>{
          const old=u.id,pass=issuePass(),login=await issueLogin(D,pass);u.pass=pass;u.id=login.id;u.off=false;u.lost=false;u.devices=[];
          await issueAdmin(D,'put',{users:[{id:u.id,name:u.name,expires:u.expires,off:false,limit:u.limit,pack:await issuePack(D,u,login)},{id:old,drop:true}]});
          return '「'+u.name+'」的新密碼是 '+pass+'，舊密碼已經失效。';}),{'data-act':'renew'}),
        issueSure('刪除','確定刪除？',()=>act('更新中…',async()=>{await issueAdmin(D,'put',{users:[{id:u.id,drop:true}]});D.users=D.users.filter(x=>x!==u);return '已刪除「'+u.name+'」，這組密碼不能再使用。';})))));
  }
  let bookOpen=false;
  const bookSet=(b,off)=>act('更新中…',async()=>{await issueAdmin(D,'put',{books:[{fid:b.fid,half:b.half,off,init:{name:b.name}}]});b.off=off;return off?'已停用「'+b.name+'」，所有人都不能再打開。':'「'+b.name+'」可以繼續使用了。';});
  function drawMain(){
    const pick=h('input',{type:'file',accept:'.json,application/json',multiple:true,hidden:true,id:'issuePick',onchange:async()=>{
      const files=[...pick.files];pick.value='';if(!files.length)return;
      if(new Set(files.map(f=>f.name)).size<files.length){say('選到檔名相同的檔案，請分次加密。',true);return;}
      act('加密中…',async()=>{
        const {done,bad,fresh}=await issueMake(D,files,async(n,b)=>{anchorDl(n,b);await new Promise(r=>setTimeout(r,400));},say);
        keep();
        if(fresh)try{await issueRepack(D,D.users.filter(u=>!u.books&&!u.lost),say);}catch(e){throw Object.assign(new Error('已加密 '+done+' 個檔，但使用者的授權還沒有更新，請按「重新同步授權」'),{kept:true});}
        if(bad.length)throw Object.assign(new Error('已加密 '+done+' 個檔。沒有完成：\n'+bad.join('\n')),{kept:true});
        return '已加密 '+done+' 個檔，下載到「下載項目」。請匯出備份。';
      });}});
    const name=h('input',{type:'text',id:'issueName',placeholder:'使用者名稱，例如：王老師','aria-label':'使用者名稱',style:css+';flex:1 1 150px'}),pass=h('input',{type:'text',id:'issuePw',value:issuePass(),'aria-label':'密碼（自動產生）',title:'密碼由系統產生',readonly:true,style:css+';flex:0 1 165px;color:var(--muted)'}),until=h('input',{type:'date',id:'issueUntil',max:'9999-12-31','aria-label':'有效期限',style:css});
    const all=h('input',{type:'date',id:'issueAll',max:'9999-12-31','aria-label':'全部使用者的有效期限',style:css}),live=D.users.filter(u=>!u.lost);
    const th=(t,w)=>h('th',{style:'text-align:left;font-weight:500;font-size:13px;'+(w?'width:'+w:'')},t);
    main.replaceChildren(
      h3('1. 加密題庫檔',h('span',{class:'hint'},'每冊只要加密一次，大家用同一個檔。')),
      h('div',{class:'addrow'},h('button',{type:'button',class:'btn',onclick:()=>pick.click()},'選題庫檔並加密…'),pick,h('span',{class:'hint',id:'issueBookN',title:D.books.map(b=>b.name).join('\n')},D.books.length?'已加密 '+D.books.length+' 冊':'可以一次選很多個 .json 檔')),
      D.books.length?h('details',{id:'issueBookList',style:'margin-top:6px',open:bookOpen,ontoggle:e=>{bookOpen=e.target.open;}},h('summary',{style:'cursor:pointer'},'查看或停用題庫'),h('div',{style:'max-height:220px;overflow:auto;margin-top:4px'},D.books.map(b=>h('div',{'data-book':b.name,style:'display:flex;gap:8px;align-items:center;padding:3px 0'},h('span',{style:'flex:1;min-width:0;overflow-wrap:anywhere'},b.name,b.off?h('span',{style:'color:var(--danger)'},'　已停用'):''),
        b.off?h('button',{type:'button',class:'btn small','data-act':'bookon',onclick:()=>bookSet(b,false)},'恢復'):issueSure('停用','確定停用？',()=>bookSet(b,true),{'data-act':'bookoff',title:'所有人都不能再打開這份題庫'}))))):'',
      h3('2. 使用者',h('span',{class:'hint'},'新增、改期限、註銷都馬上生效，不用重發檔案。'),h('button',{type:'button',class:'btn small',id:'issueLogBtn',style:'margin-left:auto',onclick:showLog},'看使用紀錄')),
      h('form',{style:'display:flex;gap:6px;flex-wrap:wrap;align-items:center',onsubmit:e=>{e.preventDefault();act('新增中…',async()=>{
        const n=name.value.trim(),p=pass.value;if(!n)throw new Error('請填使用者名稱');if(D.users.some(u=>u.name===n))throw new Error('已經有「'+n+'」了');if(until.validity.badInput)throw new Error('有效期限沒有填完整');
        const login=await issueLogin(D,p),u={id:login.id,name:n,pass:p,expires:until.value,off:false,books:null};
        await issueAdmin(D,'put',{users:[{id:u.id,name:n,expires:u.expires,off:false,pack:await issuePack(D,u,login)}]});D.users.push(u);return '已新增「'+n+'」，密碼是 '+p+'。';});}},
        name,pass,h('label',{style:'display:flex;gap:6px;align-items:center'},'期限',until),h('button',{type:'submit',class:'btn primary',id:'issueAdd'},'新增')),
      h('div',{class:'hint'},'密碼自動產生。期限空白＝不限期；當天結束前都能用。'),
      D.users.length?h('div',{style:'overflow-x:auto'},h('table',{id:'issueUsers',style:'width:100%;min-width:780px;border-spacing:4px 8px;margin-top:6px'},h('thead',{},h('tr',{},th('名稱','19%'),th('密碼'),th('有效期限','150px'),th('可用題庫','70px'),th('裝置','60px'),th('','190px'))),h('tbody',{},D.users.map(drawUser)))):'',
      live.length>1?h('div',{class:'addrow'},'全部使用者的期限都改成',all,h('button',{type:'button',class:'btn small',id:'issueApply',onclick:()=>{if(!all.value){all.focus();return;}change(live,{expires:all.value},'已把 '+live.length+' 位使用者的期限改成 '+lockDay(all.value)+'。');}},'套用')):'',
      h3('備份',h('button',{type:'button',class:'btn small',id:'issueOut',onclick:backup},'匯出備份'),h('button',{type:'button',class:'btn small',onclick:()=>restore.click()},'匯入備份'),h('button',{type:'button',class:'btn small',id:'issueSync',title:'把每位使用者可用的題庫重新送到伺服器',onclick:()=>act('更新中…',async()=>{await issueRepack(D,D.users,say);D.users.forEach(u=>{u.lost=false;});return '授權已經重新同步。';})},'重新同步授權')),
      h('div',{class:'hint'},'密碼和題庫的鑰匙只存在這個瀏覽器。弄丟就不能再替已經發出去的檔案新增使用者，請匯出備份，不要傳給別人。'));
  }
  const draw=()=>D.url&&D.admin?drawMain():drawSetup();
  modalBox('issueDlg','發放題庫',null,close=>[h('div',{style:'display:flex;justify-content:space-between;align-items:center'},h('div',{style:'font-weight:700;font-size:18px'},'發放題庫'),h('button',{type:'button',class:'btn',id:'issueNo',onclick:close},'關閉')),msg,main,restore],940);
  draw();sync();
}
