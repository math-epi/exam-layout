/* ============================================================
 * 輸出｜LaTeX（genTex）
 * ------------------------------------------------------------
 * genTex() 把目前的考卷（S）變成一份 .tex 文字。流程分四步：
 *   1. texContext()        把這次輸出會用到的判斷（版型、答案卡、讀卡…）算好，放進一個 X 物件，後面的函式都靠它。
 *   2. texClassOptions(X)  \ExamSetup{…} 裡的所有選項（學校、版頭、框線、配分、頁首頁尾、字型…）。
 *   3. texPreamble(X)／texBody(X)／texTail(X)  檔頭、各大題與題目、卷末與答案卡。
 *   4. texQuizColumns(X)   小考版型的雙欄後處理。
 * 每個函式只做一件事；選項的次序會影響輸出，所以不要隨意調換。
 * ============================================================ */

/** 一行 ExamSetup 選項：  key = {value}, */
function texKv(k,v){return `  ${k} = {${v}},`;}

/** 這次輸出要用到的判斷與資料：X.L 是輸出的行（陣列），X.marks 是各題從哪一行開始，X.B 是換頁與計算題的暫存狀態。 */
function texContext(){
  const C=S.cfg,L=[],gs=GS_ST(layoutKeyOf(C)),gnew=LAY(C).gsNew,quiz=LAY(C).quiz,ex2=LAY(C).ex2,line=quiz||ex2,sheet=sheetOn(),nc=noCard(),mix=mixOn(),lf=nc||mix,comp=gs||lf?compute():null,gsec=gs?gsSections(comp):null;
  return {C,L,marks:[],gs,gnew,quiz,ex2,line,sheet,nc,mix,lf,comp,gsec,B:{pend:false,inCalc:false}};
}

/** 記下接下來輸出的是哪個大題、哪一題或哪一段，編譯出錯時用來指出位置（見 output/texplace.js）。 */
function texMark(X,kind,s,q){X.marks.push({at:X.L.length,kind,s,q});}

/**
 * 學校、年級、科目等基本欄位、讀卡、版頭樣式（含各版型自己加的選項）。
 */
function texOptSchoolAndHeader(X,st){
  const {C}=X;
  st.push(texKv('school',plainEsc(schoolOf(C))),texKv('year',plainEsc(C.year)),texKv('semester',plainEsc(C.semester)),texKv('exam-type',plainEsc(C.examType)),
    texKv('grade',plainEsc(C.grade)),texKv('subject',plainEsc(C.subject)),texKv('title-suffix',plainEsc(C.titleSuffix)),texKv('scope',plainEsc(C.scope)),
    `  card = ${C.card},`,...(C.card==='math'&&cardSlots()!==50?[`  card-slots = ${cardSlots()},`]:[]),`  recycle = ${C.recycle?'true':'false'},`,texKv('note',plainEsc(C.note)));
  if(LAY(C).texPre)LAY(C).texPre(st);
  if(C.titleFit&&LAY(C).titleFit)st.push('  title-fit = true,');
  if(ID_ROW_LAYOUTS.includes(layoutKeyOf(C))){const ip=idPosOf(C),it=idTextOf(C);if(ip!=='r2')st.push(`  id-position = ${ip},`);if(it)st.push(texKv('id-text',plainEsc(it)));}
  if(LAY(C).texPost)LAY(C).texPost(st);
}

/**
 * 數學式換行與各種框（說明框、文字框、提醒框）的線型、粗細、顏色。
 */
