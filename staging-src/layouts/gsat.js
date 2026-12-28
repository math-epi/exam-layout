/* ============================================================
 * 版型｜學測模擬考（傳統圈號與大考中心新式）
 * ------------------------------------------------------------
 * 封面、注意事項、參考公式、頁首（gs*）、狀態（getGs／gsatState）、設定面板（tuneHeadGsat）。
 * 兩種學測版型共用同一份程式，登錄表裡差別只有 gsNew 旗標。
 * ============================================================ */

// © math.epi
const GS_NOTICE=String.raw`考試時間：100分鐘
作答方式：
・選擇（填）題用 2B 鉛筆在「答題卷」上作答；更正時以橡皮擦擦拭，切勿使用修正帶（液）。
・除題目另有規定外，非選擇題用筆尖較粗之黑色墨水的筆在「答題卷」上作答；更正時，可以使用修正帶（液）。
・考生須依上述規定劃記或作答，若未依規定而導致答案難以辨識或評閱時，恐將影響成績。
・答題卷每人一張，不得要求增補。
・選填題考生必須依各題的格式填答，且每一個列號只能在一個格子劃記。請仔細閱讀下面的例子。
　例：若答案格式是 $\dfrac{\gsc{18-1}}{\gsc{18-2}}$，而依題意計算出來的答案是 $\dfrac{3}{8}$，則考生必須分別在答題卷上的第 18-1 列的 3 與第 18-2 列的 8 劃記，如：
【卡:18-1:3】
【卡:18-2:8】
　例：若答案格式是 $\dfrac{\gsc{19-1}\,\gsc{19-2}}{50}$，而答案是 $\dfrac{-7}{50}$ 時，則考生必須分別在答題卷的第 19-1 列的 $-$ 與第 19-2 列的 7 劃記，如：
【卡:19-1:-】
【卡:19-2:7】
選擇（填）題計分方式：
・單選題：每題有 $n$ 個選項，其中只有一個是正確或最適當的選項。各題答對者，得該題的分數；答錯、未作答或劃記多於一個選項者，該題以零分計算。
・多選題：每題有 $n$ 個選項，其中至少有一個是正確的選項。各題之選項獨立判定，所有選項均答對者，得該題全部的分數；答錯 $k$ 個選項者，得該題 $\dfrac{n-2k}{n}$ 的分數；但得分低於零分或所有選項均未作答者，該題以零分計算。
・選填題每題有 $n$ 個空格，須全部答對才給分，答錯不倒扣。
※試題中參考的附圖均為示意圖，試題後附有參考公式及數值。`;

