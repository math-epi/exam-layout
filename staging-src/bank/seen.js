// © math.epi
// 出過的題：記下每份考卷用了題庫的哪些題（只記題號和考卷名稱，不記題目內容），挑題時標出來，自動挑題可以避開。
// 只存在這個瀏覽器（localStorage），考卷、講義工作台共用。換電腦時，可以讀回備份檔，或讀以前存的考卷檔（考卷檔裡本來就有題號）。
// 什麼時候算出過：考卷工作台列印、編譯 PDF、下載 Word 或 Overleaf 檔的時候（exam.js 的 seenExam）。抽題、放進考卷、存考卷檔都不算。
// 紀錄：[{t 時間, name 考卷名稱, ids 題號陣列}]
const SEEN_KEY='exam-bank-seen',SEEN_OPT='exam-bank-avoid',SEEN_FILE='exam-bank-seen';
const seenList=()=>{try{const L=JSON.parse(localStorage.getItem(SEEN_KEY)||'[]');return Array.isArray(L)?L.filter(r=>r&&Array.isArray(r.ids)):[];}catch(e){return [];}};
/** 存紀錄；瀏覽器不能存的時候回傳 false。 */
const seenPut=L=>{try{localStorage.setItem(SEEN_KEY,JSON.stringify(L.sort((a,b)=>b.t-a.t)));return true;}catch(e){return false;}};
const seenDay=t=>{const d=new Date(t);return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();};
/** 把一份考卷加進 L。同名而且超過一半題目相同（和題數多的那份比），就是同一份考卷改過再印，換掉舊的；否則算另一份，免得沒寫名稱的兩份考卷互相蓋掉。 */
function seenAdd(L,name,ids,t){
  const S=new Set(ids),same=r=>r.name===name&&r.ids.filter(i=>S.has(i)).length*2>Math.max(S.size,r.ids.length),old=L.find(same);
  return {isNew:!old,list:[...L.filter(r=>r!==old),{t:old?Math.max(old.t,t):t,name,ids:[...S]}]};
}
/** 記下現在這份考卷。回傳 null（沒有題庫的題目或不能存），或 {isNew 第一次記, undo 復原}。 */
function seenNote(name,ids){
  if(!ids.length)return null;
  const before=seenList(),r=seenAdd(before,name,ids,Date.now());
  return seenPut(r.list)?{isNew:r.isNew,undo:()=>seenPut(before)}:null;
}
/** 哪些題出過：題目的 key → {same 這一題出過的考卷, kin 同一道原題的其他版本（原題或改編題）出過的考卷}。不同題庫的同一題也算同一題。 */
function seenMap(all){
  const recs=seenList(),by=new Map(),out=new Map();
  if(!recs.length)return out;
  recs.forEach(r=>r.ids.forEach(i=>{if(!by.has(i))by.set(i,new Set());by.get(i).add(r);}));
  const orig=new Map(),fam=new Map(),put=(m,k,R)=>{if(!m.has(k))m.set(k,new Set());R.forEach(r=>m.get(k).add(r));};
  all.forEach(x=>{const R=by.get(x.id);if(!R)return;const k=bankFamily(x);put(fam,k,R);if(!x.variant)put(orig,k,R);});
  if(fam.size)all.forEach(x=>{
    const k=bankFamily(x),F=fam.get(k);if(!F)return;
    const same=new Set([...(by.get(x.id)||[]),...(x.variant?[]:orig.get(k)||[])]);
    out.set(x.key,{same:[...same],kin:[...F].filter(r=>!same.has(r))});
  });
  return out;
}
/** 題目卡片上的標示。 */
function seenTag(s){
  if(!s)return null;
  const L=s.same.length?s.same:s.kin,say=r=>r.name+'（'+seenDay(r.t)+'）';if(!L.length)return null;
  return h('span',{class:'bkseen'+(s.same.length?'':' kin'),title:L.map(say).join('\n')},(s.same.length?'出過：':'原題或改編題出過：')+say(L[0])+(L.length>1?' 等 '+L.length+' 份':''));
}
/** 「出過的考卷」視窗。done 在關閉後呼叫。 */
function openSeen(done){
  const file=h('input',{type:'file',id:'seenFile',accept:'.json,application/json',multiple:true,hidden:true}),list=h('div',{class:'bkseenl'}),msg=h('p',{class:'hint',role:'status'});
  const say=(t,bad)=>{msg.textContent=t;msg.style.color=bad?'var(--danger)':'';};
  const draw=()=>{
    const L=seenList();
    list.replaceChildren(...(L.length?L.map((r,i)=>h('div',{class:'bkmount'},h('span',{},h('b',{},r.name),h('small',{},seenDay(r.t)+'，題庫的題目 '+r.ids.length+' 題'),h('small',{class:'bkseenw'},'按「不算出過」：這份考卷的題目可以再被挑到，題庫不受影響')),
      h('button',{type:'button',class:'btn small','data-seen':i,onclick:()=>{const A=seenList();A.splice(i,1);say(seenPut(A)?'「'+r.name+'」不算出過了，題目可以再被挑到。':'這個瀏覽器不能儲存，沒有改成。');draw();}},'不算出過'))):[h('p',{class:'hint'},'還沒有紀錄。')]));
    save.disabled=!L.length;
  };
  file.onchange=async()=>{
    const F=[...file.files];file.value='';let L=seenList();const ok=[],bad=[];
    for(const fl of F){
      try{
        const text=await fl.text();let d;try{d=JSON.parse(text);}catch(e){throw new Error('不是考卷檔或備份檔');}
        if(d&&d.type===SEEN_FILE&&Array.isArray(d.exams)){
          d.exams.forEach(r=>{if(r&&Array.isArray(r.ids)&&r.ids.length)L=seenAdd(L,String(r.name||'考卷'),r.ids.map(String),+r.t||Date.now()).list;});ok.push('備份 '+d.exams.length+' 份');continue;
        }
        const r=BANK_HOST.examIds?await BANK_HOST.examIds(d,fl.name):null;if(!r)throw new Error(BANK_HOST.examIds?'不是考卷檔或備份檔':'這裡只能讀備份檔，考卷檔請到考卷工作台加入');
        if(!r.ids.length)throw new Error('裡面沒有從題庫挑的題目');
        L=seenAdd(L,r.name,r.ids,fl.lastModified||Date.now()).list;ok.push('「'+r.name+'」'+r.ids.length+' 題');
      }catch(e){bad.push(fl.name+'：'+e.message);}
    }
    if(ok.length&&!seenPut(L)){say('這個瀏覽器不能儲存，紀錄沒有加入。',true);return;}
    draw();say([ok.length?'已加入 '+ok.join('、'):'',...bad].filter(Boolean).join('；'),bad.length>0);
  };
  const save=h('button',{type:'button',class:'btn',id:'seenSave',onclick:()=>{const L=seenList();anchorDl('出過的題_'+seenDay(Date.now()).replace(/\//g,'-')+'.json',new Blob([JSON.stringify({type:SEEN_FILE,v:1,exams:L})],{type:'application/json'}));}},'存一份備份');
  modalBox('seenDlg','出過的考卷',done,close=>[h('div',{style:'font-weight:700;font-size:17px'},'出過的考卷'),
    h('p',{class:'hint',style:'margin:4px 0 10px'},'考卷列印、編譯 PDF、下載 Word 或 Overleaf 檔時，會自動記下用了哪些題；只是抽題或存考卷檔不算。紀錄只存在這台電腦的這個瀏覽器，清除瀏覽資料就會不見。換電腦時，可以讀回備份檔，'+(BANK_HOST.examIds?'或直接加入以前存的考卷檔。':'或到考卷工作台加入以前存的考卷檔。')),
    list,file,msg,h('div',{class:'addrow',style:'margin-top:12px'},h('button',{type:'button',class:'btn primary',id:'seenPick',onclick:()=>file.click()},BANK_HOST.examIds?'加入以前的考卷檔或備份…':'讀回備份…'),save,h('button',{type:'button',class:'btn',id:'seenClose',style:'margin-left:auto',onclick:close},'關閉'))],560);
  draw();
}