function texOptMathAndBoxes(X,st){
  const {C}=X;
  {const mb=mbOf();if(mb!=='tex')st.push(`  math-break = ${mb},`);}
  {const bs=pickOf(LINE_STYLES,C.boxStyle,'solid'),bw=pickOf(LINE_WIDTHS,C.boxW,'thin');
    if(bs!=='solid')st.push(`  box-style = ${bs},`);if(bw!=='thin')st.push(`  box-width = ${BOX_PT[bw]},`);
    [['D','desc'],['T','text'],['N','note']].forEach(([K,n])=>{const a=C['boxStyle'+K],b=C['boxW'+K];if(LINE_STYLES.some(x=>x[0]===a))st.push(`  ${n}-box-style = ${a},`);if(b&&BOX_PT[b])st.push(`  ${n}-box-width = ${BOX_PT[b]},`);const c=C['boxColor'+K];if(c==='black'||c==='blue')st.push(`  ${n}-box-color = ${c},`);});
    if(C.boxColor==='blue')st.push('  box-color = blue,');
    if(descBoxPos()==='flush')st.push('  desc-box-pos = flush,');}
  if(!isGsNew()){const qi=qnumIndent();if(qi===0)st.push('  qnum-pos = flush,');else if(qi!==2)st.push(`  qnum-indent = ${qi}em,`);}
}

/**
 * 整頁外框。
 */
function texOptFrame(X,st){
  const {C}=X;
  if(C.frameOn)st.push('  page-frame = true,',`  frame-style = ${pickOf(LINE_STYLES,C.frameStyle,'solid')},`,`  frame-width = ${LINE_PT[C.frameW]||'1pt'},`,`  frame-color = ${pickOf(LINE_COLORS,C.frameColor,'black')},`);
}

/**
 * 自由標題、隱藏校名、清空提醒。
 */
function texOptTitle(X,st){
  const {C}=X;
  if(C.titleMode==='free')st.push(texKv('title',plainEsc(freeTitle(C)).split('$').map((x,i)=>i%2?x:x.replace(/ /g,'\\ ')).join('$')||'~'));
  if(C.schoolHide&&C.titleMode!=='free'){const i=st.findIndex(x=>x.startsWith('  school = '));st[i]=texKv('school','');}
  st.push(texKv('notice',''));
}

/**
 * 選項樣式與個數、各題型配分、計算題、紙張。
 */
function texOptPoints(X,st){
  const {C}=X;
  st.push(`  option-style = ${C.optStyle},`,`  multi-options = ${C.multiN},`,`  single-options = ${C.singleN},`,
    `  multi-pts = ${C.multiPts||0},`,`  single-pts = ${C.singlePts||0},`,`  fill-pts = ${C.fillPts||0},`,texKv('fill-name',plainEsc(C.fillName||'選填題')));
  if(C.mixedPts!=='')st.push(`  mixed-pts = ${C.mixedPts},`);
  if(String(C.calcPts||'').trim()!=='')st.push(`  calc-pts = ${String(C.calcPts).trim()},`);
  if(num(C.calcRows)>0&&num(C.calcRows)!==6)st.push(`  calc-rows = ${Math.round(num(C.calcRows))},`);
  st.push(`  paper = ${C.paper},`);
}

/**
 * 向量與圈號樣式、版頭列數與重複、頁首頁尾。
 */
function texOptHeaderFooter(X,st){
  const {C}=X;
  st.push(`  vec-style = ${['classic','fixed','package'].includes(C.vecStyle)?C.vecStyle:'harpoon'},`,`  circle-style = ${C.circStyle==='classic'?'classic':'teacher'},`);
  if(C.hdRows&&C.hdRows!=='auto')st.push(`  header-rows = ${C.hdRows},`);
  if(C.hdRepeat===false)st.push('  header-repeat = false,');
  st.push('  page-format = none,',...hfTex(getHF(C)));
}

/**
 * 總分檢查、解答顏色、行距、字級、對齊、各種間距、字型、顯示答案。
 */
