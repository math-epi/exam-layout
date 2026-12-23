// © math.epi
// 混合題的小題：一鍵改題型（單選、多選、選填、非選擇）。
// 改之前把這個題型的題目、解答、選項、詳解記在 q.alts[題型]，改回來時放回去；中間老師改過的欄位（跟 q.swOut 比較）以新的為準。
const SW_KINDS=['single','multi','fill','open'];
/** 可以改成哪些題型；計算證明題改掉之後還能改回來。 */
const swTargets=q=>q.kind==='calc'||(q.alts&&q.alts.calc)?[...SW_KINDS,'calc']:SW_KINDS;
/** 拿掉和新題型不合的標註，例如改成選填題後的「(非選擇題)」。 */
const swLabel=(t,to)=>t.replace(new RegExp(MIX_LABEL.source,'g'),(m,k)=>(to==='single'?/單/:to==='multi'?/多|複/:to==='fill'?/填/:/非|計算|證明|作圖/).test(k)?m:'').replace(/[ \u3000]+$/,'');
const SW_ANS=/^答[：:][ \t]*([^\n]*)(?:\n|$)/;
const swCard=()=>S.cfg.card==='math'&&!lineFill();

/** 一個答案 → {ans 解答欄的寫法, unit 單位}；分不出單一答案，或畫卡時有不能畫卡的內容，回傳 null。 */
function swFillAns(t){
  let s=String(t||'').trim().replace(/。$/,''),unit='',m;
  s=s.replace(/[(（]([^()（）$]{1,8})[)）]$/,'$1'); // 1350(萬人) → 1350 萬人
  const u=/^[\u3400-\u9fffA-Za-z\/％%°²³]{0,8}$/;
  if(m=s.match(/^(?:約|≈)?\s*\$([^$]+)\$\s*([^$]*)$/)){if(!u.test(m[2].trim()))return null;s=m[1].trim();unit=m[2].trim();}
  else if(m=s.match(/^(?:約|≈)?\s*([-−]?\d+(?:[.\/]\d+)?)\s*([^\d$]*)$/)){if(!u.test(m[2].trim()))return null;s=m[1];unit=m[2].trim();}
  else return null;
  if(!unit&&(m=s.match(/^(.*?)(?:\\[,;: ]|~|\s)*\\(?:text|mathrm)\s*\{([^{}]+)\}$/))&&m[1].trim()){s=m[1].trim();unit=m[2].trim();}
  if(!s||/\\ansep|[；;]/.test(s))return null;
  if(swCard()){
    const rest=s.replace(/\\(?:[dt]?frac|sqrt|pi|pm|left|right|circ|times|%|[,;: ])/g,'');
    if(/[^0-9+\-−.,:(){}\[\]^\s]/.test(rest)||!/\d/.test(rest))return null;
  }
  return {ans:s,unit};
}
/** 這一題目前的答案（文字，數學式用 $…$）。 */
function swAnswer(q){
  if(q.kind==='fill')return q.ans.trim()?q.ans.split(/[；;]|\\ansep/).map(s=>'$'+s.trim().replace(/\$/g,'')+'$').join('；'):'';
  if(isChoiceQ(q)){const L=parseChoiceAns(q.ans||'').filter(i=>i>=1&&i<=q.opts.length);return L.length===1&&!q.tf&&q.opts[L[0]-1].trim()?q.opts[L[0]-1].trim():'';}
  const m=String(q.sol||'').match(SW_ANS);return m?m[1].trim():String(q.ansText||'').trim();
}

