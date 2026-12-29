// © math.epi
// 掛載題庫 → 考卷：把題庫的題目放進考卷，和共用程式（bank.js）需要的考卷工作台功能。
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
  q.stem=x.stem;q.nl=x.stem.includes('\n');q.sol=x.solution;q.collapsed=true;q.src=x.source;q.diff=BANK_DIFFS.includes(x.level)?x.level:'';q.bank={id:x.id,section:x.section,unit:x.units?bankAlts(x)[0][0]:bankUnit(x),...(x.locked?{locked:true}:{})};
  if(kind==='single'||kind==='multi'){
    if(type==='tf')q.tf=true;
    q.sol=bankSol(x.solution,Math.max(x.options.length,x.optionFigures.length));
    q.opts=x.options.length?x.options.slice():(type==='tf'?tfOpts():q.opts);
    x.optionFigures.forEach((b,i)=>{if(b)optFigsSet(q,i,String(bankFig(nm+' 選項 '+String.fromCharCode(65+i),b)));});
  }
  q.ans=bankAnswer(x,kind);
  if((kind==='open'||sub==='calc')&&x.answer.trim())q.ansText=x.answer.trim(); // 改成選填題時用（switchkind.js）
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
/** 考卷裡會印出來的題庫題號。 */
const seenIds=st=>[...new Set(st.sections.flatMap(s=>s.qs).filter(q=>q.inc!==false&&q.bank&&q.bank.id).map(q=>q.bank.id))];
/** 考卷印出來或輸出成 PDF、Word、Overleaf 檔時呼叫：記下用過的題。同一份考卷第一次記的時候才提示。 */
function seenExam(){
  const name=examFileBase(),ids=seenIds(S),r=DEMO?null:seenNote(name,ids);
  if(r&&r.isNew)toast('已記下「'+name+'」用了題庫的 '+ids.length+' 題，下次自動挑題會避開。還沒定稿的話，可以按復原。',r.undo);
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

const BANK_HOST={
  doc:'考卷',
  html:t=>richHtml(fracFix(t,'s'),inMath=>inMath?quizBlank('2','',true,''):'<span class="bkblank"></span>'),
  figure(tikz,box){
    let sv='';try{sv=tikzToSvg(tikz);}catch(e){}
    if(!sv)return false;
    mjQ=mjQ.then(()=>mathSvgReady(sv)).then(el=>{if(el){el.style.maxWidth='100%';el.style.height='auto';box.append(el);}}).catch(()=>{});
    return true;
  },
  table:rows=>tableEl({rows,header:false}),
  typeset:el=>typeset(el),
  used:()=>bankUsed(),
  /** 考卷檔的內容 → {name,ids}，給「出過的考卷」用；不是考卷檔回傳 null。 */
  async examIds(d,file){
    if(d&&d.type===EXAM_LOCK){const t=await examUnlock(d,file);if(t===null)throw new Error('沒有輸入密碼，沒有加入');d=JSON.parse(t);}
    if(!d||d.v!==1||!d.cfg||!Array.isArray(d.sections))return null;
    return {name:examFileBase(migrate(d)),ids:seenIds(d)};
  },
  add(L){
    const whole=bankAdd(L);
    return {note:whole?'有 '+whole+' 題混合題分不出各小題的題型，先整題放進考卷，請自己調整。':'',undo:()=>HIST.undo()};
  }
};