function texOptTypography(X,st){
  const {C,gs}=X;
  if(C.expectedTotal.trim()!=='')st.push(`  expected-total = ${C.expectedTotal.trim()},`);
  if(ansCol().toUpperCase()!==ANS_DEF)st.push(`  answer-color = {${ansRGB()}},`);
  if(C.lineSpacing.trim()!=='')st.push(`  line-spacing = ${C.lineSpacing.trim()},`);
  if(bodyPt(C)!==12)st.push(`  body-size = ${bodyPt(C)}pt,`);
  if(!gs&&(C.align==='l'||C.align==='r'))st.push(`  align = ${C.align==='l'?'left':'right'},`);
  if(C.flexLine===false)st.push('  flex-lines = false,');
  if(C.keepQ===false)st.push('  keep-questions = false,');
  if(num(C.choiceSkip)>0)st.push(`  choice-skip = ${num(C.choiceSkip)}pt,`);
  if(num(C.fillSkip)>0)st.push(`  fill-skip = ${num(C.fillSkip)}pt,`);
  if(C.secBefore!==''&&C.secBefore!=null&&!isNaN(parseFloat(C.secBefore)))st.push(`  section-before = ${num(C.secBefore)}pt,`);
  if(C.secAfter!==''&&C.secAfter!=null&&!isNaN(parseFloat(C.secAfter)))st.push(`  section-after = ${num(C.secAfter)}pt,`);
  if(optGapSet(C.optGapX))st.push(`  option-gap = ${num(C.optGapX)}pt,`);
  if(optGapSet(C.optGapY))st.push(`  option-row-gap = ${num(C.optGapY)}pt,`);
  if(num(C.stemSkip)>0)st.push(`  stem-skip = ${num(C.stemSkip)}pt,`);
  if(num(C.paraSkip)>0)st.push(`  para-skip = ${num(C.paraSkip)}pt,`);
  const fm={sans:'font-sans',sansBold:'font-sans-bold',serif:'font-serif',serifBold:'font-serif-bold',latin:'font-latin',math:'font-math'};
  for(const k in fm)if(C.fonts[k].trim())st.push(texKv(fm[k],C.fonts[k].trim()));
  if(C.showAnswers)st.push('  answers = true,');
}

/**
 * 學測版型：拿掉用不到的選項，補上學測固定的設定。
 */
function texAdjustGsat(X,st){
  const {C,gnew}=X;
    const drop=/^  (card|card-slots|paper|header-repeat|page-format|page-head-\w+|page-foot-\w+|page-frame|frame-\w+|option-style) =/;
    for(let i=st.length-1;i>=0;i--)if(drop.test(st[i])&&(gnew||!/^  card-slots =/.test(st[i])))st.splice(i,1);
    if(!st.some(x=>/^  line-spacing =/.test(x)))st.push('  line-spacing = 1.35,');
    st.push('  card = math,','  paper = a4,','  page-format = none,',`  option-style = ${C.optStyle==='letter'?'letter':'number'},`);
}

/**
 * 小考版型：拿掉不用的選項，改用小考的標題與版頭。
 */
function texAdjustQuiz(X,st){
  const {C}=X;
    for(let i=st.length-1;i>=0;i--)if(/^  (card|card-slots|header-style|header-rows|header-repeat|title) =/.test(st[i]))st.splice(i,1);
    const t=C.titleMode==='free'?plainEsc(freeTitle(C)).split('$').map((x,i)=>i%2?x:x.replace(/ /g,'\\ ')).join('$')||'~':quizTitleGroups(C).map(x=>plainEsc(x)).join('\\quad ');
    if(qzLand())st[st.findIndex(x=>/^  paper =/.test(x))]='  paper = b4l,';
    st.push('  card = none,','  header-style = quiz,','  header-repeat = false,',texKv('title',t));
}

/**
 * 段考版型：拿掉不用的選項，改用段考的版頭。
 */
function texAdjustEx2(X,st){
    for(let i=st.length-1;i>=0;i--)if(/^  (card|card-slots|header-style|header-rows|header-repeat) =/.test(st[i]))st.splice(i,1);
    st.push('  card = none,','  header-style = exam,','  header-repeat = false,');
}

/**
 * 填充題空格寬度（不讀卡或混合卡片時）。
 */
function texOptBlankWidth(X,st){
  const {lf}=X;
  if(lf){const w=qzBlankDef();st.push(`  blank-width = {${w==='line'?'line':w+'cm'}},`);}
}

