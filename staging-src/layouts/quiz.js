/* ============================================================
 * 版型｜小考版型（兩行版頭、底線填空）
 * ------------------------------------------------------------
 * 底線寬度（QZ_W／qzWidth）、紙張與欄數（qzPagePicker／qzTwo）、狀態（getQuiz／quizState）、標題（quizTitleGroups／fitQuizTitle）、版頭繪製（quizHeadEl）、設定面板（tuneHeadQuiz）。
 * ============================================================ */

const QZ_W=[['2','短（2 cm）'],['3','中（3 cm）'],['5','長（5 cm）'],['line','整行（到行尾）']];
const QZ_EM0=2.3622;

function qzWidth(v){
  if(v==='line')return 'line';
  const n=Math.round(parseFloat(v)*10)/10;
  return n>0?String(Math.max(1,Math.min(16,n))):'';
}

// © math.epi
function getQuiz(){
  const C=S.cfg,q=isObj(C.quiz)?C.quiz:{};

  q.name=typeof q.name==='string'?q.name.slice(0,60):'平時考';q.blank=qzWidth(q.blank)||'3';
  q.orient=q.orient==='l'?'l':'p';q.cols=q.cols===2?2:1;q.rule=q.rule!==false;q.span=q.span===true;
  return C.quiz=q;
}

const qzB4=()=>isQuiz()&&S.cfg.paper==='b4';
const qzLand=()=>qzB4()&&getQuiz().orient==='l';
const qzTwo=()=>qzB4()&&getQuiz().cols===2;

const qzSpan=()=>qzTwo()&&(!qzLand()||getQuiz().span);

const QZ_GAP=Math.round(10*96/25.4);
const QZ_PAGES=[['a4','p',1,'A4 直式'],['b4','p',1,'B4 直式單欄'],['b4','p',2,'B4 直式雙欄'],['b4','l',1,'B4 橫式單欄'],['b4','l',2,'B4 橫式雙欄']];

function qzPagePicker(){
  const C=S.cfg,Q=getQuiz();
  const btns=QZ_PAGES.map(([paper,o,n,name])=>{
    const on=C.paper===paper&&(paper!=='b4'||(Q.orient===o&&Q.cols===n));
    const pic=h('span',{class:'qz-pic '+o+(paper==='a4'?' a4':'')+(o==='l'&&n===2&&!Q.span?' hl':''),'aria-hidden':'true'},h('i'),h('span',{},...Array.from({length:n},()=>h('b'))));
    return h('button',{type:'button',class:'qz-page','aria-pressed':on?'true':'false','data-qzpage':paper+'-'+o+n,onclick:()=>{
      C.paper=paper;if(paper==='b4'){Q.orient=o;Q.cols=n;}changed();settingsBuilt=false;rerender();buildSettings();
      const b=document.querySelector(`[data-qzpage="${paper}-${o}${n}"]`);if(b)b.focus({preventScroll:true});}},pic,h('span',{},name));
  });
  return h('div',{class:'qz-pages',role:'group','aria-label':'紙張版面'},...btns);
}
const qzBlankDef=()=>isQuiz()?getQuiz().blank:qzWidth(S.cfg.blankW)||(isEx2()?'2':'3');
const qzBlankOf=q=>qzWidth(q.blankW)||qzBlankDef();

function quizTitleGroups(C){
  const y=cval(C.year),m=cval(C.semester),sem={'一':'上學期','二':'下學期'}[m]||(m?`第${m}學期`:'');
  const g=cval(C.grade),gr={'一年級':'高一','二年級':'高二','三年級':'高三'}[g]||g;
  return [schoolOf(C),(y?`${y}學年度`:'')+sem,gr+cval(C.subject).replace(/科$/,''),cval(C.scope),cval(getQuiz().name)].filter(x=>cval(x));
}

function quizHeadEl(){
  const C=S.cfg,t=h('div',{class:'qz-t'});
  titleFill(t,C,true);
  return h('div',{class:'hd qz'},...idCompose(C,t,idEl(C,'u')).filter(Boolean));
}

function fitQuizTitle(root){
  root.querySelectorAll('.hd .c.t').forEach(fitHdTitle);
  try{hdSugSync();}catch(e){}
  clearTimeout(fitQuizTitle.t);fitQuizTitle.t=setTimeout(()=>{ // 暫存的新畫面剛換上去時還量不到寬度，換上後再量一次
    const m=document.getElementById('outMain');if(!m)return;
    m.querySelectorAll('.hd .c.t').forEach(fitHdTitle);try{hdSugSync();}catch(e){}},350);
  root.querySelectorAll('.qz-t').forEach(t=>{
    t.style.fontSize='';if(!t.offsetParent||t.scrollWidth<=t.clientWidth+1)return;
    const f=parseFloat(getComputedStyle(t).fontSize);
    t.style.fontSize=Math.max(.55,t.clientWidth/t.scrollWidth*.985)*f+'px';
  });
  root.querySelectorAll('.idsame').forEach(w=>{
    const t=w.querySelector('.id-fit'),n=w.querySelector('.qz-n,.nm');
    if(!t||!n)return;
    t.style.fontSize='';t.style.margin='';
    if(!w.offsetParent)return;
    const W=w.clientWidth,fs=parseFloat(getComputedStyle(t).fontSize),avail=W-n.offsetWidth-fs*.8;
    if(avail<=0)return;
    if(t.offsetWidth>avail)t.style.fontSize=Math.max(.5,avail/t.offsetWidth*.985)*fs+'px';
    const tw=t.offsetWidth;
    if((W+tw)/2>avail)t.style.margin='0 0 0 '+Math.max(0,avail-tw)+'px';
  });
}

