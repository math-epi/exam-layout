/* ============================================================
 * 介面｜文字顏色
 * ------------------------------------------------------------
 * 選取文字、數學式，或兩者一起選後改顏色。九種顏色和講義排版工作台、數學式編輯器相同，要改時一起改。
 * 存成 \ExamCa{…}～\ExamCi{…}（和粗體、字級一樣是一個指令包一段），類別檔和預覽樣式（.cfa～.cfi）都由 TX_COL 產生。
 * 入口：applyFmt(el,'col:a')、applyFmt(el,'col:')（回到原色）；colorBtn 是工具列上的按鈕，按了打開色盤。
 * ============================================================ */

const TX_COL=[['a','C00000','深紅'],['b','FF0000','紅'],['c','E36C0A','橘'],['d','B8860B','土黃'],['e','00803C','綠'],['f','0070C0','藍'],['g','002060','深藍'],['h','7030A0','紫'],['i','595959','灰']];
const isColorCmd=g=>/^ExamC[a-i]$/.test(g.cmd);
TX_COL.forEach(([k])=>{FMT_TAGS['ExamC'+k]=['<span class="cf cf'+k+'">','</span>'];FMT_CLS['ExamC'+k]='cf cf'+k;});
// 接在主樣式表後面：列印檔只抄第一個 <style>，另外開一個會讓列印檔沒有顏色
document.querySelector('style').append('\n'+TX_COL.map(([k,c])=>`.cf${k}{color:#${c}}html.dark .rte .cf${k}{color:color-mix(in srgb,#${c} 55%,#fff)}`).join('\n'));