/** 全部 ExamSetup 選項（一行一項）。 */
function texClassOptions(X){
  const {gs,quiz,ex2,lf}=X,st=[];
  texOptSchoolAndHeader(X,st);
  texOptMathAndBoxes(X,st);
  texOptFrame(X,st);
  texOptTitle(X,st);
  texOptPoints(X,st);
  texOptHeaderFooter(X,st);
  texOptTypography(X,st);
  if(gs)texAdjustGsat(X,st);
  if(quiz)texAdjustQuiz(X,st);
  if(ex2)texAdjustEx2(X,st);
  if(lf)texOptBlankWidth(X,st);
  return st;
}

/**
 * 檔頭：documentclass、額外套件、ExamSetup、封面或版頭、卷首提醒。
 */
function texPreamble(X,st){
  const {L,gs,sheet,mix,lf,comp}=X;
  L.push('%!TEX program = xelatex','% 由「考卷排版工作台」產生。請與 examsheet.cls 放在同一個資料夾（Overleaf 同一個專案），用 XeLaTeX 編譯兩次。',
    '\\documentclass{examsheet}',...(figExtraLibs().length?['\\usetikzlibrary{'+figExtraLibs().join(',')+'}']:[]),...(S.sections.some(x=>x.qs.some(q=>q.inc!==false&&solOn(q)&&solBlocks(q.sol||'',q).some(b=>b.item)))?[SOL_ITEM_TEX]:[]),...(S.sections.some(x=>x.qs.some(q=>q.kind==='fill'&&normAns(q.ans,minusOf(q),sgnPos(q)).includes('\\snplus')))?['\\providecommand{\\snplus}{+} % 資料夾裡若是舊版 examsheet.cls 也能編譯']:[]),'',...(sheet?['\\providecommand{\\AsAns}[2]{\\underline{\\makebox[#1][c]{#2}}} % 資料夾裡若是舊版 examsheet.cls 也能編譯']:[]),...(sheet&&hasSheetBody(comp)?['\\ExamHasAnswerSheet']:[]),...(lf?['\\ExamFillLine',sheet?'\\ExamFillLetters':'\\ExamChoiceParen']:[]),...(mix?['\\ExamCardChoicesOnly']:[]),'\\ExamSetup{',...st,'}',...(gs?[gsSetupTex()]:[]),'','\\begin{document}',...(gs?(getGs().cover?gsCoverTex():[]):['\\examheader']),'');
  {const tn=noteList('top');if(tn.length)L.push('\\ExamTopNote{%',...noteTex(tn).map(x=>x+'%'),'}','');}
}

/** 還沒換頁的標記：上一個大題或題目要求「之後換頁」時，下一個輸出前先補 \newpage。 */
function texFlushPb(X){
  const {L,quiz,B}=X;
  if(B.pend){if(B.inCalc){L.push('\\calcflush');B.inCalc=false;}L.push(...(quiz&&qzTwo()?['\\ExamNoteFlush']:[]),'\\newpage','');B.pend=false;}
}

/**
 * 計算證明題兩格排一列，落單的一格要等到 \calcflush 才會印出來。
 * 混合題裡，計算證明題後面接別的題型時要先印，否則這一格會跑到後面的題目下面。
 */
function texFlushCalc(X,q){
  const {L,B}=X;
  if(B.inCalc&&q.kind!=='calc')L.push('\\calcflush','');
  B.inCalc=q.kind==='calc';
}

/** 題幹敘述是空的，也沒有圖：不輸出。 */
function texEmptyGroup(X,q){return q.kind==='group'&&!X.gnew&&!cval(q.stem)&&!figsOf(q).length;}

/** 學測大題若有最小高度，回傳它（沒有題目被選入時為 0）。 */
function texGsFirst(s){const mm=gsMinOf(s);return mm&&s.qs.some(q=>q.inc!==false)?mm:0;}


/**
 * 一個大題的標題列：\xxxsection[名稱、配分、說明…]（學測版型另有 \GsatPart 與 \GsatNeed）。
 */
