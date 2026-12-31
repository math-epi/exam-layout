// © math.epi
// 出補考卷：照現在這份考卷，每題換成同題型的另一題，配分、題數、大題都不變。只有考卷工作台有。
// 難度由老師決定（MK_MODES），每一題也能單獨改；r.want 是要的難度（0 易、1 中、2 難）。
// 找替換題的順序：同一題的其他版本（改編題）→ 同單元，難度都要符合 → 同單元、難度最接近。同一題（含不同出版社的同一題）和考卷裡已經有的題目不會用；設定了避開出過的題，也不會用出過的。
// 自己打的題目、題庫沒有掛載的題目照原題，由老師自己修改。
const MK_HOW={kin:'同題改編',same:'同單元',near:'難度不合',keep:'照原題'},MK_TIER=['易','中','難'];
const MK_MODES=[['easy','比原卷簡單','難的換成中，中的換成易'],['same','和原卷一樣','每題換成一樣難的'],['own','自己訂題數','填易、中、難各幾題']];
/** 題目的難度；沒有標示的當成中。 */
const mkTier=x=>{const t=planLevel(x);return t<0?1:t;};
/** 依整份的設定，訂出每一題要的難度。自己訂題數時，原題越簡單越先換成易。 */
function mkWant(rows,mode,own){
  const L=rows.filter(r=>r.x0);
  if(mode!=='own'){L.forEach(r=>{const t=mkTier(r.x0);r.want=mode==='easy'?Math.max(0,t-1):t;});return;}
  const S=L.map((r,i)=>[mkTier(r.x0),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),T=own.flatMap((n,t)=>Array(n).fill(t));
  S.forEach(([,,r],i)=>{r.want=T[i]===undefined?mkTier(r.x0):T[i];});
}
const MK_KEEP=['inc','pbAfter','pts','label','rows','space','asRows','gapA','gapB','keep','withNext']; // 換題以後照原題的設定：配分、作答空間、換頁
/** 題目用到的單元，每一種走法一個陣列，主要單元在最前面；大考題可能同時算三A 和三B。 */
const mkAlts=x=>x.units?bankAlts(x):[[bankUnit(x)]];
/** 這份考卷考哪些單元：all 是用到的全部單元，sure 是一般題庫題的單元（用來判斷大考題該算三A 還是三B）。 */
function mkScope(rows){
  const L=rows.map(r=>r.x0).filter(Boolean),books=new Set(L.filter(x=>!x.units).map(x=>bankUnit(x).split('\u0001')[0]));
  const mine=x=>{const A=mkAlts(x),B=A.filter(a=>books.has(a[0].split('\u0001')[0]));return B.length?B:A;};
  return {mine,all:new Set(L.flatMap(x=>mine(x).flat()))};
}

/** 考卷的題目 → 一列一題。混合題的題幹敘述和小題來自同一題，算一列。 */
function mkRows(all){
  const by=new Map();all.forEach(x=>{if(!by.has(x.id))by.set(x.id,x);});
  const comp=compute(),rows=[];
  S.sections.forEach(s=>s.qs.forEach(q=>{
    const id=q.bank&&q.bank.id,last=rows[rows.length-1];
    if(id&&s.type==='mixed'&&last&&last.s===s&&last.id===id&&q.kind!=='group'){last.qs.push(q);return;}
    rows.push({s,id,qs:[q],x0:id?by.get(id)||null:null,x:null,how:'keep',want:1,past:new Set()});
  }));
  rows.forEach(r=>{const L=r.qs.filter(q=>q.kind!=='group'||r.qs.length===1).map(q=>String((comp.info[q.id]||{}).label||'').replace(/\.$/,'')).filter(Boolean);r.no=(comp.secs[r.s.id]||{}).no+'. '+noBox(r.s.name)+(L.length?'　'+L[0]+(L.length>1?'～'+L[L.length-1]:''):'');});
  return rows;
}
/** 替 r 找一題；按「換一題」時不會馬上又出現看過的。找不到就照原題。 */
function mkPick(r,rows,all){
  const o=r.x0;if(!o){r.x=null;r.how='keep';return;}
  const others=rows.filter(z=>z!==r),taken=new Set(others.flatMap(z=>[z.x0,z.x]).filter(Boolean).map(bankFamily)),ids=bankUsed(),fam=bankFamily(o),R=mkScope(rows),units=new Set(R.mine(o).map(a=>a[0]));
  const inside=a=>a.every(u=>R.all.has(u)),at=x=>mkAlts(x).some(a=>units.has(a[0])&&inside(a)); // 用到這份考卷沒考的單元就不用
  // 混合題先找小題數一樣的，配分才對得上
  const subs=r.qs.filter(q=>q.kind!=='group').length,fit=L=>{if(r.s.type!=='mixed')return L;const M=L.filter(x=>!x.stub&&!x.options.length&&(mixSplit(x).subs||[]).length===subs);return M.length?M:L;};
  const old=x=>{const s=bankAvoid.on&&bankSeen.get(x.key);return !!s&&s.same.length>0;};
  const ok=all.filter(x=>x.type===o.type&&!ids.has(x.id)&&!bankFilter.off.has(bankOf(x))&&srcHit(x,bankFilter.sources)&&!old(x));
  const far=x=>{const t=planLevel(x);return t<0?9:Math.abs(t-r.want)+(t>r.want?.5:0);}; // 一樣遠時用比較簡單的
  const kin=taken.has(fam)?[]:ok.filter(x=>bankFamily(x)===fam&&(x.variant||o.variant)&&mkAlts(x).some(inside)),unitL=ok.filter(x=>bankFamily(x)!==fam&&!taken.has(bankFamily(x))&&at(x));
  const hits=L=>L.filter(x=>far(x)===0),near=[...kin,...unitL].filter(x=>far(x)>0),min=near.reduce((m,x)=>Math.min(m,far(x)),9),U=hits(unitL),exact=U.filter(x=>x.level===o.level);
  const groups=[['kin',hits(kin)],['same',exact],['same',U],['near',near.filter(x=>far(x)===min)]];
  const find=()=>{for(const [how,L] of groups){const M=fit(L.filter(x=>!r.past.has(x.key)));if(M.length)return [how,M[Math.floor(Math.random()*M.length)]];}return null;};
  let hit=find();if(!hit&&r.past.size){r.past.clear();if(r.x)r.past.add(r.x.key);hit=find();}
  if(!hit){if(!r.x)r.how='keep';return;}
  [r.how,r.x]=hit;r.past.add(r.x.key);
}
/** 把選好的替換題放進考卷；回傳有幾題混合題的小題數和原題不同。 */
function mkApply(rows){
  const gone=new Set(),hit=rows.filter(r=>r.x);let odd=0;
  hit.forEach(({s,qs,x})=>{
    const plain=newQ(TYPE_INFO[s.type].kinds[0]).kind,L=s.type==='mixed'&&bankMixed(x)||[bankToQ(x,s.type,s.type!=='mixed'&&qs[0].kind!==plain?qs[0].kind:undefined)];
    if(L.length!==qs.length)odd++; // 小題數不同：只照第一題的設定，配分要老師重填
    L.forEach((q,i)=>{const o=L.length===qs.length?qs[i]:i?null:qs[0];if(o)MK_KEEP.forEach(k=>{if(o[k]!==undefined&&!(L.length!==qs.length&&k==='pts'))q[k]=o[k];});});
    qs.forEach(q=>eachFigRef(q,id=>gone.add(String(id))));
    s.qs.splice(s.qs.indexOf(qs[0]),qs.length,...L);
  });
  // 只有舊題用到的題庫附圖一起拿掉
  const need=new Set();S.sections.forEach(s=>s.qs.forEach(q=>eachFigRef(q,id=>need.add(String(id)))));eachNoteFig(id=>need.add(String(id)));
  S.figs=S.figs.filter(f=>!gone.has(String(f.id))||need.has(String(f.id))||!String(f.name).startsWith('題庫 '));
  const t=String(S.cfg.examType||'');if(cval(t)&&!/補考$/.test(t))S.cfg.examType=t+'補考';
  delete S.gd;docNew('',true); // 補考卷是另一份：不要蓋掉雲端硬碟裡原本的考卷，檔名也重新開始
  return odd;
}

async function openMakeup(){
  if(document.getElementById('mkDlg'))return;
  if(!qCount()){toast('考卷裡還沒有題目。請先出好原本的考卷，或開啟以前存的考卷檔。');return;}
  const list=h('div',{class:'mkl'}),sum=h('p',{class:'hint',id:'mkSum',role:'status'},'讀取題庫中…');let all=[],rows=[],warned=false,mode='easy',own=null,name=new Map();
  const unit=(x,o)=>{const L=mkScope(rows).mine(x),u=(o&&L.find(a=>mkAlts(o).some(b=>b[0]===a[0]))||L[0])[0],n=name.get(u);return h('span',{title:x.section},n?[n.book,n.text].filter(Boolean).join('　'):x.section);};
  /** 依整份的難度重選；已經符合的題目留著，force 是全部重選。選了「照原題」的不動。 */
  const redo=force=>{
    mkWant(rows,mode,own);
    const L=rows.filter(r=>r.x0&&!r.off&&(force||!r.x||planLevel(r.x)!==r.want));L.forEach(r=>{r.x=null;});L.forEach(r=>mkPick(r,rows,all));show();
  };
  const lvl=h('div',{class:'mklv',id:'mkLevel'}),count=f=>[0,1,2].map(t=>rows.filter(r=>r.x0&&f(r)===t).length);
  /** 整份的難度。 */
  const drawLevel=()=>{
    const total=rows.filter(r=>r.x0).length;if(!total){lvl.replaceChildren();return;}
    const note=h('span',{class:'hint',role:'status'}),hint=()=>{const n=own.reduce((a,b)=>a+b,0);note.textContent=n===total?'':'合計 '+n+' 題，要換的是 '+total+' 題';note.style.color=n===total?'':'var(--danger)';return n===total;};
    const box=t=>{const i=h('input',{type:'number',min:0,max:total,value:own[t],'data-own':t,'aria-label':MK_TIER[t]+'的題數',oninput:()=>{own[t]=Math.max(0,parseInt(i.value,10)||0);if(hint())redo();}});return h('label',{},MK_TIER[t]+' ',i,' 題');};
    lvl.replaceChildren(h('b',{},'補考卷的難度'),h('div',{class:'bkseg',role:'group','aria-label':'補考卷的難度'},MK_MODES.map(([k,n,t])=>h('button',{type:'button',title:t,'data-mkmode':k,'aria-pressed':String(mode===k),onclick:()=>{mode=k;if(k==='own')own=count(r=>r.want);drawLevel();redo();}},n))),
      ...(mode==='own'?[0,1,2].map(box).concat(note):[h('span',{class:'hint'},MK_MODES.find(m=>m[0]===mode)[2])]));
  };
  const sol=h('input',{type:'checkbox',id:'mkSol',checked:bankFilter.sol,onchange:()=>{bankFilter.sol=sol.checked;draw();}});
  const go=h('button',{type:'button',class:'btn primary',id:'mkGo',disabled:true}),again=h('button',{type:'button',class:'btn',id:'mkAgain',disabled:true,onclick:()=>{redo(true);}},'全部重選');
  const {ov,close}=modalBox('mkDlg','出補考卷',null,close=>[h('div',{class:'mkhd'},h('b',{},'出補考卷'),h('span',{class:'hint'},'左邊是原題，右邊是補考題。題數、題型、配分不變。'),h('label',{},sol,' 顯示答案與詳解')),
    lvl,sum,list,h('div',{class:'mkft'},h('span',{class:'hint'},'原本的考卷會自動留底，可以按「上一步」，或到「更多」的「找回考卷」拿回來。'),again,h('button',{type:'button',class:'btn',id:'mkBank',onclick:()=>{close();openBankDlg();}},'掛載題庫…'),h('button',{type:'button',class:'btn',onclick:close},'取消'),go)],1300);
  const fail=e=>{sum.textContent=(e&&e.message)||'題庫讀不出來，請再試一次。';sum.style.color='var(--danger)';};
  /** 線上題庫：畫面要用到的題目先讀內容。 */
  const show=async()=>{
    const L=rows.flatMap(r=>[r.x0,r.x]).filter(x=>x&&x.stub);
    if(L.length){ov.inert=true;sum.textContent='讀取題目中…';try{await netFill(L);}catch(e){fail(e);return;}finally{ov.inert=false;}if(!ov.isConnected)return;}
    draw();
  };
  const swap=r=>{const was=r.x;mkPick(r,rows,all);if(r.x===was)toast('沒有其他題目可以換了。');show();};
  const tiers=a=>a.map((n,t)=>n?MK_TIER[t]+' '+n:'').filter(Boolean).join('、');
  const draw=()=>{
    const n=k=>rows.filter(r=>(r.x?r.how:'keep')===k).length,k=n('keep'),own=rows.filter(r=>!r.id).length,lost=rows.filter(r=>r.id&&!r.x0).length;
    sum.style.color='';sum.textContent=['kin','same','near'].filter(n).map(w=>MK_HOW[w]+' '+n(w)+' 題').concat(k?'照原題 '+k+' 題':[]).join('，')+'。'+(rows.some(r=>r.x0)?'難度：原卷 '+tiers(count(r=>mkTier(r.x0)))+' → 補考卷 '+tiers(count(r=>mkTier(r.x||r.x0)))+'。':'')+(n('near')?'「難度不合」是這個單元沒有要的難度，改用最接近的。':'')+(bankFilter.sources.size?'只用這些出處：'+srcText(bankFilter.sources)+'。':'')+(lost?'有 '+lost+' 題的題庫沒有掛載，掛載以後才能換。':'')+(own?'有 '+own+' 題不是從題庫挑的，請自己修改。':'');
    list.replaceChildren(...rows.map((r,i)=>{
      const how=r.x?r.how:'keep',why=r.x0?(r.off?'':'題庫裡找不到合適的題目'):r.id?'這題的題庫沒有掛載':'不是從題庫挑的題目';
      const plain=()=>{const e=h('div',{class:'bkbody'});r.qs.forEach(q=>{const d=h('div',{style:'white-space:pre-line'});d.innerHTML=BANK_HOST.html(q.stem);e.append(d);});return e;};
      return h('div',{class:'mkr','data-mk':i,'data-how':how},
        h('div',{},h('div',{class:'bkmeta'},h('b',{},r.no),r.x0?[bankLevelEl(r.x0.level),unit(r.x0)]:null),r.x0?bankBody(r.x0):plain()),
        h('div',{},h('div',{class:'bkmeta'},h('span',{class:'mkhow '+how},MK_HOW[how]),r.x?[bankLevelEl(r.x.level),unit(r.x,r.x0),h('span',{},r.x.publisher),seenTag(bankSeen.get(r.x.key))]:null,
          r.x0?h('span',{class:'mkact'},h('select',{'aria-label':'這一題要的難度','data-act':'level',title:'改這一題的難度',onchange:e=>{r.want=+e.target.value;r.off=false;r.past.clear();r.x=null;mkPick(r,rows,all);show();}},MK_TIER.map((n,t)=>h('option',{value:t,selected:t===r.want},'要'+n+'的'))),h('button',{type:'button',class:'btn small','data-act':'swap',onclick:()=>{r.off=false;swap(r);}},r.x?'換一題':'再找一題'),r.x?h('button',{type:'button',class:'btn small','data-act':'keep',onclick:()=>{r.x=null;r.off=true;draw();}},'照原題'):null):null),
          r.x?bankBody(r.x):h('p',{class:'hint'},why)));
    }));
    const c=rows.filter(r=>r.x).length;go.textContent=c?'換成補考卷（換 '+c+' 題）':'換成補考卷';go.disabled=!c;again.disabled=!rows.some(r=>r.x0);
    BANK_HOST.typeset(list);
  };
  go.onclick=async()=>{
    go.disabled=true;HIST.commit();
    if(!warned&&!await keepBackup('出補考卷之前')){warned=true;go.disabled=false;sum.textContent='這個瀏覽器無法自動留底。請先按「取消」把原考卷存成考卷檔；不需要保留的話，再按一次「換成補考卷」。';sum.style.color='var(--danger)';return;}
    const c=rows.filter(r=>r.x).length,odd=mkApply(rows);lastFocusQ=null;settingsBuilt=false;close();rerender();HIST.commit();
    toast('已換成補考卷，換了 '+c+' 題。請核對考卷標題和配分'+(odd?'（有混合題的小題數和原題不同）':'')+'。',()=>HIST.undo());
  };
  try{
    if(netTok&&(!netMe||netWait))await netResume().catch(()=>{});
    const metas=await bankMetas().catch(()=>[]);all=(await bankAll(metas)).all;bankLink(all);bankSeen=seenMap(all);name=bankUnitShort(all,x=>!bankFilter.off.has(bankOf(x)));
    if(!ov.isConnected)return;
    rows=mkRows(all);mkWant(rows,mode,own);rows.forEach(r=>mkPick(r,rows,all));drawLevel();await show();
  }catch(e){fail(e);}
}
$('#btnMakeup').onclick=openMakeup;
