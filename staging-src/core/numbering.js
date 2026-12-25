/* ============================================================
 * 版面計算核心｜題號、答案卡格子、配分合計
 * ------------------------------------------------------------
 * compute() 把所有大題、題目編成題號，算出答案卡列號與配分合計，
 * 預覽與 LaTeX 輸出都依它的結果；編完再交給檢查模組（checks/index.js）。
 *
 * 流程：
 *   computeEnv()          決定這份考卷的作答方式旗標（畫不畫卡、連續編號、混合卡…）
 *   逐大題 beginSection() 建立這個大題的計數（每大題重編？合計多少？）
 *     逐題 numberQuestion()  依題型交給 numberChoice / numberFill / numberOpen / 題幹敘述
 *                            再由 finalLabel() 決定最後印出來的題號
 *   runChecks()           檢查提醒（見 checks/index.js）
 *
 * 計數器（全卷共用，叫 n）：
 *   n.gn 連續題號   n.qn 答案卡格號   n.fl 選填與混合題字母   n.el 答案卷格字母   n.total 全卷配分
 * 大題計數（sec）：
 *   sec.open 非選擇題序號   sec.sn 每大題重編的序號   sec.count 題數   sec.sum 配分合計   sec.own 是否每大題重編
 * ============================================================ */

// 這份考卷的作答方式旗標；編號與檢查都依它。
function computeEnv(){
  const gs=isGsat(),gnew=isGsNew(),quiz=isQuiz(),ex2=isEx2(),nc=noCard(),sheet=sheetOn();
  const mix=mixOn(),numCont=(nc||mix)&&S.cfg.numCont===true;
  const perSec=nc&&!numCont,cont=numCont,seq=gnew||cont;
  const math=!nc&&(gs||S.cfg.card==='math'),fillCard=math&&!mix;
  return {gs,gnew,quiz,ex2,nc,sheet,mix,cont,perSec,seq,math,fillCard};
}

// 開始一個大題：整理題型、決定這個大題是否「每大題重新編號」。
function beginSection(s,env){
  if(s.type==='tf'||s.qs.some(q=>q.tf))tfNorm(s);
  const hasCardQ=env.mix&&s.qs.some(q=>q.inc!==false&&isChoiceQ(q));
  const own=env.perSec||(env.mix&&!env.cont&&!hasCardQ);
  return {s,own,open:0,sum:0,count:0,sn:0};
}

// 單選／多選題：佔答案卡一格。
function numberChoice(q,qi,sec,n,env,at){
  const s=sec.s;
  n.qn++;
  if(s.type==='mixed'){n.fl++;qi.label=fillLetter(n.fl)+'.';}else qi.label=n.qn+'.';
  qi.cardNo=n.qn;
  if(env.seq)qi.label=n.gn+'.';
  sec.count++;sec.sum+=ptsOf(q,s);
  qi.idx=parseChoiceAns(q.ans);
  if(env.mix){if(env.cont){n.qn=n.gn;qi.cardNo=n.gn;}qi.label=qi.cardNo+'.';}
  at[q.id]=env.perSec?`大題「${noBox(s.name)}」第 ${sec.sn+1} 題`:`第 ${env.cont?n.gn:n.qn} 題`;   // 檢查提醒用的位置說法
}

// 選填題：依解答佔若干答案卡格子；答案卷模式還要排每個空格的字母。
function numberFill(q,qi,sec,n,env,at){
  const s=sec.s;
  n.fl++;qi.label=fillLetter(n.fl)+'.';
  sec.count++;sec.sum+=ptsOf(q,s);
  const items=splitAns(normAns(q.ans,minusOf(q),sgnPos(q)));
  let used=0;items.forEach(it=>used+=slotCount(it));
  const blanks=blankCount(q.stem);
  at[q.id]=sec.own?`大題「${noBox(s.name)}」第 ${sec.sn+1} 題`:env.cont?`第 ${n.gn} 題`:env.mix?`第 ${n.qn+1} 題`:`${typeLabel('fill')} ${fillLetter(n.fl)} `;   // 檢查提醒用的位置說法
  qi.items=items;qi.used=used;
  if(env.fillCard&&used>0){qi.from=n.qn+1;qi.to=n.qn+used;n.qn+=used;}
  if(env.gnew){qi.label=n.gn+'.';qi.gq=((q.label||'').trim()||String(n.gn));}
  if(env.cont)qi.label=n.gn+'.';
  if(env.sheet)qi.letters=Array.from({length:blanks},()=>fillLetter(++n.el));
}

// 非選擇題（計算證明）：不佔答案卡。混合題裡接著前面的字母編（跟同一大題的選擇、選填一致），其他大題的序號在大題內遞增。
function numberOpen(q,qi,sec,n){
  if(sec.s.type==='mixed'){n.fl++;qi.label=fillLetter(n.fl)+'.';}else{sec.open++;qi.label=sec.open+'.';}
  sec.count++;sec.sum+=ptsOf(q,sec.s);
}

// 最後印出來的題號：連續編號、每大題重編、混合卡的非選擇題、老師自訂題號，依序覆蓋。
function finalLabel(q,qi,sec,n,env){
  if(env.seq&&(q.kind==='open'||q.kind==='calc'))qi.label=n.gn+'.';
  if(sec.own&&q.kind!=='group')qi.label=(++sec.sn)+'.';
  else if(env.mix&&!env.cont&&q.kind!=='group'&&!isChoiceQ(q))qi.label=(++n.qn)+'.';
  if(q.kind!=='group'&&(q.label||'').trim())qi.label=q.label.trim()+'.';
}

// 替一道題編號：回傳這題的編號資料 qi。
function numberQuestion(q,sec,n,env,at){
  const qi={};
  if(env.seq&&q.kind!=='group')n.gn++;
  if(q.kind==='single'||q.kind==='multi')numberChoice(q,qi,sec,n,env,at);
  else if(q.kind==='fill')numberFill(q,qi,sec,n,env,at);
  else if(q.kind==='open'||q.kind==='calc')numberOpen(q,qi,sec,n);
  else qi.label='題幹敘述';
  finalLabel(q,qi,sec,n,env);
  return qi;
}

function compute(){
  const env=computeEnv();
  const n={gn:0,qn:0,fl:0,el:0,total:0};
  const info={},secs={},at={},secOwn={};
  S.sections.forEach((s,si)=>{
    const sec=beginSection(s,env);
    secOwn[s.id]=sec.own;
    s.qs.forEach(q=>{
      info[q.id]=q.inc===false?{off:true,label:'—'}:numberQuestion(q,sec,n,env,at);
    });
    secs[s.id]={sum:sec.sum,count:sec.count,no:CNUM[si]||String(si+1)};
    n.total+=sec.sum;
  });
  const {warns,gos}=runChecks({env,info,at,secOwn,secs,total:n.total,qn:n.qn});
  return {info,secs,warns,gos,total:n.total,qn:n.qn};
}