const GS_NOTICE_C=String.raw`考試時間：100分鐘
作答方式：
・選擇題與選填題用 2B 鉛筆在「答案卡」上劃記；更正時以橡皮擦擦拭，切勿使用修正帶（液）。
・除題目另有規定外，非選擇題用黑色墨水的筆在「答案卷」上作答。
・考生須依上述規定劃記或作答，若未依規定而導致答案難以辨識或評閱時，恐將影響成績。
・選填題考生必須依各題的格式填答，且每一個列號只能在一個格子劃記。請仔細閱讀下面的例子。
　例：若第 A 題的答案格式是 $\dfrac{\gsc{18}}{\gsc{19}}$，而依題意計算出來的答案是 $\dfrac{3}{8}$，則考生必須分別在答案卡上的第 18 列的 3 與第 19 列的 8 劃記，如：
【卡:18:3】
【卡:19:8】
　例：若第 B 題的答案格式是 $\dfrac{\gsc{20}\,\gsc{21}}{50}$，而答案是 $\dfrac{-7}{50}$ 時，則考生必須分別在答案卡的第 20 列的 $-$ 與第 21 列的 7 劃記，如：
【卡:20:-】
【卡:21:7】
選擇（填）題計分方式：
・單選題：每題有 $n$ 個選項，其中只有一個是正確或最適當的選項。各題答對者，得該題的分數；答錯、未作答或劃記多於一個選項者，該題以零分計算。
・多選題：每題有 $n$ 個選項，其中至少有一個是正確的選項。各題之選項獨立判定，所有選項均答對者，得該題全部的分數；答錯 $k$ 個選項者，得該題 $\dfrac{n-2k}{n}$ 的分數；但得分低於零分或所有選項均未作答者，該題以零分計算。
・選填題每題有 $n$ 個空格，須全部答對才給分，答錯不倒扣。
※試題中參考的附圖均為示意圖，試題後附有參考公式及數值。`;
const GS_REF=String.raw`1. 首項為 $a$，公差為 $d$ 的等差數列前 $n$ 項之和為 $S=\dfrac{n(2a+(n-1)d)}{2}$
首項為 $a$，公比為 $r\ (r\ne 1)$ 的等比數列前 $n$ 項之和為 $S=\dfrac{a(1-r^{n})}{1-r}$
2. 三角函數的和角公式：$\sin (A+B)=\sin A\cos B+\cos A\sin B$
$\cos (A+B)=\cos A\cos B-\sin A\sin B$
$\tan (A+B)=\dfrac{\tan A+\tan B}{1-\tan A\tan B}$
3. $\triangle ABC$ 的正弦定理：$\dfrac{a}{\sin A}=\dfrac{b}{\sin B}=\dfrac{c}{\sin C}=2R$（$R$ 為 $\triangle ABC$ 外接圓半徑）
$\triangle ABC$ 的餘弦定理：$c^{2}=a^{2}+b^{2}-2ab\cos C$
4. 一維數據 $X:x_{1},x_{2},\cdots ,x_{n}$，
算術平均數 $\mu_{X}=\dfrac{1}{n}(x_{1}+x_{2}+\cdots +x_{n})$
標準差 $\sigma_{X}=\sqrt{\dfrac{1}{n}[(x_{1}-\mu_{X})^{2}+(x_{2}-\mu_{X})^{2}+\cdots +(x_{n}-\mu_{X})^{2}]}$
$\phantom{\sigma_{X}}=\sqrt{\dfrac{1}{n}[(x_{1}^{2}+x_{2}^{2}+\cdots +x_{n}^{2})-n\mu_{X}^{2}]}$
5. 二維數據 $(X,Y):(x_{1},y_{1}),(x_{2},y_{2}),\cdots ,(x_{n},y_{n})$，
相關係數 $r_{X,Y}=\dfrac{(x_{1}-\mu_{X})(y_{1}-\mu_{Y})+(x_{2}-\mu_{X})(y_{2}-\mu_{Y})+\cdots +(x_{n}-\mu_{X})(y_{n}-\mu_{Y})}{n\sigma_{X}\sigma_{Y}}$
迴歸直線（最適合直線）方程式 $y-\mu_{Y}=r_{X,Y}\dfrac{\sigma_{Y}}{\sigma_{X}}(x-\mu_{X})$
6. 參考數值：$\sqrt{2}\approx 1.414$，$\sqrt{3}\approx 1.732$，$\sqrt{5}\approx 2.236$，$\sqrt{6}\approx 2.449$，$\pi \approx 3.142$
7. 對數值：$\log 2\approx 0.3010$，$\log 3\approx 0.4771$，$\log 5\approx 0.6990$，$\log 7\approx 0.8451$`;
const GS_DEF={qmin:40,title:'○○學年度學科能力測驗模擬考試',subject:'數學A考科',headA:'○○年學測模擬考',headB:'數學A考科',remind:'請記得在答題卷簽名欄位以正楷簽全名',sign:'請於考試開始鈴響起，在答題卷簽名欄位以正楷簽全名',noticeTitle:'作答注意事項',notice:GS_NOTICE,refTitle:'參考公式及可能用到的數值',ref:GS_REF,cover:true,refOn:true};
const GS_KEYS=Object.keys(GS_DEF);

const gsMinOf=s=>GS_ST(layoutKeyOf())&&s.type!=='mixed'?Math.max(0,Math.min(200,Math.round(num(getGs().qmin)))):0;
const GS_ST=s=>!!(LAYOUTS[s]&&LAYOUTS[s].gsat);
const isGsat=()=>GS_ST(layoutKeyOf()),isGsNew=()=>!!LAY().gsNew;

const GS_CDEF={notice:GS_NOTICE_C,sign:'請於考試開始鈴響起，在答案卡上填寫班級、座號、姓名',remind:'請記得在答案卡上填寫班級、座號、姓名'};
const gsDefaults=()=>isGsNew()?GS_DEF:{...GS_DEF,...GS_CDEF};

function cleanGs(d){const o={};GS_KEYS.forEach(k=>{const v=d&&d[k];o[k]=typeof v===typeof GS_DEF[k]?(typeof v==='string'?v.slice(0,8000):v):GS_DEF[k];});return o;}