const swPick=q=>({stem:q.stem,sol:q.sol||'',ans:q.ans||'',opts:(q.opts||[]).slice(),optFigs:(q.optFigs||[]).slice(),...(q.tf?{tf:true}:{}),...(q.ansText?{ansText:q.ansText}:{}),...(q.swTail?{tail:q.swTail}:{})});
/** 把小題 q 改成題型 to；回傳要告訴老師的話。 */
function switchKind(q,to){
  const from=q.kind;if(from===to||!swTargets(q).includes(to))return '';
  const answer=swAnswer(q),old=swPick(q),alts={...q.alts},out=q.swOut,choice=k=>k==='single'||k==='multi';
  // 上次改題型之後老師改過的欄位，記住的舊內容就不能再用（清成 null）
  if(out){
    const edAns=out.ans!==old.ans||JSON.stringify(out.opts)!==JSON.stringify(old.opts);
    Object.keys(alts).forEach(k=>{const v=alts[k]={...alts[k]};
      if(out.stem!==old.stem)v.stem=null;
      if(out.sol!==old.sol||edAns)v.sol=null;
      if(edAns){delete v.ansText;if(k==='fill'&&answer)v.ans='';}
    });
  }
  const back=alts[to];let msg='';
  q.kind=to;delete q.tf;delete q.swTail;
  const now=old.tail&&old.stem.endsWith(old.tail)?old.stem.slice(0,-old.tail.length):old.stem;
  q.stem=back&&back.stem!=null?back.stem:swLabel(now,to);
  q.sol=back&&back.sol!=null?back.sol:old.sol;
  if(back&&back.ansText)q.ansText=back.ansText;else if(!isUnedited(out,old))delete q.ansText;
  if(choice(from)&&choice(to)){
    if(old.tf){q.opts=back&&back.opts.length?back.opts.slice():newQ(to).opts;q.ans=back?back.ans:'';}
    const n=parseChoiceAns(q.ans||'').length;
    msg=!n?'請填選項和解答。':to==='single'&&n>1?'解答還有好幾個選項，請改成一個。':'';
  }else if(to==='fill')msg=swToFill(q,back,answer);
  else if(choice(to)){
    q.ans=back?back.ans:'';q.opts=back?back.opts.slice():[];q.optFigs=back?back.optFigs.slice():[];
    if(back&&back.tf)q.tf=true;
    if(!q.opts.length){
      const o=mixOptions(q.stem);
      if(o&&o.options.length){q.stem=o.stem;q.opts=o.options;const L=answer.replace(/[$(（)）、，,。\s]/g,'');if(/^[A-J]+$/.test(L))q.ans=bankAnswer({answer:L},'multi');}
      else q.opts=newQ(to).opts;
    }
    if(!q.opts.some(s=>s.trim())&&!q.tf)msg='請填選項和解答。';else if(!q.ans.trim())msg='請填解答。';
  }else{
    q.ans='';q.opts=[];q.optFigs=[];
    if(!(num(q.space)>0))q.space='60';
    // 非選擇題沒有解答欄，詳解裡要看得到答案
    if(!(back&&back.sol!=null)&&answer&&!SW_ANS.test(q.sol)&&!q.sol.includes(answer))q.sol='答：'+answer+(q.sol?'\n'+q.sol:'');
  }
  delete alts[to];alts[from]=old;q.alts=alts;
  q.swOut={stem:q.stem,sol:q.sol,ans:q.ans,opts:q.opts.slice()};
  return '已改成'+kn(to)+'。'+msg;
}
const isUnedited=(out,old)=>!out||out.ans===old.ans&&out.sol===old.sol;
/** 改成選填題：放好空格、帶入答案；答案不適合時留空，請老師填。 */
function swToFill(q,back,answer){
  q.opts=[];q.optFigs=[];q.ans='';
  if(back&&back.ans.trim()){
    q.ans=back.ans;
    if(back.tail&&(back.stem!=null||!mixBlanks(q.stem))){q.swTail=back.tail;if(back.stem==null)q.stem=q.stem.replace(/\s+$/,'')+back.tail;}
    else if(!mixBlanks(q.stem))swTail(q,'');
    return '已放回之前的解答，請核對。';
  }
  const n=mixBlanks(q.stem);let L=null;
  if(n){const t=answer&&mixFill(q.stem,answer);if(t)L=t.split('；').map(swFillAns);else if(n===1)L=[swFillAns(answer)];}
  else L=[swFillAns(answer)];
  const ok=!!L&&L.every(Boolean);
  if(!n)swTail(q,ok?L[0].unit:'');
  if(!ok)return answer?'原本的答案不適合直接變成作答格，請自己填解答。':'找不到這一題的答案，請自己填解答。';
  q.ans=L.map(x=>x.ans).join('；');
  // 解答欄已經有答案，詳解開頭的「答：」不用再印一次
  q.sol=q.sol.replace(SW_ANS,'');
  // 答案有單位，空格後面卻沒有印
  const lost=n?L.map(x=>x.unit).filter(u=>u&&!q.stem.split(/\\blank(?![A-Za-z])/).slice(1).some(t=>t.replace(/^[\s$]+/,'').startsWith(u))):[];
  return '已依答案帶入解答，請核對空格的位置。'+(lost.length?'原本答案有單位「'+lost.join('、')+'」，請確認題目有沒有寫。':'');
}
/** 題目沒有空格時，加在最後面。 */
function swTail(q,unit){q.swTail=' \\blank '+unit+'。';q.stem=q.stem.replace(/\s+$/,'')+q.swTail;}

/** 題目卡上的「題型」按鈕列；只有混合題的小題才有。 */
function kindBar(s,q){
  if(s.type!=='mixed'||q.kind==='group')return null;
  const L=swTargets(q);
  return h('div',{class:'q-kinds',role:'group','aria-label':'這一小題的題型'},h('span',{class:'hint'},'題型'),
    L.map(k=>h('button',{class:'btn small',type:'button','data-kind':k,'aria-pressed':String(q.kind===k),title:q.kind===k?'目前的題型':'把這一小題改成'+kn(k)+'；題目、解答、詳解都會留著，可以再改回來',onclick:()=>{
      if(q.kind===k)return;
      HIST.commit();const msg=switchKind(q,k);if(/請/.test(msg))q.collapsed=false;
      lastFocusQ=q.id;changed();rerender(true);HIST.commit();
      toast(msg,()=>HIST.undo());
    }},q.kind===k&&q.tf?'是非題':kn(k))));
}
