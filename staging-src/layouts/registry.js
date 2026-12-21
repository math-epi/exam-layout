function tuneHeadEx2(ctx){
  const C=S.cfg,head=ctx.head;
    const keep=head.children[0],title=head.children[1];head.replaceChildren(keep,title);
    const el=head.querySelector('#cfg_scope'),f=el&&el.closest('.f');if(f)f.style.display='none';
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
function tuneHeadGsat(ctx){
  const C=S.cfg,head=ctx.head,ans=ctx.ans;
    const G=getGs(),txt=(k,label,hint)=>field(label,bindInput(G,k,{id:'cfg_gs_'+k,after:changed}),hint);
    const area=(k,label,hint,rows)=>{const t=h('textarea',{id:'cfg_gs_'+k,rows:rows||10,spellcheck:'false',style:'width:100%'});t.value=G[k];t.addEventListener('input',()=>{G[k]=t.value;changed();});return field(label,t,hint);};
    const chk=(k,label)=>h('label',{class:'chk',style:'padding:4px 0'},bindInput(G,k,{id:'cfg_gs_'+k,type:'check',after:changed}),label);
    const keep=head.firstElementChild,tc=keep.querySelector('#cfg_toCustom');if(tc)tc.remove();
    head.replaceChildren(keep,
      sgroup('封面',chk('cover','印封面'),h('div',{class:'hint',id:'cfg_gsHint'},'考試名稱、科目、簽名提醒、注意事項標題：直接點右邊預覽上的封面修改。'),
        area('notice','考試時間與作答注意事項','一行一段。「・」開頭是條列；$…$ 是數學式；\\gsc{18} 或 \\gsc{18-1} 是圓圈列號；整行寫【卡:18:3】會畫出第 18 列塗 3 的畫卡示意。',14),
        h('button',{type:'button',class:'btn small',onclick:()=>{G.notice=gsDefaults().notice;changed();rebuildHead();}},'還原預設注意事項')),

      '');
    ans.push(sgroup('作答空間',field('每題基本作答空間（mm）',bindInput(G,'qmin',{id:'cfg_gs_qmin',type:'number',int:true,min:0,max:200,after:changed}),'題目很短也會留到這個高度，讓學生有地方計算；頁面剩下的高度不夠時，整題移到下一頁。0＝不保留。混合題的子題照各題的作答留白。')));
    if(LAY(C).cardSlots)ans.push(sgroup('數學卡',field('數學卡格數（題號上限）',bindInput(C,'cardSlots',{id:'cfg_cardSlots',type:'number',int:true,min:1,max:999,after:changed}),'預設 50；有些學校的數學卡是 40 格或更多。')));
    head.append(
      sgroup('第 2 頁起的頁首',h('div',{class:'hint',id:'cfg_gsHint2'},'考試年度、科目、中間提醒：直接點右邊預覽上的頁首修改（沒印封面時，預覽最上方就是頁首）。')),
      sgroup('卷末參考公式',chk('refOn','印參考公式頁'),txt('refTitle','標題'),area('ref','內容','一行一段，「1.」開頭是編號項目，$…$ 是數學式。',12),
        h('button',{type:'button',class:'btn small',onclick:()=>{G.ref=GS_REF;changed();rebuildHead();}},'還原預設參考公式')),
      h('div',{class:'hint'},'這個版型固定用 A4。大題的「部分標題」到「本試卷題型」視窗填。'));
  }
// 版型登錄表：每種版型自己宣告名稱、特性與進入／離開時的動作；引擎只問特性，不再比對版型名字。
// 新增版型＝在這裡加一筆（再加對應的版頭繪製），不必到處改 if。
const LAYOUTS={
  three:{name:'三列版型',titleFit:true,titleSimple:true},
  title:{name:'兩列版型',idRow:true,titleFit:true,solo:true,two:true,texPre:st=>{st.push('  header-style = title,');}},
  exam2:{name:'段考版型：兩列無框（附答案卷）',tuneHead:ctx=>tuneHeadEx2(ctx),headEl:()=>ex2HeadEl(),idRow:true,ex2:true,line:true,two:true,enter:()=>ex2Apply(),leave:()=>ex2Leave(),enterMsg:'已套用段考版型：紙張 B4、不讀卡、選項用 (A)(B)、附答案卷。題目沒有變動。'},
  custom:{name:'自訂版型',custom:true,packClean:(d,o)=>{
    if(!validCust(d.custom))return false;
    o.custom=clone(d.custom);o.customDrafts={};
    packCapCust(o.custom);
    if(isObj(d.customDrafts))CU_SRC.forEach(([k])=>{if(validCust(d.customDrafts[k])){o.customDrafts[k]=clone(d.customDrafts[k]);packCapCust(o.customDrafts[k]);}});
    const keep=S.cfg;
    try{S.cfg=Object.assign({},keep,clone(o));customHdEl(false);}catch(e){return false;}finally{S.cfg=keep;}
  },packSave:(C,d)=>{getCust();d.custom=clone(C.custom);d.customDrafts=clone(C.customDrafts||{});},headEl:HDE=>customHdEl(HDE,HDE?custToggle:undefined),texPost:st=>{const U=getCust();
    st.push('  header-style = custom,',`  header-line-style = ${pickOf(LINE_STYLES,U.style,'solid')},`,`  header-line-width = ${LINE_PT[U.width]||'1pt'},`,`  header-line-color = ${pickOf(LINE_COLORS,U.color,'blue')},`,`  custom-header = {${customTex()}},`);},enter:()=>{if(!S.cfg.custom){S.cfg.custom=newCust('own');S.cfg.custom.rows.forEach(evenRow);}}},
  quiz:{name:'小考版型（兩行版頭、底線填空）',packClean:(d,o)=>{if(isObj(d.quiz))o.quiz={name:typeof d.quiz.name==='string'?d.quiz.name.slice(0,60):'平時考',blank:qzWidth(d.quiz.blank)||'3',orient:d.quiz.orient==='l'?'l':'p',cols:d.quiz.cols===2?2:1,rule:d.quiz.rule!==false,span:d.quiz.span===true};},packSave:(C,d)=>{d.quiz=clone(getQuiz());},tuneHead:ctx=>tuneHeadQuiz(ctx),headEl:()=>quizHeadEl(),idRow:true,quiz:true,line:true},
  gsatc:{name:'學測模擬考版型（傳統圈號）',gsat:true,packClean:(d,o)=>{o.gsat=cleanGs(d.gsat);},packSave:(C,d)=>{d.gsat=clone(getGs());},cardSlots:true,tuneHead:ctx=>tuneHeadGsat(ctx),headEl:()=>getGs().cover?gsCoverEl():gsHeadEl(1,1)},
  gsat:{name:'學測模擬考版型（大考中心新式）',gsat:true,gsNew:true,packClean:(d,o)=>{o.gsat=cleanGs(d.gsat);},packSave:(C,d)=>{d.gsat=clone(getGs());},tuneHead:ctx=>tuneHeadGsat(ctx),headEl:()=>getGs().cover?gsCoverEl():gsHeadEl(1,1)}
};
const LAY=C=>LAYOUTS[(C&&C.hdStyle)||(S.cfg&&S.cfg.hdStyle)]||{};
const HD_STYLES=Object.keys(LAYOUTS).map(k=>[k,LAYOUTS[k].name]);