function texSectionHead(X,s){
  const {L,gs,gnew,line,gsec}=X;
  const inCalc=s.type==='calc';
  X.B.inCalc=false;   // 上一個大題落單的方格，由大題標題指令自己印出來
  const cmd={multi:'\\multisection',single:'\\singlesection',tf:'\\singlesection',fill:'\\fillsection',mixed:'\\mixedsection',calc:'\\calcsection',custom:'\\examsection'}[s.type];
  const keys=[`name={${plainEsc(s.name)}}`,`pts={${s.pts}}`];
  if(inCalc)keys.push(`cols=${calcColsOf(s)}`);
  const perBk=perBlankSec(s);if(perBk)keys.push('unit={格}');
  {const dd=secDesc(s);if(dd)keys.push(`desc={${descBoxed(s)?descTex(dd):plainEsc(dd)}}`);else if(line||(s.type==='multi'&&(String(s.pts).trim()===''||ptsHidden())))keys.push('desc={}');if(ptsHidden())keys.push('no-pts');if(ptsBoxed(s))keys.push('pts-box');if(dd&&descBoxed(s))keys.push('desc-box');}
  if(gs){
    const g=gsec[s.id];
    if(texGsFirst(s))L.push(`\\GsatNeed{${texGsFirst(s)+30}mm}`);
    if(g.part)L.push(`\\GsatPart{${gsTx(g.part)}}`);
    const gk=[`name={${gsTx(g.title)}}`,`pts={${s.pts}}`,`desc={${gsTx(g.desc)}}`];
    if(inCalc)gk.push(`cols=${calcColsOf(s)}`);
    L.push('%% ===== '+s.name+' =====',`${!gnew?cmd:inCalc?'\\calcsection':'\\singlesection'}[${gk.join(', ')}]`,'');
  }else L.push('%% ===== '+s.name+' =====',`${cmd}[${keys.join(', ')}]`,'');
}

/**
 * 每一題共用的選項（label、對齊、行距、保持同頁、題前題後空白、分隔線）。
 */
function texQuestionOpts(X,s,q){
  const {gs,gnew,lf,comp}=X;
  const o=[];
  if((gnew||lf)&&q.kind!=='group')o.push('label={'+plainEsc(comp.info[q.id].label.replace(/\.$/,''))+'}');
  else if(q.kind!=='group'&&(q.label||'').trim())o.push('label={'+plainEsc(q.label.trim())+'}');
  if(!gs&&(q.align==='j'||q.align==='l'||q.align==='r'))o.push('align='+({j:'justify',l:'left',r:'right'})[q.align]);
  if(q.kind!=='group'&&lsOf(q))o.push('spread='+lsFmt(lsOf(q)));
  if(q.kind!=='group'&&!gs){if(q.keep==='yes'||q.keep==='no')o.push('keep='+q.keep);if(q.withNext)o.push('withnext');}
  if(gapOK(q)&&!gs){if(gapOf(q,'gapB'))o.push('before='+gapOf(q,'gapB')+'pt');if(gapOf(q,'gapA'))o.push('after='+gapOf(q,'gapA')+'pt');if(q.rule==='solid'||q.rule==='dashed')o.push('rule='+q.rule);}
  return o;
}

/**
 * 選擇題（單選、多選、是非）：\singlechoice／\multichoice 與選項、答案。
 */
function texChoiceQ(X,s,q,o){
  const {L}=X;
  o.push(`n=${q.opts.length}`);
  if(isTfQ(s,q))o.push('tf');
  if(q.pts!=='')o.push(`pts=${q.pts}`);
  if(q.cols>0)o.push(`cols=${q.cols}`);
  pushFig(q,o);
  if(solOn(q))L.push(`\\examsol{${solMetaTex(q)}${solTex(q.sol||'',q)}${solFigTex(q)}}`);

  L.push(`${q.kind==='multi'?'\\multichoice':'\\singlechoice'}[${o.join(', ')}]`,`  {${stemFigTex(q,plainBlankTex(rawEsc(qpT(q,q.stem).trim())).replace(/[ \t]*\n(?:[ \t]*\n)+/g,'\\par\\nobreak\n')+ptsNoteTxt(q,s))}}`);
  q.opts.forEach((x,i)=>{const ft=optFigTex(q,i);const tx=isTfQ(s,q)?'':plainBlankTex(rawEsc(qpT(q,x).trim()));L.push(`  {${tx}${ft?(tx?'\\quad ':'')+ft:''}}`);});
  L.push(`  {${q.ans.trim()}}`,'');
}

