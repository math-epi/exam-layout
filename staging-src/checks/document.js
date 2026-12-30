/* ============================================================
 * 檢查｜全卷檢查（來源：整份考卷的設定與合計）
 * ------------------------------------------------------------
 * 簽名 (rep, c)：
 *   c.env     作答方式旗標（見 checks/index.js）
 *   c.total   全卷配分合計
 *   c.secs    各大題的合計（{sum,count,no}）
 *   c.qn      答案卡用掉的格數
 * ============================================================ */

// 數學卡格數不夠。
function chkCardSlots(rep,c){
  const {env,qn}=c,slots=cardSlots();
  if(env.gnew||!env.math||qn<=slots)return;
  rep.add(`數學卡的答案只有 ${slots} 格（可在「作答與配分」設定修改數學卡格數），目前選擇題與選填格子共 ${qn} 格，超過 ${qn-slots} 格。第 ${slots+1} 格起不會畫圈圈編號，請減少題數或選填的格子數。`,{cfg:'cfg_cardSlots'});
}

// 完全沒有題目。
function chkNoQuestion(rep){
  if(S.sections.some(s=>s.qs.some(q=>q.inc!==false)))return;
  rep.add('目前沒有題目，編譯或列印只會得到版頭。',{later:true});
}

// 全卷配分合計和設定的滿分不符。
function chkTotalScore(rep,c){
  const {total,secs}=c,expected=S.cfg.expectedTotal.trim();
  if(expected===''||num(expected)===total||(ptsHidden()&&!total))return;
  const parts=S.sections.filter(s=>s.qs.some(q=>q.inc!==false&&q.kind!=='group'))
    .map(s=>`${secs[s.id].no}.${noBox(s.name)} ${fmt(secs[s.id].sum)} 分`).join('、');
  const diff=Math.abs(total-num(expected));
  rep.add(`全卷配分合計 ${fmt(total)} 分，與設定的滿分 ${expected} 分不符（${total>num(expected)?'多':'少'}了 ${fmt(diff)} 分）。合計包含各題單獨設定的配分。各大題：${parts}。`,{cfg:'cfg_expectedTotal'});
}

// 還沒填學校名稱：大標題用了【學校】標記，或版頭本來就會印校名。
function chkSchoolName(rep,c){
  const {env}=c,cfg=S.cfg,free=cfg.titleMode==='free';
  if(env.gs||cfg.schoolHide||cval(cfg.school))return;
  if(free&&!String(cfg.titleText).includes('【學校】'))return;
  if(free)rep.add('大標題用了【學校】標記，但還沒有填學校名稱，目前會印「○○高級中學」（到「版頭與提醒」把大標題輸入方式改成「填空式」，填學校名稱）。',{cfg:'cfg_titleText'});
  else rep.add('還沒有填學校名稱，目前會印「○○高級中學」（考卷設定「版頭與提醒」；不想印校名可勾「不顯示校名」）。',{cfg:'cfg_school'});
}

// 大標題是空的（自訂版頭沒有標題格時不算）。
function chkTitleEmpty(rep,c){
  const {env}=c,cfg=S.cfg;
  if(env.gs||cfg.titleMode!=='free'||cval(freeTitle(cfg)))return;
  const hasTitleCell=!LAY(cfg).custom||getCust().rows.some(r=>r.cells.some(cell=>cell.type==='title'));
  if(hasTitleCell)rep.add('大標題是空的，列印時這一行不會印出任何字。',{cfg:'cfg_titleText'});
}

// 作答方式是不畫卡，試卷提醒卻還寫「答案卡／劃記」。
function chkNoCardNotes(rep,c){
  if(!c.env.nc||!noteList('top').some(x=>/答案卡|劃記|畫卡/.test(JSON.stringify(x))))return;
  rep.add('目前的作答方式是不畫卡，但試卷提醒還寫著「答案卡／劃記」，請直接在預覽上修改試卷提醒。',{cfg:'',pane:'head',sel:'#noteTop'});
}

// 答案卡說明文字的提醒（學測、小考、段考版頭不檢查）。
function chkCardText(rep,c){
  const {env}=c;
  if(env.gs||env.quiz||env.ex2)return;
  const text=cardTextWarn();
  if(text)rep.add(text,{cfg:'',pane:'head',sel:'.hdedit'});
}