function getGs(){
  let g=S.cfg.gsat;if(!g||GS_KEYS.some(k=>typeof g[k]!==typeof GS_DEF[k]))g=S.cfg.gsat=cleanGs(g);
  if(isGsat()){const mine=gsDefaults(),other=isGsNew()?GS_CDEF:GS_DEF;Object.keys(GS_CDEF).forEach(k=>{if(g[k]===other[k])g[k]=mine[k];});}
  return g;
}
const GS_FILL_DESC='答案若為分數，請化為最簡分數';

function gsSections(comp){
  const out={};let no=0;
  const on=s=>s.qs.filter(q=>q.inc!==false&&q.kind!=='group');
  S.sections.forEach((s,i)=>{
    const qs=on(s),o={part:'',title:'',desc:''};out[s.id]=o;
    if(!s.qs.some(q=>q.inc!==false))return;
    if((s.part||'').trim()){
      let sum=0;for(let j=i;j<S.sections.length;j++){if(j>i&&(S.sections[j].part||'').trim())break;sum+=comp.secs[S.sections[j].id].sum;}
      o.part=s.part.trim()+(sum&&!ptsHidden()?`（占 ${fmt(sum)} 分）`:'');
    }
    if(s.type!=='mixed'){
      const nm=(s.name||'').trim();no++;
      if(nm)o.title=(/^[一二三四五六七八九十]+\s*、/.test(nm)?nm:(CNUM[no-1]||no)+'、'+nm)+(comp.secs[s.id].sum&&!ptsHidden()?`（占 ${fmt(comp.secs[s.id].sum)} 分）`:'');
    }
    let d=descFlat(s.desc);if(d===GS_FILL_DESC)d='';
    if(!d&&s.type!=='mixed'&&qs.length){
      const a=comp.info[qs[0].id].label.replace(/\.$/,''),b=comp.info[qs[qs.length-1].id].label.replace(/\.$/,'');
      d=(a===b?`第 ${a} 題`:`第 ${a} 題至第 ${b} 題`)+(String(s.pts).trim()!==''&&!ptsHidden()?`，每題 ${s.pts} 分`:'')+'。';
    }
    if(d)o.desc=/^說明/.test(d)?d:'說明：'+d;
  });
  return out;
}

function gsGroupHead(s,q,comp){
  const at=s.qs.indexOf(q),ns=[];
  for(let i=at+1;i<s.qs.length&&s.qs[i].kind!=='group';i++)if(s.qs[i].inc!==false)ns.push(comp.info[s.qs[i].id].label.replace(/\.$/,''));
  if(!ns.length||/題為題組/.test(q.stem))return '';
  return String.raw`\underline{`+(ns.length>1?ns[0]+'-'+ns[ns.length-1]:ns[0])+' 題為題組}';
}

function gsLines(text,numbered){
  let inNum=false;
  return String(text||'').replace(/\r/g,'').split('\n').filter(x=>x.trim()).map(line=>{
    let m;const t=line.replace(/\s+$/,'');
    if(m=/^\s*【卡[:：]([^:：】]+)[:：]([^】]*)】\s*$/.exec(t))return {kind:'card',row:m[1].trim(),mark:m[2].trim().replace(/[−－]/g,'-')};
    if(m=/^\s*[・•‧]\s*(.*)$/.exec(t))return {kind:'bullet',mark:'•',t:m[1]};
    if(numbered&&(m=/^\s*(\d{1,2})[.．、]\s*(.*)$/.exec(t))){inNum=true;return {kind:'num',mark:m[1]+'.',t:m[2]};}
    const ex=/^　/.test(t);
    return {kind:'text',t:t.replace(/^[\s　]+/,''),indent:ex||(numbered&&inNum)};
  });
}
const GS_MARKS=['1','2','3','4','5','6','7','8','9','0','-','±'];
const gsEnc=t=>String.raw`\enclose{circle}{\text{\small `+t+'}}';

// © math.epi
function gsRich(t){return richHtml(String(t).replace(/\\gsc\{([^{}]*)\}/g,(m,x)=>(!isGsNew()&&/^\d+$/.test(x)&&circTex(+x))||gsEnc(x)),()=>'');}

