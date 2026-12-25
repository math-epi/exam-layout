// © math.epi
// 自動挑題「依比例分配」：老師填各題型的題數、難易度比例、各單元怎麼分，算出各單元、各難度要幾題，再從題庫抽。
// 題型的題數一定照填的；單元和難度盡量接近設定，題目不夠時才用其他單元或難度補。這個檔案只做計算，畫面在 bank.js。
const PLAN_LEVELS=['易','中','難'];
const PLAN_KINDS={single:'單選題',multi:'多選題',tf:'是非題',fill:'填充題',mixed:'混合題',calc:'非選擇題'};
const PLAN_PRESETS={easy:['偏易',[50,40,10]],mid:['適中',[30,50,20]],hard:['偏難',[20,45,35]]};
/** 難度歸成易、中、難（中偏易、中偏難算中）；沒有標示的回傳 -1，只有題目不夠時才會用到。 */
const planLevel=x=>x.level==='易'?0:x.level==='難'?2:x.level?1:-1;
const planKind=x=>BANK_TYPES[x.type]||'calc';

/** 把 n 題照比重 w 分成整數，每份不超過 cap；一樣接近時 rank 小的先得。 */
function planQuota(n,w,cap,rank){
  const W=w.reduce((a,b)=>a+b,0),t=w.map(v=>W?n*v/W:0),q=t.map((v,i)=>Math.min(Math.floor(v+1e-9),cap[i]));
  let left=n-q.reduce((a,b)=>a+b,0);
  while(left>0){
    let best=-1;
    q.forEach((v,i)=>{if(v>=cap[i]||!w[i])return;const d=best<0?1:(t[i]-v)-(t[best]-q[best]);if(d>1e-9||(Math.abs(d)<=1e-9&&rank[i]<rank[best]))best=i;});
    if(best<0)break;
    q[best]++;left--;
  }
  return q;
}
/** 分配單元題數時的先後：題數比單元少的時候，先讓每一章都有題目，同一章裡誰先由 seed（單元 → 亂數）決定。 */
function planRank(units,seed){
  const by=new Map(),rank=new Map();
  units.forEach(u=>{const c=u.slice(0,u.lastIndexOf('\u0001'));if(!by.has(c))by.set(c,[]);by.get(c).push(u);});
  by.forEach(L=>L.sort((a,b)=>seed(a)-seed(b)).forEach((u,i)=>rank.set(u,i+seed(u))));
  return units.map(u=>rank.get(u));
}
/** 算出要抽的題數。types：題型 → 題數；ratio：易、中、難的比重；weight(單元,可抽題數)：單元的比重，0＝不抽。 */
function planMake(pool,{types,ratio,weight,seed}){
  const fam=new Map(),add=(k,x)=>{if(!fam.has(k))fam.set(k,new Set());fam.get(k).add(bankFamily(x));},size=k=>fam.has(k)?fam.get(k).size:0;
  const units=[...new Set(pool.map(bankUnit))],all=new Map(units.map(u=>[u,new Set()]));
  pool.forEach(x=>all.get(bankUnit(x)).add(bankFamily(x)));
  const w=new Map(units.map(u=>[u,weight(u,all.get(u).size)])),L=pool.filter(x=>w.get(bankUnit(x))>0);
  L.forEach(x=>add('K'+planKind(x),x));
  const want=new Map([...types].map(([k,n])=>[k,Math.min(n,size('K'+k))]).filter(([,n])=>n>0)),n=[...want.values()].reduce((a,b)=>a+b,0);
  const use=L.filter(x=>want.has(planKind(x)));
  use.forEach(x=>{add('U'+bankUnit(x),x);add('L'+planLevel(x),x);});
  const qu=planQuota(n,units.map(u=>w.get(u)),units.map(u=>size('U'+u)),planRank(units,seed));
  const any=ratio.some(v=>v>0)?ratio:[1,1,1],prefer=[1,0,2];
  const ql=planQuota(n,any,PLAN_LEVELS.map((_,i)=>size('L'+i)),prefer),goal=planQuota(n,any,[n,n,n],prefer);
  // 老師沒有要的難度（比例填 0）也只好拿來補的時候，先補「中」
  let left=n-ql.reduce((a,b)=>a+b,0);[1,0,2].forEach(i=>{const d=Math.min(left,size('L'+i)-ql[i]);ql[i]+=d;left-=d;});
  return {n,want,use,units:new Map(units.map((u,i)=>[u,qu[i]])),levels:ql,goal,max:new Map(Object.keys(PLAN_KINDS).map(k=>[k,size('K'+k)]))};
}
/** 照 planMake 的題數抽題。先一題一題放進最缺的「單元＋難度」，再逐題試著換到更接近設定的位置；重複幾次取最接近的。 */
function planDraw(p){
  if(!p.n)return [];
  const cells=new Map();
  p.use.forEach(x=>{const u=bankUnit(x),l=planLevel(x),t=planKind(x),k=t+'\u0002'+u+'\u0002'+l;if(!cells.has(k))cells.set(k,{t,u,l,items:[]});cells.get(k).items.push(x);});
  const byKind=new Map([...p.want.keys()].map(t=>[t,[...cells.values()].filter(c=>c.t===t)]));
  const need=l=>l<0?0:p.levels[l];
  // 每一項：[計數的鍵, 目標題數, 重要程度]。單元和難度的總題數最重要，其次才是每個單元、每種題型裡的難度也不要太偏
  const terms=c=>c.terms||(c.terms=[['U'+c.u,p.units.get(c.u),10],['L'+c.l,need(c.l),10],['UL'+c.u+c.l,p.units.get(c.u)*need(c.l)/p.n,1],['TL'+c.t+c.l,p.want.get(c.t)*need(c.l)/p.n,1],['TU'+c.t+c.u,p.want.get(c.t)*p.units.get(c.u)/p.n,1]]);
  let best=null;
  for(let round=0;round<6;round++){
    const cnt=new Map(),taken=new Set(),got=[],num=k=>cnt.get(k)||0;
    const gain=c=>terms(c).reduce((s,[k,q,w])=>s+w*(2*(num(k)-q)+1),0); // 多放一題以後，和設定的差距增加多少
    const move=(c,d)=>terms(c).forEach(([k])=>cnt.set(k,num(k)+d));
    const take=c=>{const x=bankDraw(c.items,1,taken)[0];if(x)move(c,1);return x;};
    // 從最接近設定的位置開始找，找到還有題目可抽的為止；limit＝差距要小於這個數才放
    const place=(t,limit)=>{
      const L=byKind.get(t).map(c=>[gain(c)+Math.random()*1e-6,c]).sort((a,b)=>a[0]-b[0]);
      for(const [g,c] of L){if(g>=limit)return null;const x=take(c);if(x)return {c,x};}
      return null;
    };
    const slots=[...p.want].flatMap(([t,n])=>Array(n).fill(t)).map(t=>[Math.random(),t]).sort((a,b)=>a[0]-b[0]);
    slots.forEach(([,t])=>{const g=place(t,Infinity);if(g)got.push(g);});
    for(let pass=0,again=true;again&&pass<20;pass++){
      again=false;
      got.forEach((g,i)=>{
        move(g.c,-1);
        const y=place(g.c.t,gain(g.c)-1e-3);
        if(y){taken.delete(bankFamily(g.x));got[i]=y;again=true;}else move(g.c,1);
      });
    }
    const goals=new Map();cells.forEach(c=>terms(c).forEach(([k,q,w])=>goals.set(k,[q,w])));
    let cost=(p.n-got.length)*1000;goals.forEach(([q,w],k)=>{cost+=w*(num(k)-q)**2;});
    if(!best||cost<best.cost)best={cost,L:got.map(g=>g.x)};
  }
  const kinds=Object.keys(PLAN_KINDS);
  return best.L.sort((a,b)=>kinds.indexOf(planKind(a))-kinds.indexOf(planKind(b))||planLevel(a)-planLevel(b)||(bankUnit(a)<bankUnit(b)?-1:1));
}
