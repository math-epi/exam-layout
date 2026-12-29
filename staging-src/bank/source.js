// © math.epi
// 依出處選題：把各家題庫的 source（出處）歸成幾大類，每類再分各家的細項。畫面在 bank.js 的 drawSources。
// 題庫檔的出處照光碟的寫法，不改。一題可以有好幾個出處，例如「106 學測、SUPER講義」同時算在大考和講義。
const SRC_CATS=[['bookex','課本例題（含隨堂練習）'],['bookhw','課本習題'],['book','課本（沒有分例題、習題）'],['work','習作'],['note','講義'],['paper','題本與測驗卷'],['school','學校段考'],['exam','大考與模擬題'],['own','精選題與自編題'],['lit','素養題'],['else','其他']];
const SRC_SCHOOL={'高師附中':'高師大附中','中山女高':'中山女中','景美女高':'景美女中','成功中學':'成功高中','嘉義中學':'嘉義高中','新竹中學':'新竹高中','道明高中':'道明中學','正心高中':'正心中學'}; // 同一所學校的不同寫法
const SRC_NAME={'習作／習作甲':'習作、習作甲','例題與隨堂練習':'例題、隨堂練習'};
// 三民光碟的課本題只標「課本」，但每一節的題號順序固定：例題和隨堂練習在前，接著習題，習題從一串觀念是非題開始；章末總複習整段是習題。
// 這裡記各節習題的第一個題號（0＝整節都是習題），由光碟的題號和題型整理；不在表上的節算「沒有分」。
const SRC_SANMIN=Object.fromEntries('mi611:14 mi612:23 mi613:18 mi614:0 mi621:27 mi622:25 mi623:0 mi631:23 mi632:25 mi633:0 mid11:17 mid21:23 mid22:13 mid23:0 mid31:25 mid32:19 mid33:0 mj111:14 mj112:20 mj113:21 mj114:30 mj115:0 mj121:26 mj122:19 mj123:27 mj124:0 mj131:30 mj132:33 mj133:20 mj134:0 mj211:292 mj212:294 mj213:0 mj221:255 mj222:204 mj223:0 mj231:285 mj232:279 mj233:282 mj234:0 mj241:359 mj242:139 mj243:0 mj251:336 mj252:391 mj253:497 mj254:0 mj311:163 mj312:223 mj313:296 mj314:179 mj315:0 mj321:238 mj322:206 mj323:176 mj324:0 mj331:275 mj332:309 mj333:195 mj334:0 mj411:219 mj412:242 mj413:216 mj414:180 mj415:0 mj421:262 mj422:252 mj423:0 mj431:210 mj432:144 mj433:0 mj441:204 mj442:312 mj443:202 mj444:0 mj511:17 mj512:18 mj513:16 mj514:27 mj515:0 mj521:30 mj522:447 mj523:0 mj531:27 mj532:21 mj533:0 mja11:56 mja12:67 mja13:0 mja21:67 mja22:69 mja23:0 mja31:74 mja32:67 mja33:50 mja34:0 mjb11:127 mjb12:176 mjb13:108 mjb14:0 mjb21:197 mjb22:108 mjb23:0 mjb31:112 mjb32:247 mjb33:0 mjc11:23 mjc12:16 mjc13:23 mjc14:0 mjc21:20 mjc22:27 mjc23:0 mjc31:23 mjc32:15 mjc33:0'.split(' ').map(t=>t.split(':')).map(([k,n])=>[k,+n]));
/** 三民課本題是例題還是習題：'ex'、'hw'，分不出來是 ''。 */
function srcSanmin(x){const m=x.publisher==='三民'&&/三民課本/.test(x.source)&&/^SANMIN-115-(\w{5})-(\d{4})/.exec(x.id),n=m?SRC_SANMIN[m[1]]:undefined;return n===undefined?'':+m[2]<n?'ex':'hw';}
/** 清單上顯示的出處：三民課本題補上例題或習題，其他照題庫檔的寫法。 */
const srcShow=x=>{const k=srcSanmin(x);return k?x.source.replace('三民課本','三民課本'+(k==='ex'?'例題、隨堂練習':'習題')):x.source;};
const srcMemo=new Map();
/** 一題的出處細項，每項的鍵是「大類、出版社、名稱」；段考和大考不分出版社，出版社是空的。 */
function srcKeys(x){
  if(x.noSrc)return []; // 線上題庫的舊目錄沒有出處
  const kind=srcSanmin(x),id=x.publisher+'\u0001'+x.source+'\u0001'+kind;let L=srcMemo.get(id);if(L)return L;
  const S=new Set(),pub=x.publisher,put=(c,n,p=pub)=>S.add([c,p,n].join('\u0001')),src=x.source.trim();
  const own=/^改編自.*(學測|分科測驗|指考)/.exec(src);
  if(!src)put('else','沒有標示出處');
  else if(own)put('own',own[1]+'改題');
  else{
    const T=src.replace(/例題、隨堂練習/g,'例題與隨堂練習').replace(/中正中學\(北\)/g,'中正高中［臺北］').replace(/指考\(([甲乙])\)/g,'指考$1').split(/[（）()、．，,\s]+/).map(t=>t.replace(/^\d+[.~]?(?!$)/,'').replace(/(段考題)?修?改$/,''))
      .filter(t=>t&&!/^\d+~?$|^[修改]$|^段考$|^試辦考試$|^參考試卷$|類題$(?<!仿課本類題)/.test(t));
    let past=false,school=false,test=false;
    T.forEach(t=>{
      const n=t.startsWith(pub)&&t!==pub?t.slice(pub.length):t;let m;
      if(t==='素養題')put('lit','標示素養題的題目');
      else if(/^各校(段考)?試題$/.test(t)||t==='名校')school=true;
      else if(/^各章節歷屆試題$/.test(t))past=true;
      else if(/模擬/.test(t))put('exam',n);
      else if(/^試辦[AB]$/.test(t)){put('exam','學測數'+t[2],'');test=true;}
      else if((m=/^(學測|指考|分科)(?:測驗)?數?([AB甲乙]?)(?:試題|補考)?$/.exec(t))){put('exam',(m[1]==='分科'?'分科測驗':m[1])+(m[2]?'數'+m[2]:''),'');test=true;}
      else if(/講義/.test(t))put('note',n);
      else if(/習作/.test(t))put('work',SRC_NAME[n]||n);
      else if(/^仿課本/.test(n))put('own',n);
      else if(/課本/.test(t)){const b=n.replace(/^課本/,'');const nm=SRC_NAME[b]||b||{ex:'例題、隨堂練習',hw:'習題'}[kind]||'課本';put(/例題|隨堂/.test(nm)?'bookex':nm==='習題'?'bookhw':'book',nm);}
      else if(/素養/.test(t)&&/題本/.test(t)){put('lit',n);put('paper',n);}
      else if(/素養/.test(t)){put('lit',n);put('own',n);}
      else if(/題本|卷$|評量|練習本|每日數學|極限教材/.test(t))put('paper',n);
      else if(/(高中|中學|女中|女高|附中|實中|一中|二中)(［.+］)?$/.test(t)){put('school',(SRC_SCHOOL[t]||t).replace('［','（').replace('］','）'),'');test=true;}
      else if(/自命題|自編題|精選|補充題|基礎題|計算機/.test(t))put('own',n);
      else put('else',n);
    });
    if((school||/段考/.test(src))&&!test)put('school','沒有標校名（'+pub+'）','');
    if(past&&!test)put('exam','歷屆試題');
    if(!S.size)put('else',src);
  }
  srcMemo.set(id,L=[...S]);return L;
}
const srcCat=k=>k.slice(0,k.indexOf('\u0001'));
/** 有沒有選到這一題的出處。S 是選定的出處：細項的鍵，或只有大類（整類都要）；空的＝不限。 */
const srcHit=(x,S)=>!S.size||srcKeys(x).some(k=>S.has(k)||S.has(srcCat(k)));
/** 整理成畫面用的樹：大類 → 出版社 → [細項的鍵, 名稱, 題數]，題數多的在前；大類的題數一題只算一次。課本例題照例題、隨堂練習排。
 *  S 是選定的出處：換了範圍以後沒有題目的也列出來（0 題），老師才看得到、取消得掉。 */