function quizBlank(w,a,inMath,L){
  const em=w==='line'?null:Math.round(parseFloat(w)*emPerCm()*100)/100;
  if(inMath){
    const wd=em||12;
    const lb=L?String.raw`\text{(${L})}`:'';
    return a||L?String.raw`\underline{\mathmakebox[${wd}em][c]{${lb}${a?(L?'\\ ':'')+String.raw`\displaystyle\color{${ansCol()}}{${a}}`:''}}}`:String.raw`\underline{\phantom{${'0'.repeat(Math.max(2,Math.round(wd*2)))}}}`; // 用看不見的數字撐寬度（一個數字約 0.5em）：\hspace 轉成 Word 方程式後會縮成一個空格
  }
  const body=(L?`<span class="qz-let">(${L})${a?' ':''}</span>`:'')+(a?`<span style="color:${ansCol()}">\\(\\displaystyle ${esc(a)}\\)</span>`:(L?'':'&#8203;'));
  return `<span class="qz-bl${em?'':' line'}"${em?` style="min-width:${em}em"`:''}>${body}</span>`;
}

/* 填充題以外的題目（混合題、選擇題、計算題…）題幹裡的 \blank：沒有對應的解答格，只印一段空白底線。預覽（Word 也用它）和 LaTeX 共用同一個寬度 */
const plainBlankW=()=>{const w=lineFill()?qzBlankDef():'';return w&&w!=='line'?w:'2';};
const plainBlank=inMath=>quizBlank(plainBlankW(),'',inMath,'');
const plainBlankTex=t=>t.replace(/\\blank(?![a-zA-Z])[ \t]*/g,()=>'\\underline{\\hspace{'+plainBlankW()+'cm}}');

function quizState(full){
  const old=S&&S.cfg?S.cfg:null;
  S={v:1,nextId:1,nextFig:1,figs:[],cfg:Object.assign(defaultCfg(),{titleMode:'fill'}),sections:[]};
  Object.assign(S.cfg,{hdStyle:'quiz',paper:'a4',card:'none',grade:'一年級',subject:'數學',fillName:'填充題',lineSpacing:'1.8',fillSkip:'34',quiz:{name:'平時考',blank:'3'}});
  if(old&&old.schoolUser)Object.assign(S.cfg,{school:old.school,schoolUser:true,schoolHide:old.schoolHide===true});
  const s1=newSection('fill');s1.desc=full?'答案若為分數，請化為最簡分數':'';
  const add=(stem,ans,w)=>{const q=newQ('fill');q.stem=stem;q.ans=ans||'';q.space='45';if(w)q.blankW=w;s1.qs.push(q);};
  if(full){
    S.cfg.scope='多項式函數';
    [[R`多項式 $f(x)=x^3-2x+5$ 除以 $x-1$ 的餘式為 \blank 。`,'4','2'],
     [R`二次函數 $y=x^2-6x+11$ 的頂點坐標為 \blank 。`,'(3,2)'],
     [R`多項式 $2x^3-5x^2+1$ 除以 $x-2$ 的商式為 \blank 。`,R`2x^2-x-2`,'5'],
     [R`不等式 $(x-1)(x-4)<0$ 的解為 \blank 。`,'1<x<4'],
     [R`三次函數 $y=(x-2)^3+3(x-2)+1$ 圖形的對稱中心為 \blank ，在 $x=2$ 附近的一次近似為 $y=$ \blank 。`,R`(2,1)； 3x-5`],
     [R`設 $f(x)=x^2+ax+b$，若 $f(1)=0$ 且 $f(2)=3$，則數對 $(a,b)=$ \blank 。`,'(0,-1)'],
     [R`函數 $y=-2(x+1)^2+7$ 在 $0\le x\le 2$ 的最大值為 \blank 。`,'5','2'],
     [R`寫出一個以 $1$、$-2$、$3$ 為根且首項係數為 $1$ 的三次多項式： \blank 。`,R`(x-1)(x+2)(x-3)`,'line']
    ].forEach(a=>add(...a));
  }else for(let i=0;i<5;i++)add(R`題目 \blank 。`,'');
  S.sections.push(s1);
}

function qzWrapCols(root,from){
  if(!qzTwo())return;
  if(!qzSpan())from=0;
  const box=h('div',{class:'qz-cols'+(getQuiz().rule?' rule':'')});
  box.append(...[...root.childNodes].slice(from));root.append(box);
}