/**
 * 填充題：\fillin 與答案。
 */
function texFillQ(X,s,q,o){
  const {L,lf}=X;
  const perBk=perBlankSec(s);
  if(perBk&&(q.pts!==''||s.pts!==''))o.push(`pts=${fmt(ptsOf(q,s))}`);
  else if(q.pts!=='')o.push(`pts=${q.pts}`);
  if(lf&&qzWidth(q.blankW)){const w=qzWidth(q.blankW);o.push(`blank=${w==='line'?'line':w+'cm'}`);}
  pushFig(q,o);
  if(solOn(q))L.push(`\\examsol{${solMetaTex(q)}${solTex(q.sol||'',q)}${solFigTex(q)}}`);
  L.push(`\\fillin${o.length?'['+o.join(', ')+']':''}`,`  {${stemFigTex(q,rawEsc(qpT(q,q.stem).trim())+ptsNoteTxt(q,s))}}`,`  {${normAns(q.ans,minusOf(q),sgnPos(q)).trim()}}`,'');
}

/**
 * 非選擇題：\openq。
 */
function texOpenQ(X,s,q,o){
  const {L}=X;
  if(q.pts!=='')o.push(`pts=${q.pts}`);
  if(num(q.space)>0&&!solOn(q))o.push(`space=${num(q.space)}pt`);
  if(solOn(q))L.push(`\\examsol{${solMetaTex(q)}${solTex(q.sol||'',q)}${solFigTex(q)}}`);
  pushFig(q,o);
  L.push(`\\openq${o.length?'['+o.join(', ')+']':''}`,`  {${stemFigTex(q,plainBlankTex(rawEsc(qpT(q,q.stem).trim()))+ptsNoteTxt(q,s))}}`,'');
}

/**
 * 計算題：\calcq（含圖）。
 */
function texCalcQ(X,s,q,o){
  const {L}=X;
  o.push(`rows=${calcRows(q)}`);
  if(q.pts!=='')o.push(`pts=${q.pts}`);
  {const figs=figsOf(q),k=calcColsOf(s)===1?1:0.5;
    if(figs.length===1&&!figBelow(q)){const w=figWOf(q)/100*k;o.push('figure={'+figOneTex(figs[0],figFitR(q,figs[0]))+'}','figwidth='+(Math.round(w*1000)/1000)+'\\textwidth');}
    else if(figs.length>1&&!figBelow(q))o.push('figure={'+figGroupTex(q,figs,k)+'}','figwidth='+(Math.round(figGroupW(q,figs.length).total*k*1000)/1000)+'\\textwidth');}
  if(solOn(q))L.push(`\\examsol{${solMetaTex(q)}${solTex(q.sol||'',q)}${solFigTex(q,calcColsOf(s)===1?1:0.5)}}`);
  L.push(`\\calcq[${o.join(', ')}]`,`  {${stemFigTex(q,plainBlankTex(rawEsc(qpT(q,q.stem).trim()))+ptsNoteTxt(q,s),calcColsOf(s)===1?1:0.5)}}`,'');
}

/**
 * 題組的題幹敘述：\examgroup。
 */
function texGroupQ(X,s,q,o){
  const {L,gnew,comp}=X;
  pushFig(q,o);
  const gh=gnew?gsGroupHead(s,q,comp):'';
  L.push(`\\examgroup${o.length?'['+o.join(', ')+']':''}{${gh?gh+'\\\\\n':''}${stemFigTex(q,plainBlankTex(rawEsc(qpT(q,q.stem).trim())))}}`,'');
}