function srcTree(L,S){
  const num=new Map(),cat=new Map(),inc=(m,k)=>m.set(k,(m.get(k)||0)+1);
  L.forEach(x=>{const K=srcKeys(x);K.forEach(k=>inc(num,k));new Set(K.map(srcCat)).forEach(c=>inc(cat,c));});
  (S||[]).forEach(k=>{const c=k.includes('\u0001')?srcCat(k):k;if(c!==k&&!num.has(k))num.set(k,0);if(!cat.has(c))cat.set(c,0);});
  const rank=n=>{const i=['例題','例題、隨堂練習','隨堂練習'].indexOf(n);return i<0?9:i;};
  return SRC_CATS.filter(([c])=>cat.has(c)).map(([c,name])=>{
    const pubs=new Map();
    num.forEach((n,k)=>{const [a,p,t]=k.split('\u0001');if(a!==c)return;if(!pubs.has(p))pubs.set(p,[]);pubs.get(p).push([k,t,n]);});
    pubs.forEach(A=>A.sort((a,b)=>(c==='bookex'?rank(a[1])-rank(b[1]):/^沒有標校名/.test(a[1])-/^沒有標校名/.test(b[1]))||b[2]-a[2]));
    return {cat:c,name,n:cat.get(c),pubs:[...pubs].sort((a,b)=>!a[0]-!b[0]||(a[0]<b[0]?-1:1)).sort((a,b)=>(b[0]==='')-(a[0]===''))};
  });
}
/** 選定的出處，寫成一句話：「課本、講義（南一 EZ講義）」這種；太多就寫幾項。 */
function srcText(S){
  const L=SRC_CATS.flatMap(([c,name])=>{
    if(S.has(c))return [name];
    const I=[...S].filter(k=>k.startsWith(c+'\u0001')).map(k=>k.split('\u0001')).map(([,p,t])=>(p&&!t.includes('（')?p+' ':'')+(/^book/.test(c)&&!/^課本/.test(t)?'課本':'')+t);
    return I.length>3?[name+' '+I.length+' 項']:I;
  });
  return L.length>4?L.slice(0,4).join('、')+' 等 '+L.length+' 項':L.join('、');
}
/** 勾選或取消。k 是大類或細項；keys 是這個大類所有的細項（算上全部題庫）。細項全勾了就記成整類，之後多開題庫也算在內。 */
function srcSet(S,k,on,keys){
  const c=k.includes('\u0001')?srcCat(k):k;
  if(c===k){keys.forEach(t=>S.delete(t));if(on)S.add(c);else S.delete(c);return;}
  if(S.delete(c))keys.forEach(t=>S.add(t));
  if(on)S.add(k);else S.delete(k);
  if(keys.length&&keys.every(t=>S.has(t))){keys.forEach(t=>S.delete(t));S.add(c);}
}