function gsLineEls(text,numbered){
  let card=false;
  return gsLines(text,numbered).map(l=>{
    if(l.kind==='card'){
      return h('div',{class:'gs-card'},h('span',{class:'r'},l.row),...GS_MARKS.map(c=>h('span',{class:'c'},h('i',{},c==='-'?'−':c),h('b',{class:c===l.mark?'on':''}))));
    }
    const body=h('div',{class:'t'});body.innerHTML=gsRich(l.t);
    if(l.kind==='text')return h('div',{class:'gs-l'+(l.indent?' ind':'')},body);
    return h('div',{class:'gs-l '+l.kind},h('span',{class:'m'},l.mark),body);
  });
}
const gsHtml=(tag,cls,text)=>{const e=h(tag,{class:cls});e.innerHTML=plainField(text);return e;};

const gsEd=(tag,cls,key,ph)=>{const g=getGs();return hdeField(tag,cls,{key:'gs_'+key,label:ph,get:()=>g[key]||'',set:v=>{g[key]=v;},ph:'點這裡輸入'+ph});};

function gsCoverEl(){
  const g=getGs(),E=HDE,f=(tag,cls,key,ph)=>E?gsEd(tag,cls,key,ph):gsHtml(tag,cls,g[key]);
  return h('div',{class:'gs-cover'},f('div','t1','title','考試名稱'),f('div','t2','subject','科目'),
    (E||g.sign.trim())?h('div',{class:'sg1'},f('span','','sign','簽名提醒')):null,
    h('div',{class:'box'},E?h('div',{class:'nt'},'—',gsEd('span','','noticeTitle','注意事項標題'),'—'):(g.noticeTitle.trim()?gsHtml('div','nt','—'+g.noticeTitle+'—'):null),...gsLineEls(g.notice,false)));
}

function gsHeadEl(n,N){
  const g=getGs(),E=HDE,f=(key,ph)=>E?gsEd('div','',key,ph):gsHtml('div','',g[key]);
  const pg=h('div',{class:'s'},h('div',{},`第 ${n} 頁`),h('div',{},`共 ${N} 頁`)),ex=h('div',{class:'s'},f('headA','考試年度（第一行）'),f('headB','科目（第二行）'));
  const mid=h('div',{class:'mid'},E?gsEd('span','','remind','中間提醒（灰底）'):(g.remind.trim()?gsHtml('span','',g.remind):null));
  return h('div',{class:'gs-head'+(n%2?'':' even')},...(n%2?[pg,mid,ex]:[ex,mid,pg]));
}

function gsRefEl(){const g=getGs();return h('div',{class:'gs-ref'},gsHtml('div','rt',g.refTitle),...gsLineEls(g.ref,true));}
const gsHasRef=()=>{const g=getGs();return g.refOn&&!!g.ref.trim();};

const gsCirc=t=>t.replace(/○/g,'〇');
const gsTx=t=>gsCirc(rawEsc(String(t||'').replace(/\r?\n/g,' ').trim()));

function gsLinesTex(text,numbered){
  return gsLines(text,numbered).map(l=>{
    if(l.kind==='card')return `\\GsatCard{${l.row}}{${l.mark==='±'?'pm':l.mark}}`;
    const t=gsCirc(rawEsc(l.t));
    if(l.kind==='text')return (l.indent?'\\GsatIndent':'\\GsatText')+`{${t}}`;
    return (l.kind==='num'?'\\GsatNum':'\\GsatBullet')+(l.kind==='num'?`{${l.mark}}`:'')+`{${t}}`;
  });
}

// © math.epi
function gsSetupTex(){const g=getGs();return `\\ExamGsat${isGsNew()?'':'[classic]'}{${gsTx(g.headA)}}{${gsTx(g.headB)}}{${gsTx(g.remind)}}`;}

function gsCoverTex(){
  const g=getGs();
  return [`\\GsatCover{${gsTx(g.title)}}{${gsTx(g.subject)}}{${gsTx(g.sign)}}{${gsTx(g.noticeTitle)}}{%`,...gsLinesTex(g.notice,false).map(x=>x+'%'),'}'];
}

function gsRefTex(){const g=getGs();return [`\\GsatReference{${gsTx(g.refTitle)}}{%`,...gsLinesTex(g.ref,true).map(x=>x+'%'),'}'];}

const GS_SAMPLE_FIG='data:image/png;base64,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';