/** 去掉數學式裡自己設的顏色（\textcolor{#C00000}{…}），內容留著；當上下標時保留大括號 */
function mathUncolor(t){
  const re=/([\^_]\s*)?\\textcolor\s*\{#[0-9A-Fa-f]{6}\}\s*(?=\{)/;let m;
  while((m=re.exec(t))){
    const o=m.index+m[0].length,c=matchBrace(t,o);if(c<0)break;
    const body=t.slice(o+1,c),after=t.slice(c+1);
    t=t.slice(0,m.index)+(m[1]?m[1]+'{'+body+'}':body+(/\\[A-Za-z]+$/.test(body)&&/^[A-Za-z]/.test(after)?' ':''))+after;
  }
  return t;
}

/** 只改群組的一部分（顏色、字級共用）：g 裡選到的 s～e 用指令 now，其餘維持原本的 was（空字串＝不包）；中間隔著粗體等其他格式時，鑽進去只改選到的部分。
 *  match 認出同一類的指令，clean 清理選到的內容。傳回新文字和選取範圍 */
function regroup(v,g,s,e,was,now,match,clean=t=>t){
  let out='',run='',cur='',a=-1,b=-1;
  const flush=()=>{
    if(!run){cur='';return;}
    const pre=cur?'\\'+cur+'{':'';
    if(cur===now&&a<0)a=out.length+pre.length;
    out+=pre+run+(cur?'}':'');
    if(cur===now)b=out.length-(cur?1:0);
    run='';cur='';
  };
  const add=(t,c)=>{if(!t)return;if(run&&cur!==c)flush();cur=c;run+=t;};
  const piece=(x,y)=>{   // 一段純文字或數學式，依選取範圍切開
    const p=Math.min(Math.max(s,x),y),q=Math.min(Math.max(e,x),y);
    add(v.slice(x,p),was);if(q>p)add(clean(v.slice(p,q)),now);add(v.slice(q,y),was);
  };
  const walk=l=>l.forEach(k=>{
    if(k.t==='text')piece(k.s,k.e);
    else if(k.t==='math')piece(k.s,k.e);
    else if(k.c+1<=s||k.o>=e)add(v.slice(k.o,k.c+1),was);
    else if(k.o>=s&&k.c+1<=e)add(clean(dropFmt(v.slice(k.o,k.c+1),match)),now);
    else{flush();out+='\\'+k.cmd+'{';walk(k.kids);flush();out+='}';}
  });
  walk(g.kids);flush();
  return {out,a:Math.max(0,a),b:Math.max(0,a,b)};
}

function setColor(el,key){
  el.focus();
  const v=el.value,groups=fmtGroups(v);
  let [s,e]=fmtSnap(groups,el.selectionStart,el.selectionEnd);
  if(s===e){toast('請先選取要改顏色的文字或數學式。');return;}
  const done=(txt,a,b,x,y)=>{el.setRangeText(txt,a,b,'end');el.setSelectionRange(x,y);el.dispatchEvent(new Event('input',{bubbles:true}));};
  if(dollarCnt(v.slice(s,e))%2===1){toast('選取範圍只包含到數學式的一半（$ 不成對），請重新選取。');return;}
  if(dollarCnt(v.slice(0,s))%2===1){   // 直接在原始碼裡選了數學式的一部分
    const body=mathUncolor(v.slice(s,e)),hex=key&&TX_COL.find(x=>x[0]===key)[1],pre=hex?'\\textcolor{#'+hex+'}{':'';
    done(pre+body+(hex?'}':''),s,e,s+pre.length,s+pre.length+body.length);return;
  }
  // 剛好選滿粗體、底線的內容時，顏色包在它們外面：底線跟著變色，長算式在 PDF 也才能換行
  for(let g;(g=groups.find(x=>x.cs===s&&x.c===e&&!isColorCmd(x)));){s=g.o;e=g.c+1;}
  const G=groups.filter(g=>isColorCmd(g)&&g.cs<=s&&e<=g.c).pop();
  if(G){
    const r=regroup(v,G,s,e,G.cmd,key?'ExamC'+key:'',isColorCmd,mathUncolor);
    done(r.out,G.o,G.c+1,G.o+r.a,G.o+r.b);return;
  }
  const body=mathUncolor(dropFmt(v.slice(s,e),isColorCmd)),pre=key?'\\ExamC'+key+'{':'';
  done(pre+body+(key?'}':''),s,e,s+pre.length,s+pre.length+body.length);
}
/** 選取範圍目前的顏色代號；沒有設定傳回空字串 */
function colorOf(el){
  const gs=fmtGroups(el.value),[s,e]=fmtSnap(gs,el.selectionStart,el.selectionEnd);
  const g=gs.filter(x=>isColorCmd(x)&&(x.cs<=s&&e<=x.c||x.o===s&&x.c+1===e)).pop();
  return g?g.cmd.slice(5):'';
}

/** 色盤：打開在按鈕旁邊；挑好、按別處或按 Esc 就收起來 */
const colorPal={el:null,btn:null};
function colorPalHide(){if(colorPal.el){colorPal.el.remove();colorPal.el=null;if(colorPal.btn)colorPal.btn.setAttribute('aria-expanded','false');colorPal.btn=null;}}
function colorPalShow(btn,pick,now){
  const same=colorPal.btn===btn;colorPalHide();if(same)return;
  const sw=(k,c,n)=>{
    const b=h('button',{type:'button',class:'cfsw'+(k===now?' on':''),title:n,'aria-label':n,'data-c':k,style:c?'background:#'+c:''},k?'':'原色');
    b.addEventListener('click',()=>{colorPalHide();pick(k);});return b;};
  const p=colorPal.el=h('div',{id:'colorPal',role:'group','aria-label':'文字顏色'},...TX_COL.map(([k,c,n])=>sw(k,c,n)),sw('','','回到原本的顏色'));
  p.addEventListener('mousedown',e=>e.preventDefault());
  colorPal.btn=btn;btn.setAttribute('aria-expanded','true');document.body.append(p);
  const r=btn.getBoundingClientRect(),t=r.bottom+4;
  p.style.left=Math.max(4,Math.min(innerWidth-p.offsetWidth-4,r.left))+'px';
  p.style.top=(t+p.offsetHeight>innerHeight-4?r.top-p.offsetHeight-4:t)+'px';
}
document.addEventListener('mousedown',e=>{if(colorPal.el&&!colorPal.el.contains(e.target)&&!colorPal.btn.contains(e.target))colorPalHide();},true);
document.addEventListener('keydown',e=>{if(colorPal.el&&e.key==='Escape'){e.stopPropagation();e.preventDefault();colorPalHide();}},true);
document.addEventListener('scroll',colorPalHide,true);

/** 工具列上的「A」按鈕。pick(key)：挑好顏色；now()：目前的顏色代號（可省略） */
function colorBtn(cls,pick,now){
  const b=h('button',{type:'button',class:cls+' cfbtn',title:'文字顏色（數學式也可以）','aria-label':'文字顏色','aria-haspopup':'true','aria-expanded':'false'});
  b.innerHTML='<span class="cfico">A</span>';
  b.addEventListener('mousedown',e=>e.preventDefault());
  b.addEventListener('click',e=>{e.stopPropagation();colorPalShow(b,pick,now?now():null);});
  return b;
}