/** 一題：依題型輸出，再處理圖的下方留白、學測的題後空白、之後換頁。 */
function texQuestion(X,s,q){
  const {L,B}=X;
  if(q.inc===false)return;
  texFlushPb(X);
  if(!texEmptyGroup(X,q)){texFlushCalc(X,q);texMark(X,'q',s,q);}
  const qmin=q.kind==='group'?0:gsMinOf(s);
  if(qmin)L.push(`\\GsatQBegin{${qmin}mm}`);
  const o=texQuestionOpts(X,s,q);
  if(q.kind==='single'||q.kind==='multi')texChoiceQ(X,s,q,o);
  else if(q.kind==='fill')texFillQ(X,s,q,o);
  else if(q.kind==='open')texOpenQ(X,s,q,o);
  else if(q.kind==='calc')texCalcQ(X,s,q,o);
  else if(q.kind==='group'&&!texEmptyGroup(X,q))texGroupQ(X,s,q,o);
  if(figDrag(q)&&q.kind!=='calc'&&dgPlan(q,1).free.length){while(L[L.length-1]==='')L.pop();L.push(`\\ExamFigRoom{${q.figPad||0}em}`,'');}
  if(qmin){while(L[L.length-1]==='')L.pop();L.push(`\\GsatQEnd{${qmin}mm}`,'');}
  if(q.pbAfter)B.pend=true;
}

/** 所有大題與題目。 */
function texBody(X){
  const {gs,B}=X;
  S.sections.forEach(s=>{
    if(gs&&!s.qs.some(q=>q.inc!==false))return;
    texFlushPb(X);
    texMark(X,'sec',s);
    texSectionHead(X,s);
    s.qs.forEach(q=>texQuestion(X,s,q));
    if(s.pbAfter)B.pend=true;
  });
}

/**
 * 卷末提醒、學測參考表、沒有題目時的空白頁、答案卡、\end{document}。
 */
function texTail(X){
  const {C,L,gs,quiz,sheet,comp}=X;
  {const en=noteList('end');if(en.length){texMark(X,'end');const p=cleanPos(C.endPos)/100,f=v=>String(Math.round(v*100)/100);
    L.push(`\\ExamEndNote{${f(p)}}{${f(1-p)}}{%`,...noteTex(en).map(x=>x+'%'),'}','');}}
  if(gs&&gsHasRef()){texMark(X,'ref');L.push(...gsRefTex(),'');}
  {const b=L.indexOf('\\begin{document}');
    if(b>=0&&L.slice(b+1).every(x=>!x||x==='\\examheader'))L.push('\\mbox{} % 目前沒有題目：仍印出一張只有版頭的考卷','');}
  if(sheet&&hasSheetBody(comp)){texMark(X,'sheet');L.push(...sheetTex(C,comp,quiz));}
  texMark(X,'close');
  L.push('\\end{document}','');
}

/**
 * 小考版型雙欄：把版頭包進 \ExamTwoColumn（或放在左欄），並把 \textwidth 改成 \columnwidth。
 */
function texQuizColumns(X){
  const {L,quiz}=X;
  if(!(quiz&&qzTwo()))return;

  const a=L.indexOf('\\examheader'),b=L.findIndex((x,i)=>i>a&&x.startsWith('%% ====='));
  if(a>=0){
    const end=b<0?a+1:b,head=L.slice(a,end).filter(x=>x&&!x.startsWith('\\mbox{}'));
    const rw=getQuiz().rule?'0.4pt':'0pt';
    let from=a;
    if(qzSpan()){L.splice(a,end-a,`\\ExamTwoColumn{${rw}}{%`,...head.map(x=>x+(x.endsWith('%')?'':'%')),'}','');from=a+head.length+2;}
    else L.splice(a,0,`\\ExamTwoColumnLeft{${rw}}`);
    for(let i=from;i<L.length;i++)L[i]=L[i].split('\\textwidth').join('\\columnwidth');
  }
}

/** 底線裡再包顏色，或包很長的粗體、字級時：改成它們包在外面、底線包在裡面。
 *  底線套件把大括號裡的一段當成一整塊、不換行；線的顏色也要跟著那一段文字（和預覽、Word 相同）。 */
