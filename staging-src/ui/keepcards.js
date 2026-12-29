// © math.epi
// 重畫題目清單時，沒變的卡片留著用。只有上一步／下一步會這樣畫（adoptSections 保證沒變的題目是同一個物件）；
// 其他時候都整份重做。

/** 記下卡片是替哪一個項目做的；上下移按鈕能不能按，要看是不是第一個或最後一個 */
function cardMark(card,arr,item,sec){
  card._for={arr,item,sec,ends:cardEnds(arr,item)};return card;
}
const cardEnds=(arr,item)=>(arr[0]===item?1:0)+(arr[arr.length-1]===item?2:0);
const cardFits=(card,arr,item,sec)=>{const f=card&&card._for;return !!f&&f.arr===arr&&f.item===item&&f.sec===sec&&f.ends===cardEnds(arr,item);};

/* 有圖的卡片一律重做：圖寬等數字是量預覽來的，題目沒變也可能不同 */

/** 讓 box 裡剛好是 els 這幾個、依這個順序；已經在位置上的不動，免得重新排版 */
function syncKids(box,els){
  const want=new Set(els);[...box.children].forEach(c=>{if(!want.has(c))c.remove();});
  els.forEach((el,i)=>{if(box.children[i]!==el)box.insertBefore(el,box.children[i]||null);});
}

const cardMap=(box,key)=>new Map([...box.children].map(c=>[c.dataset[key],c]));

function keepSecCards(box){
  const olds=cardMap(box,'sid');
  syncKids(box,S.sections.map((s,i)=>{
    const card=olds.get(String(s.id));
    if(!cardFits(card,S.sections,s,s)||!card._list)return secCard(s,i);
    const qs=cardMap(card._list,'qid');
    syncKids(card._list,s.qs.map(q=>{const c=qs.get(String(q.id));return cardFits(c,s.qs,q,s)&&!figsOf(q).length?c:qCard(s,q);}));
    return card;
  }));
}