function qzPicker(q){
  const wrap=h('span',{class:'qz-pick'});
  const draw=focus=>{
    const v=qzWidth(q.blankW),custom=!!v&&!QZ_W.some(x=>x[0]===v),def=qzBlankDef();
    const defName=(QZ_W.find(x=>x[0]===def)||[0,def+' cm'])[1];
    const sel=h('select',{class:'qz-sel','aria-label':'這一題的底線寬度'},h('option',{value:''},'跟全卷：'+defName),...QZ_W.map(([k,n])=>h('option',{value:k},n)),h('option',{value:'custom'},'自訂公分數'));
    sel.value=custom?'custom':v;
    sel.addEventListener('change',()=>{if(sel.value==='custom')q.blankW='4';else if(sel.value)q.blankW=sel.value;else delete q.blankW;changed();draw(true);});
    const kids=[h('span',{class:'hint'},'底線寬度'),sel];
    if(custom){
      const cm=h('input',{type:'number',class:'qz-cm',min:1,max:16,step:.5,value:v,'aria-label':'這一題的底線寬度（公分）'});
      cm.addEventListener('input',()=>{const n=qzWidth(cm.value);if(n&&parseFloat(cm.value)>=1){q.blankW=n;changed();}});
      cm.addEventListener('change',()=>{cm.value=qzWidth(q.blankW);});
      kids.push(cm,'cm');
    }
    wrap.replaceChildren(...kids);if(focus)sel.focus({preventScroll:true});
  };
  draw();return wrap;
}

function tuneHeadQuiz(ctx){
  const C=S.cfg,head=ctx.head;let qzPage=null,qzBlank=[];
    const Q=getQuiz(),keep=head.firstElementChild,tc=keep.querySelector('#cfg_toCustom');if(tc)tc.remove();
    const title=head.children[1];
    const custom=!QZ_W.some(x=>x[0]===Q.blank);
    const sel=h('select',{id:'cfg_qzBlank'},...QZ_W.map(([v,n])=>h('option',{value:v},n)),h('option',{value:'custom'},'自訂公分數'));
    sel.value=custom?'custom':Q.blank;
    const cm=h('input',{type:'number',id:'cfg_qzBlankCm',min:1,max:16,step:.5,value:custom?Q.blank:'4','aria-label':'自訂底線寬度（公分）'});
    sel.addEventListener('change',()=>{Q.blank=sel.value==='custom'?(qzWidth(cm.value)||'4'):sel.value;changed();rerender();rebuildHead();});
    cm.addEventListener('change',()=>{Q.blank=qzWidth(cm.value)||'4';changed();rerender();rebuildHead();});
    head.replaceChildren(keep,title,
      sgroup('小考版頭',
        field('卷名（標題最後面）',bindInput(Q,'name',{id:'cfg_qzName',after:changed}),'標題依序是：校名、學年度與上下學期、年級科目、命題範圍、卷名。空白的欄位不印。'),
        ),
      sgroup('紙張版面',qzPagePicker(),
        ...(qzTwo()?[h('label',{class:'chk',style:'padding:4px 0'},bindInput(Q,'rule',{id:'cfg_qzRule',type:'check',after:changed}),'兩欄中間畫分隔線'),
          ...(qzLand()?[h('label',{class:'chk',style:'padding:4px 0'},bindInput(Q,'span',{id:'cfg_qzSpan',type:'check',after:()=>{changed();settingsBuilt=false;rerender();buildSettings();
              const e=document.getElementById('cfg_qzSpan');if(e)e.focus({preventScroll:true});}}),'版頭橫跨整頁（沒勾就放在第一頁左欄）')]:[]),
          h('div',{class:'hint'},(qzLand()?'':'版頭橫跨整頁。')+'題目先排左欄再排右欄。雙欄時勾「此題後換頁」會換到下一欄。')]:[])));

    qzPage=head.lastElementChild;qzPage.remove();
    qzBlank=[field('底線預設寬度',sel,'整份考卷用這個寬度；個別題目可以在題目欄的「底線寬度」另外選。'),...(custom?[field('寬度（公分，1～16）',cm)]:[])];
    ['cfg_examType','cfg_titleSuffix'].forEach(id=>{const el=head.querySelector('#'+id),f=el&&el.closest('.f');if(f)f.style.display='none';});
    ctx.qzPage=qzPage;ctx.qzBlank=qzBlank;
}

const LAYOUT_QUIZ={name:'小考版型（兩行版頭、底線填空）',packClean:(d,o)=>{if(isObj(d.quiz))o.quiz={name:typeof d.quiz.name==='string'?d.quiz.name.slice(0,60):'平時考',blank:qzWidth(d.quiz.blank)||'3',orient:d.quiz.orient==='l'?'l':'p',cols:d.quiz.cols===2?2:1,rule:d.quiz.rule!==false,span:d.quiz.span===true};},packSave:(C,d)=>{d.quiz=clone(getQuiz());},tuneHead:ctx=>tuneHeadQuiz(ctx),headEl:()=>quizHeadEl(),idRow:true,quiz:true,line:true};