function texUlInside(t){
  if(!/\\CJKunder(?:line|dblline|wave)\{/.test(t))return t;
  const src=g=>t.slice(g.t==='fmt'?g.o:g.s,g.t==='fmt'?g.c+1:g.e);
  const walk=l=>l.map(g=>{
    if(g.t!=='fmt')return src(g);
    const ul=/^CJKunder(?:line|dblline|wave)$/.test(g.cmd),wrap=x=>x?`\\${g.cmd}{${x}}`:'';
    const long=k=>k.t==='fmt'&&(isColorCmd(k)||/^(?:textbf|Exam[UD][a-h])$/.test(k.cmd)&&k.c-k.cs>24);
    if(!ul||!g.kids.some(long))return `\\${g.cmd}{${walk(g.kids)}}`;
    let out='',run='';
    g.kids.forEach(k=>{if(!long(k)){run+=src(k);return;}out+=wrap(run)+`\\${k.cmd}{${walkUl(g.cmd,k.kids)}}`;run='';});
    return out+wrap(run);
  }).join('');
  const walkUl=(cmd,kids)=>{const x=`\\${cmd}{${kids.map(src).join('')}}`;return texUlInside(x);};
  return walk(richParse(t,0,t.length));
}

/** 底線、雙底線、波浪線裡的數學式：底線套件把一個算式當成一整塊，不會換行。在最外層的 \opbrk 拆成兩個算式，中間放 \ExamULbrk（可以換行）。 */
function texUlBreaks(t){
  if(!/\\CJKunder(?:line|dblline|wave)\{/.test(t))return t;
  const cuts=[];
  const walk=(l,ul)=>l.forEach(g=>{
    if(g.t==='fmt')walk(g.kids,/^CJKunder(?:line|dblline|wave)$/.test(g.cmd));   // 底線裡又包粗體的不拆：拆了後半段會變回細體
    else if(ul&&g.t==='math'&&g.w===1)for(let i=g.s+1,d=0;i<g.e-1;i++){
      if(t[i]==='{')d++;else if(t[i]==='}')d--;
      else if(t[i]==='\\'){if(!d&&/^\\opbrk(?![A-Za-z])/.test(t.slice(i,i+7)))cuts.push(i);i++;}
    }
  });
  walk(richParse(t,0,t.length),false);
  return cuts.reverse().reduce((s,i)=>s.slice(0,i)+'$\\ExamULbrk${}'+s.slice(i+6),t);
}

/** 數學式編輯器的顏色寫成 \\textcolor{#C00000}{…}；LaTeX 不能直接寫 #，換成類別檔的 \\ExamColor。當上下標時補一層大括號。 */
function texColors(t){
  const re=/([\^_]\s*)?\\textcolor\s*\{#([0-9A-Fa-f]{6})\}\s*(?=\{)/;let m;
  while((m=re.exec(t))){
    const o=m.index+m[0].length,c=matchBrace(t,o);if(c<0)break;
    const x=`\\ExamColor{${m[2].toUpperCase()}}${t.slice(o,c+1)}`;
    t=t.slice(0,m.index)+(m[1]?m[1]+'{'+x+'}':x)+t.slice(c+1);
  }
  return t;
}

/** 把目前的考卷輸出成一行一行的 LaTeX（X.L），以及各題的位置記號（X.marks）。 */
function texBuild(){
  const X=texContext();
  texPreamble(X,texClassOptions(X));
  texBody(X);
  texTail(X);
  const n=X.L.length;
  texQuizColumns(X);
  X.marks.forEach(m=>{m.at+=X.L.length-n;});   // 雙欄只改第一個大題前面的行，後面的整段往下移
  X.L=X.L.map(x=>texColors(texUlBreaks(texUlInside(texBraces(x)))));
  return X;
}

/** 把目前的考卷輸出成 LaTeX 文字。 */
function genTex(){return texBuild().L.join('\n');}