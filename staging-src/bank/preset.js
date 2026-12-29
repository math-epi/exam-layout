// © math.epi
// 常用設定：把範圍、勾選的題庫、出處、自動挑題的題數存成一組，取名字，下次點一下就帶回來。
// 只存在這個瀏覽器（localStorage），考卷、講義工作台共用。只記設定和題庫名稱，不記題目。
// 一組：{name, mode 範圍的方式, whole 不限單元, units 單元, banks 勾選的題庫, skip 沒勾選的題庫, sources 出處, variant 原題或改編,
//        grid 直接填題數 [[planCell, 題數]], plan {on 依比例分配, types, ratio, units 各單元怎麼分, own 單元比重}}
const PRESET_KEY='exam-bank-presets';
const presetList=()=>{try{const L=JSON.parse(localStorage.getItem(PRESET_KEY)||'[]');return Array.isArray(L)?L.filter(p=>p&&p.name&&Array.isArray(p.units)&&Array.isArray(p.banks)&&p.plan):[];}catch(e){return [];}};
const presetPut=L=>{try{localStorage.setItem(PRESET_KEY,JSON.stringify(L));return true;}catch(e){return false;}};
/** 現在的設定。use＝{on 勾選而且範圍內有題目的題庫名稱, off 沒勾選的}。陣列都排序，才能比對有沒有改過。 */
function presetNow(use){
  const f=bankFilter,P=bankPlan,s=S=>[...S].sort();
  return {mode:f.mode,whole:f.whole,units:s(f.sections),banks:s(use.on),skip:s(use.off),sources:s(f.sources),variant:f.variant,
    grid:s(bankWant),plan:{on:P.on,types:s(P.types),ratio:P.ratio.slice(),units:P.units,own:s(P.own)}};
}
/** 帶入題數的設定（範圍、題庫、出處要看現在有哪些題庫，在 bank.js 的 presetApply）。 */
function presetPlan(p){
  const P=bankPlan,put=(m,L)=>{m.clear();(L||[]).forEach(([k,v])=>m.set(k,v));};
  put(bankWant,p.grid);put(P.types,p.plan.types);put(P.own,p.plan.own);P.on=!!p.plan.on;P.units=p.plan.units||'even';P.goal=null;
  if(Array.isArray(p.plan.ratio)&&p.plan.ratio.length===3)P.ratio=p.plan.ratio.slice();
}
/** 「常用設定」那一塊。now() 現在的設定，null＝還沒選範圍；apply(p) 帶入並回傳少了什麼 {units,banks,sources}，不能帶入時回傳 null；hint() 建議的名稱；quick() 可以直接抽題時的 {n,run}；say 顯示訊息。 */
function presetBox(el,{now,apply,hint,quick,say}){
  let cur='',base='',lost=null,form=null; // cur 帶入的那一組；base 帶入後的設定，用來看有沒有改過；lost 帶入時少了的項目，更新時要留著；form 正在取名字（'new' 或 'name'）
  const FAIL='這個瀏覽器不能儲存，沒有存成。';
  const settle=name=>{cur=name;base=JSON.stringify(now());form=null;};
  const keep=p=>{const add=(k,L)=>{p[k]=[...new Set([...p[k],...L])].sort();};if(lost){add('units',lost.units);add('banks',lost.banks);add('sources',lost.sources);}return p;};
  const draw=()=>{
    const L=presetList(),n=now(),p=L.find(x=>x.name===cur);if(!p)cur='';
    if(!L.length&&!n){el.replaceChildren();return;}
    const btn=(id,t,fn,cls)=>h('button',{type:'button',class:'btn small'+(cls||''),id,onclick:fn},t);
    const chips=h('div',{class:'bkpre',role:'group','aria-label':'常用設定'},L.map(x=>h('button',{type:'button','data-preset-name':x.name,'aria-pressed':String(x.name===cur),onclick:async()=>{
      const r=await apply(x);if(!r)return;lost=r;settle(x.name);draw();
    }},x.name)));
    let foot,qk=null;
    if(form){
      const ren=form==='name',i=h('input',{type:'text',id:'bankPreName',maxlength:40,value:ren?cur:hint(),'aria-label':'常用設定的名稱'}),go=btn('bankPreOk','',()=>save(),' primary');
      const dup=()=>L.some(x=>x.name===i.value.trim()&&!(ren&&x.name===cur)),paint=()=>{go.textContent=dup()?(ren?'名稱重複':'換掉原本的「'+i.value.trim()+'」'):'儲存';go.disabled=!i.value.trim()||(ren&&dup());};
      const save=()=>{
        const name=i.value.trim();if(go.disabled)return;
        if(ren){if(!presetPut(L.map(x=>x===p?{...x,name}:x))){say(FAIL,true);return;}cur=name;form=null;}
        else{const d={name,...n};if(!presetPut(dup()?L.map(x=>x.name===name?d:x):[...L,d])){say(FAIL,true);return;}lost=null;settle(name);say('已存成常用設定「'+name+'」，下次點一下就能帶回來。');}
        draw();
      };
      i.oninput=paint;i.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save();}else if(e.key==='Escape'){e.stopPropagation();form=null;draw();}};
      foot=[i,go,btn('bankPreNo','取消',()=>{form=null;draw();})];paint();
    }else{
      const dirty=p&&n&&JSON.stringify(n)!==base,q=p&&quick();
      qk=q;foot=[p?h('span',{class:'hint'},dirty?'設定改過了':'已帶入'):null,
        dirty?btn('bankPreUp','更新「'+cur+'」',()=>{if(!presetPut(L.map(x=>x===p?keep({name:cur,...n}):x))){say(FAIL,true);return;}settle(cur);say('已更新「'+cur+'」。');draw();}):null,
        n&&(!p||dirty)?btn('bankPreNew',L.length?'另存一組…':'把現在的設定存起來…',()=>{form='new';draw();}):null,
        p?btn('bankPreRen','改名',()=>{form='name';draw();}):null,
        p?btn('bankPreDel','刪除',()=>{
          if(!presetPut(L.filter(x=>x!==p))){say(FAIL,true);return;}
          say('已刪除常用設定「'+p.name+'」，題庫和考卷不受影響。',false,()=>{presetPut([...presetList().filter(x=>x.name!==p.name),p]);say('');draw();});cur='';draw();
        }):null];
    }
    el.replaceChildren(h('div',{class:'bkh'},'常用設定',h('span',{class:'hint'},L.length?'點一下就帶回來':'範圍、題庫、出處、題數一起記')),L.length?chips:'',h('div',{class:'bkpref'},foot),qk?btn('bankPreGo','抽 '+qk.n+' 題來看',qk.run,' primary'):'');
    const i=form&&el.querySelector('#bankPreName');if(i&&document.activeElement!==i){i.focus();i.select();}
  };
  // 設定變動時會一直呼叫；正在打名稱時不重畫
  return ()=>{if(!(form&&el.querySelector('#bankPreName')))draw();};
}
