// © math.epi
// 依出處選題：把各家題庫的 source（出處）歸成幾大類，每類再分各家的細項。畫面在 bank.js 的 drawSources。
// 題庫檔的出處照光碟的寫法，不改。一題可以有好幾個出處，例如「106 學測、SUPER講義」同時算在大考和講義。
const SRC_CATS=[['book','課本'],['work','習作'],['note','講義'],['paper','題本與測驗卷'],['school','學校段考'],['exam','大考與模擬題'],['own','精選題與自編題'],['lit','素養題'],['else','其他']];
const SRC_SCHOOL={'高師附中':'高師大附中','中山女高':'中山女中','景美女高':'景美女中','成功中學':'成功高中','嘉義中學':'嘉義高中','新竹中學':'新竹高中','道明高中':'道明中學','正心高中':'正心中學'}; // 同一所學校的不同寫法
const SRC_NAME={'三民課本':'課本（光碟沒有分例題、習題）','習作／習作甲':'習作、習作甲','例題與隨堂練習':'例題、隨堂練習'};
const srcMemo=new Map();
/** 一題的出處細項，每項的鍵是「大類、出版社、名稱」；段考和大考不分出版社，出版社是空的。 */
function srcKeys(x){
  if(x.noSrc)return []; // 線上題庫的舊目錄沒有出處
  const id=x.publisher+'\u0001'+x.source;let L=srcMemo.get(id);if(L)return L;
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
      else if(/課本/.test(t)){const b=n.replace(/^課本/,'');put('book',b?SRC_NAME[b]||b:pub==='三民'?SRC_NAME['三民課本']:'課本');}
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
/** 整理成畫面用的樹：大類 → 出版社 → [細項的鍵, 名稱, 題數]，題數多的在前；大類的題數一題只算一次。課本照例題、隨堂練習、習題排。
 *  S 是選定的出處：換了範圍以後沒有題目的也列出來（0 題），老師才看得到、取消得掉。 */
function srcTree(L,S){
  const num=new Map(),cat=new Map(),inc=(m,k)=>m.set(k,(m.get(k)||0)+1);
  L.forEach(x=>{const K=srcKeys(x);K.forEach(k=>inc(num,k));new Set(K.map(srcCat)).forEach(c=>inc(cat,c));});
  (S||[]).forEach(k=>{const c=k.includes('\u0001')?srcCat(k):k;if(c!==k&&!num.has(k))num.set(k,0);if(!cat.has(c))cat.set(c,0);});
  const rank=n=>{const i=['例題','例題、隨堂練習','隨堂練習','習題'].indexOf(n);return i<0?9:i;};
  return SRC_CATS.filter(([c])=>cat.has(c)).map(([c,name])=>{
    const pubs=new Map();
    num.forEach((n,k)=>{const [a,p,t]=k.split('\u0001');if(a!==c)return;if(!pubs.has(p))pubs.set(p,[]);pubs.get(p).push([k,t,n]);});
    pubs.forEach(A=>A.sort((a,b)=>(c==='book'?rank(a[1])-rank(b[1]):/^沒有標校名/.test(a[1])-/^沒有標校名/.test(b[1]))||b[2]-a[2]));
    return {cat:c,name,n:cat.get(c),pubs:[...pubs].sort((a,b)=>!a[0]-!b[0]||(a[0]<b[0]?-1:1)).sort((a,b)=>(b[0]==='')-(a[0]===''))};
  });
}
/** 選定的出處，寫成一句話：「課本、講義（南一 EZ講義）」這種；太多就寫幾項。 */
function srcText(S){
  const L=SRC_CATS.flatMap(([c,name])=>{
    if(S.has(c))return [name];
    const I=[...S].filter(k=>k.startsWith(c+'\u0001')).map(k=>k.split('\u0001')).map(([,p,t])=>(p&&!t.includes('（')?p+' ':'')+(c==='book'&&!/^課本/.test(t)?'課本':'')+t);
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