function gsatState(full,classic){
  S={v:1,nextId:1,nextFig:1,figs:[],cfg:Object.assign(defaultCfg(),{titleMode:'fill'}),sections:[]};
  Object.assign(S.cfg,{hdStyle:classic?'gsatc':'gsat',paper:'a4',card:'math',optStyle:'number',schoolHide:true,subject:'數學A考科',expectedTotal:full?'100':'',
    gsat:cleanGs(full?{...GS_DEF,title:'115學年度學科能力測驗試題',headA:'115年學測'}:null)});
  const sec=(type,name,pts,part)=>{const s=newSection(type);s.name=name;s.pts=full?pts:'';s.desc='';s.part=part||'';S.sections.push(s);return s;};
  const s1=sec('single','單選題','5','第壹部分、選擇（填）題'),s2=sec('multi','多選題','5'),s3=sec('fill','選填題','5'),s4=sec('mixed','混合題或非選擇題','','第貳部分、混合題或非選擇題');
  if(!full)return;
  const ch=(s,stem,opts,ans,cols,more)=>{const q=newQ(s.type==='multi'?'multi':'single');Object.assign(q,{stem,opts,ans,cols},more||{});s.qs.push(q);return q;};
  ch(s1,R`財神廟舉辦抽發財金活動：參加者抽兩次籤，每次抽籤出現「吉」、「祥」的機率皆為 $\dfrac{1}{3}$。如果兩次都抽得「吉」，獲得獎金 $180$ 元；如果兩次都抽得「祥」，獲得獎金 $90$ 元；其餘情況則無獎金。試問參加者可獲獎金的期望值為何？`,[R`$20$ 元`,R`$30$ 元`,R`$45$ 元`,R`$60$ 元`,R`$90$ 元`],'2',5);
  ch(s1,R`對任一實數 $a$，令 $[a]$ 代表滿足 $[a]\le a<[a]+1$ 的整數，例如：$[3]=3$，$[3.1]=3$，$[-3.1]=-4$。關於函數 $f(x)=[\sqrt{99-x}]+[\sqrt{99+x}]$，其中 $-99\le x\le 99$；試選出正確的選項。`,[R`$f(-20)\le f(0)<f(1)$`,R`$f(-20)<f(1)\le f(0)$`,R`$f(1)<f(-20)\le f(0)$`,R`$f(0)<f(-20)\le f(1)$`,R`$f(0)\le f(1)<f(-20)$`],'1',1);
  ch(s1,R`設 $f(x)=a^{x}$，其中 $a$ 為正實數。已知 $c_{1},c_{2},c_{3}$ 是公差為 $\dfrac{10}{3}$ 的等差數列，且 $f(c_{1}),f(c_{2}),f(c_{3})$ 是公比為 $4$ 的等比數列。則等比數列 $f(10),f(8),f(6)$ 的公比為何？`,[R`$2^{\frac{-6}{5}}$`,R`$2^{\frac{-3}{5}}$`,R`$2^{\frac{3}{5}}$`,R`$2^{\frac{6}{5}}$`,R`$2^{\frac{5}{3}}$`],'1',5);
  ch(s1,R`某網遊有 $16$ 種材料，其中 $6$ 種為基本材料，$10$ 種為進階材料。任選 $3$ 種不同材料可以合成出草藥、食物、藥水中的 $1$ 類道具，其合成規則如下：若 $3$ 種材料均為基本材料，則合成結果必為同一種草藥；若 $3$ 種材料中 $2$ 種為基本材料、$1$ 種為進階材料，則合成結果會根據不同的進階材料得到不同種的食物，但不會受到基本材料不同而改變；其他的組合都會合成出不同種的藥水。試問此網遊總共可合成出多少種道具？`,[R`$256$`,R`$370$`,R`$401$`,R`$455$`,R`$560$`],'3',5,{pbAfter:true});
  ch(s1,R`已知實數三階方陣 $A$ 滿足 $A\begin{bmatrix}1 \\ 1 \\ 0\end{bmatrix}=\begin{bmatrix}0 \\ -1 \\ 1\end{bmatrix}$，$A\begin{bmatrix}0 \\ -1 \\ 1\end{bmatrix}=\begin{bmatrix}1 \\ 1 \\ 0\end{bmatrix}$，$A\begin{bmatrix}1 \\ 0 \\ -1\end{bmatrix}=\begin{bmatrix}0 \\ 0 \\ 0\end{bmatrix}$。試問有多少個行向量 $\overrightarrow{v}=\begin{bmatrix}v_{1} \\ v_{2} \\ v_{3}\end{bmatrix}$ 滿足 $A\overrightarrow{v}=\begin{bmatrix}1 \\ 0 \\ 1\end{bmatrix}$ 且 $\overrightarrow{v}$ 垂直於行向量 $\begin{bmatrix}0 \\ 1 \\ 0\end{bmatrix}$？`,[R`$1$ 個`,R`$2$ 個`,R`$3$ 個`,R`$0$ 個`,R`無窮多個`],'5',5);
  ch(s1,R`坐標平面上有 $A(2,-2),B(-1,2)$ 兩點，試問直線 $y=-6$ 上有多少個點 $C$ 使得 $\triangle ABC$ 為等腰三角形？`,[R`$1$`,R`$2$`,R`$3$`,R`$4$`,R`$5$`],'2',5);
  ch(s2,R`坐標平面上同時滿足 $\begin{cases}2x-y-3>0 \\ x+2y+1<0\end{cases}$ 的點 $P(x,y)$ 可能位在下列哪些選項？`,[R`第一象限`,R`第二象限`,R`第三象限`,R`第四象限`,R`$x$ 軸`],'3,4',1);
  ch(s2,R`已知 $A=\begin{bmatrix}2 & 1 \\ 1 & 0\end{bmatrix}$，且對所有正整數 $n\ge 2$，令 $A^{n}=\begin{bmatrix}a_{n} & b_{n} \\ c_{n} & d_{n}\end{bmatrix}$。試選出正確的選項。`,[R`$b_{2}<c_{2}$`,R`$A^{2}=2A+\begin{bmatrix}1 & 0 \\ 0 & 1\end{bmatrix}$`,R`$c_{n+2}=c_{n+1}+2c_{n}$`,R`$\begin{bmatrix}a_{n} & b_{n} \\ c_{n} & d_{n}\end{bmatrix}\begin{bmatrix}0 \\ 1\end{bmatrix}=\begin{bmatrix}b_{n+1} \\ d_{n+1}\end{bmatrix}$`,R`$d_{2n}-a_{2n}=(d_{n})^{2}-(a_{n})^{2}$`],'2,5',1,{pbAfter:true});
  ch(s2,R`$T$ 分數為評量成績的一種方式，其計算方式如下：設全班平均成績為 $\mu$ 且標準差為 $\sigma$。若某生原始成績為 $S$，則他該科之 $T$ 分數為 $T=50+10\left( \dfrac{S-\mu}{\sigma} \right)$。已知某班期末數學和英文兩科的平均成績皆為 $60$，數學成績的標準差為 $12$，英文成績的標準差為 $8$。試選出正確的選項。`,[R`若甲生英文的原始成績為 $52$，則其 $T$ 分數為 $40$`,R`各生數學的 $T$ 分數不會超過其原始成績`,R`若乙生兩科的原始成績平均比丙生兩科的原始成績平均高，則乙生兩科的 $T$ 分數平均比丙生兩科的 $T$ 分數平均高`,R`若該班級兩科的及格標準均為 $T$ 分數大於或等於 $40$，則數學及格的原始成績比英文及格的原始成績低`,R`該班原始成績數學對英文的迴歸直線（即最適直線）之斜率與該班 $T$ 分數數學對英文的迴歸直線之斜率相同`],'1,4',1);
  ch(s2,R`已知四邊形 $ABCD$ 中，$\overline{AB}$ 平行 $\overline{DC}$，$\overline{AC}$ 與 $\overline{BD}$ 交於 $E$。若 $\overrightarrow{AB}=(2,-6),\ \overrightarrow{AD}=(1,5)$ 且 $\triangle ABE$ 面積為 $3$。試選出正確的選項。`,[R`$\cos \angle BAD=\dfrac{-7\sqrt{65}}{65}$`,R`$\triangle ABD$ 面積為 $9$`,R`$\overrightarrow{AE}=\left(\dfrac{3}{2},\dfrac{1}{2}\right)$`,R`四邊形 $ABCD$ 面積為 $\dfrac{65}{3}$`,R`$\overline{BC}<\dfrac{8}{3}$`],'1,5',1,{pbAfter:true});
  ch(s2,R`令 $\Gamma$ 為坐標平面上 $y=\cos \left(\dfrac{\pi}{2}x\right)$ 的圖形。對任一實數 $m\ne 0$，以 $L_{m}$ 表示直線 $y=mx+1$。試選出正確的選項。`,[R`$m>0$ 時，$L_{m}$ 和 $\Gamma$ 交點的 $x$ 坐標皆為負`,R`若 $(a,b)$ 為 $L_{m}$ 和 $\Gamma$ 的交點，則 $(-a,b)$ 為 $L_{-m}$ 和 $\Gamma$ 的交點`,R`可以找到一實數 $m\ne 0$ 使得 $L_{m}$ 和 $\Gamma$ 交於點 $\left(\dfrac{20}{3},\dfrac{1}{2}\right)$`,R`若 $L_{m}$ 與 $\Gamma$ 有一交點在直線 $y=-1$ 上，則 $\dfrac{1}{m}$ 是奇數`,R`若 $L_{m}$ 與 $\Gamma$ 有一交點在 $x$ 軸上，則 $L_{m}$ 與 $\Gamma$ 有偶數個交點`],'2,4',1);
  ch(s2,R`令 $f(x)$、$g(x)$ 為實係數三次多項式且 $f(x)$ 的首項係數為 $1$，已知 $f(x)-g(x)=2x^{3}+2x$。令 $\Gamma_{1}$ 和 $\Gamma_{2}$ 分別為 $f(x)$ 和 $g(x)$ 在坐標平面上的函數圖形，其對稱中心分別為 $(a_{1},b_{1}),(a_{2},b_{2})$。試選出正確的選項。`,[R`$\Gamma_{1}$ 和 $\Gamma_{2}$ 恰交於三點`,R`$a_{1}+a_{2}$ 可唯一確定`,R`$b_{1}+b_{2}$ 可唯一確定`,R`若 $a_{1}=a_{2}$，則 $b_{1}=b_{2}$`,R`若 $b_{1}=b_{2}$，則 $a_{1}=a_{2}$`],'2,4',1,{pbAfter:true});
  {const q=newQ('fill');q.stem=R`某高中聘用的全體教師 $\dfrac{1}{4}$ 只有學士學位，$\dfrac{3}{4}$ 有碩士學位。只有學士學位的教師中有 $\dfrac{1}{5}$ 通過英聽檢定，有碩士學位的教師中有 $\dfrac{3}{5}$ 通過英聽檢定。已知每位教師被抽到的機會相等，若隨機抽選一位通過英聽檢定的教師，則該教師有碩士學位的條件機率為 \blank 。（化為最簡分數）`;q.ans=R`9/10`;q.space='60';s3.qs.push(q);}
  {const q=newQ('fill');q.stem=R`坐標平面上，向量 $(a,b)$ 與直線 $y=bx-1$ 垂直，則 $a+b$ 的最大可能值為 \blank 。（化為最簡分數）`;q.ans=R`1/4`;q.space='60';s3.qs.push(q);}
  {const q=newQ('fill');q.stem=R`已知三正數 $a,b,c$ 成一等差數列，其中 $a<b<c$，且坐標平面上三點 $(a,\log 3a)$、$(b,\log 4b)$、$(c,\log 6c)$ 在同一直線上，則 $\dfrac{b}{a}$ 之值為 \blank 。（化為最簡分數）`;q.ans=R`3/2`;q.space='60';s3.qs.push(q);}
  {const q=newQ('fill');q.stem=R`坐標平面上，已知二次函數圖形 $\Gamma :y=f(x)$ 的頂點 $P$ 在直線 $y=1+2x$ 上，且交 $x$ 軸於點 $A\left(-\dfrac{1}{2},0\right),B\left(\dfrac{1}{2},0\right)$。將 $\Gamma$ 平移使得平移後圖形的頂點 $Q$ 仍在直線 $y=1+2x$ 上，且亦通過點 $B\left(\dfrac{1}{2},0\right)$，此時 $P$、$Q$ 為兩相異點，則 $\overline{PQ}=$ \blank 。（化為最簡根式）`;q.ans=R`\dfrac{3\sqrt{5}}{2}`;q.space='60';q.pbAfter=true;s3.qs.push(q);}
  {const q=newQ('fill');q.stem=R`直角 $\triangle ABC$ 中，$\angle CAB$ 為直角，$\overline{AB}$ 邊上一點 $D$，滿足 $\angle BCD=2\angle ACD$，且 $\overline{BC}=2\overline{BD}$。若 $\overrightarrow{AD}=k\overrightarrow{AB}$，則 $k=$ \blank 。（化為最簡分數）`;q.ans=R`3/11`;q.space='60';s3.qs.push(q);}
  S.figs.push({id:1,kind:'image',name:'平行六面體',file:'img-1.png',data:GS_SAMPLE_FIG,w:578,h:313,scale:1,body:'',svg:'',notes:''});S.nextFig=2;
  s4.desc='本部分共有 1 題組，單選題每題 3 分，非選擇題配分標於題末。限在答題卷標示題號的作答區內作答。選擇（填）題與「非選擇題作圖部分」使用 2B 鉛筆作答，更正時以橡皮擦擦拭，切勿使用修正帶（液）。非選擇題請由左而右橫式書寫，作答時必須寫出計算過程或理由，否則將酌予扣分。';
  if(classic)s4.desc='本部分共有 1 題組，單選題每題 3 分，非選擇題配分標於題末。單選題用 2B 鉛筆在「答案卡」上劃記；非選擇題用黑色墨水的筆在「答案卷」上由左而右橫式書寫，作答時必須寫出計算過程或理由，否則將酌予扣分。';
  {const g=newQ('group');g.stem=R`坐標空間中有一平行六面體 $PQRS-ABCD$，如圖所示。
已知 $\overrightarrow{AB}\times \overrightarrow{AD}=(-5,5,5)$、$\overrightarrow{AD}\times \overrightarrow{AP}=(-2,0,-4)$、$\overrightarrow{AP}\times \overrightarrow{AB}=(6,-10,-8)$，$\overline{AP}=6$。試回答下列問題。`;g.figId=1;g.figW=28;s4.qs.push(g);}
  ch(s4,R`試問平行四邊形 $ABCD$ 的面積為何？（單選題，3 分）`,[R`$2\sqrt{5}$`,R`$5\sqrt{2}$`,R`$5\sqrt{3}$`,R`$6\sqrt{3}$`,R`$10\sqrt{2}$`],'3',5,{pts:'3'});
  {const q=newQ('open');q.stem=R`設 $B$ 點坐標為 $(1,2,0)$，試求平面 $ABCD$ 的平面方程式。（非選擇題，4 分）`;q.pts='4';q.space='90';q.sol=R`法向量可取 $\overrightarrow{AB}\times\overrightarrow{AD}=(-5,5,5)\parallel(1,-1,-1)$，又平面過 $B(1,2,0)$，故平面方程式為 $x-y-z+1=0$。`;s4.qs.push(q);}
  {const q=newQ('open');q.stem=R`試求平行六面體的體積，並求平行六面體上（含邊界）距點 $A$ 的最長距離。（非選擇題，8 分）`;q.pts='8';q.space='90';q.sol=R`三個外積所成的行列式值等於體積的平方，其值為 $100$，故體積為 $10$。
再由 $(\overrightarrow{AP}\times \overrightarrow{AB})\times (\overrightarrow{AB}\times \overrightarrow{AD})$ 等三式可得 $\overrightarrow{AB}=\pm (-1,1,-2)$、$\overrightarrow{AD}=\pm (-2,-3,1)$、$\overrightarrow{AP}=\pm (-4,-4,2)$（三者同號）。比較各頂點與 $A$ 的距離，最長者為 $|\overrightarrow{AD}+\overrightarrow{AP}|=|(-6,-7,3)|=\sqrt{94}$。`;s4.qs.push(q);}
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

const LAYOUT_GSATC={name:'學測模擬考版型（傳統圈號）',gsat:true,packClean:(d,o)=>{o.gsat=cleanGs(d.gsat);},packSave:(C,d)=>{d.gsat=clone(getGs());},cardSlots:true,tuneHead:ctx=>tuneHeadGsat(ctx),headEl:()=>getGs().cover?gsCoverEl():gsHeadEl(1,1)};
const LAYOUT_GSAT={name:'學測模擬考版型（大考中心新式）',gsat:true,gsNew:true,packClean:(d,o)=>{o.gsat=cleanGs(d.gsat);},packSave:(C,d)=>{d.gsat=clone(getGs());},tuneHead:ctx=>tuneHeadGsat(ctx),headEl:()=>getGs().cover?gsCoverEl():gsHeadEl(1,1)};
