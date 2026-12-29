/* ============================================================
 * 檢查｜大題檢查（來源：某一個大題的設定）
 * ------------------------------------------------------------
 * 簽名 (rep, c)：c.s 是大題，c.env 是全卷作答方式旗標。
 * ============================================================ */

// 配分：有題目沒配分；或大題標題印了「每題 N 分」，但某些題的「這題配分」不同。
function chkSectionPoints(rep,c){
  if(ptsHidden())return;
  const {s,env}=c,has=v=>String(v==null?'':v).trim()!=='';
  const on=s.qs.filter(q=>q.inc!==false&&q.kind!=='group');
  const none=on.filter(q=>!has(q.pts)&&!has(s.pts));
  const diff=has(s.pts)?on.filter(q=>has(q.pts)&&num(q.pts)!==num(s.pts)&&!ptsNoteTxt(q,s)):[];
  const name=noBox(s.name),unit=ptsUnit(s);
  if(none.length&&!(env.quiz&&none.length===on.length))
    rep.add(`大題「${name}」有 ${none.length} 題還沒有配分。整個大題同分就到「作答與配分」填「每${unit}配分」；各題分數不同就到各題填「這題配分」。考卷不想印分數，就把「作答與配分」的「考卷上的分數」改成「不自動印」。`,{q:none[0].id,f:'pts'});
  if(diff.length)
    rep.add(`大題「${name}」的標題會印「每${unit} ${s.pts} 分」，但有 ${diff.length} 題的「這題配分」不同。各題分數不同時，請把「每${unit}配分」留空。`,{cfg:'cfg_secpts_'+s.id,pane:'opt'});
}

// 整個大題的題目都沒排進考卷。
function chkSectionEmpty(rep,c){
  const {s,env}=c;
  if(env.gs||!s.qs.every(q=>q.inc===false))return;
  rep.add(`大題「${noBox(s.name)}」沒有排進考卷的題目。`,{s:s.id,later:!s.qs.length});
}
