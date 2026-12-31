/* ============================================================
 * 匯入 Word｜WMF 圖 → PNG
 * ------------------------------------------------------------
 * 瀏覽器不會顯示 WMF，這裡照檔案裡的畫圖指令畫到 canvas。只做題目圖會用到的：線、折線、多邊形、圓、矩形、文字。
 * 傳回 {data:PNG bytes, eq:看起來是一條數學式}；有不會畫的內容（例如點陣圖）傳回 null，寧可標「讀不到」也不要畫錯。
 * ============================================================ */
const WMF_SYM=(()=>{const o={},t='2d−b4×b8÷a3≤b3≥b9≠b1±a5∞d7⋅ce∈cf∉c7∩c8∪cc⊂cd⊆de⇒db⇔ae→b0°a2′5e⊥d0∠7c|bd|bc…bb≈ba≡e5∑f2∫5c∴e6⎛e7⎜e8⎝f6⎞f7⎟f8⎠e9⎡ea⎢eb⎣f9⎤fa⎥fb⎦ec⎧ed⎨ee⎩ef⎪fc⎫fd⎬fe⎭61α62β67γ64δ65ε71θ6cλ6dμ70π72ρ73σ77ω66φ6aϕ44Δ53Σ57Ωe1⟨f1⟩';for(const m of t.matchAll(/([0-9a-f]{2})(.)/gu))o[parseInt(m[1],16)]=m[2];return o;})();
const WMF_SKIP=new Set([0x127,0x103,0x102,0x104,0x106,0x107,0x201,0x626,0x12C,0x416,0x415,0x20A,0x234,0x35,0x108,0x231,0x149,0]);

function wmfPng(b,scale=4){
  if(!b||b.length<40)return null;
  const d=new DataView(b.buffer,b.byteOffset,b.byteLength),head=d.getUint32(0,true)===0x9AC6CDD7;
  const recs=[];for(let p=(head?22:0)+18;p+6<=b.length;){const n=d.getUint32(p,true),f=d.getUint16(p+4,true);if(n<3||p+n*2>b.length+2)break;recs.push({f,q:p+6,end:Math.min(b.length,p+n*2)});p+=n*2;}
  let L=0,T=0,R=0,B=0,inch=1440;
  if(head){L=d.getInt16(6,true);T=d.getInt16(8,true);R=d.getInt16(10,true);B=d.getInt16(12,true);inch=d.getUint16(14,true)||1440;}
  else{
    const org=recs.find(r=>r.f===0x20B),ext=recs.find(r=>r.f===0x20C);if(!ext)return null;
    if(org){T=d.getInt16(org.q,true);L=d.getInt16(org.q+2,true);}B=T+d.getInt16(ext.q,true);R=L+d.getInt16(ext.q+2,true);inch=Math.max(1,Math.abs(R-L)/250*96);
  }
  if(R===L||B===T)return null;
  const k=96/inch*scale,cv=document.createElement('canvas');
  cv.width=Math.min(3000,Math.max(1,Math.round(Math.abs(R-L)*k)));cv.height=Math.min(3000,Math.max(1,Math.round(Math.abs(B-T)*k)));
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
  let ox=L,oy=T,ex=R-L,ey=B-T,font={h:12},pen={w:1,s:0,c:'#000'},brush={s:1},x=0,y=0,al=0,color='#000',curve=false,bad=false,text=0;const objs=[],names=new Set(),save=[];
  const X=v=>(v-ox)/ex*cv.width,Y=v=>(v-oy)/ey*cv.height,sx=()=>cv.width/Math.abs(ex),rgb=v=>'rgb('+(v&255)+','+(v>>8&255)+','+(v>>16&255)+')';
  const add=o=>{let i=objs.findIndex(z=>z===null);if(i<0)i=objs.length;objs[i]=o;};
  const stroke=()=>{if((pen.s&15)===5)return;g.strokeStyle=pen.c;g.lineWidth=Math.max(scale*.7,(pen.w||0)*sx());g.setLineDash([[],[6,3],[2,2],[6,2,2,2],[6,2,2,2,2,2]][pen.s&15]?.map(v=>v*scale)||[]);g.stroke();g.setLineDash([]);};
  const fill=()=>{if(brush.s===1)return;g.fillStyle=brush.c||'#000';g.fill('evenodd');};
  const big5=new TextDecoder('big5'),w1252=new TextDecoder('windows-1252');
  const write=(by,xx,yy,dx)=>{
    if(al&1){xx=x;yy=y;}
    const sym=/symbol|MT Extra/i.test(font.n||''),zh=font.cs===136,t=zh?big5.decode(by):sym?[...by].map(c=>WMF_SYM[c]||String.fromCharCode(c)).join(''):w1252.decode(by),cs=[...t];
    if(t.trim())text++;names.add(font.n);
    g.fillStyle=color;g.font=(font.i?'italic ':'')+(font.b>600?'bold ':'')+Math.max(1,font.h*sx())+'px "Times New Roman","Liberation Serif","Noto Serif TC","PMingLiU",serif';
    g.textBaseline=(al&24)===24?'alphabetic':(al&8)?'bottom':'top';
    let u=X(xx);if(dx&&dx.length===cs.length)cs.forEach((c,i)=>{g.fillText(c,u,Y(yy));u+=dx[i]*sx();});else{if(al&2)u-=g.measureText(t).width/((al&6)===6?2:1);g.fillText(t,u,Y(yy));}
  };
  for(const {f,q,end} of recs){
    const s=i=>q+i*2+2<=b.length?d.getInt16(q+i*2,true):0;
    const poly=(at,n)=>{for(let i=0;i<n;i++)g[i?'lineTo':'moveTo'](X(s(at+2*i)),Y(s(at+1+2*i)));};
    const oval=()=>g.ellipse((X(s(3))+X(s(1)))/2,(Y(s(2))+Y(s(0)))/2,Math.abs(X(s(1))-X(s(3)))/2,Math.abs(Y(s(0))-Y(s(2)))/2,0,0,7);
    if(f===0x20B){oy=s(0);ox=s(1);}
    else if(f===0x20C){ey=s(0)||1;ex=s(1)||1;}
    else if(f===0x2FB){let n='';for(let i=q+18;i<end&&b[i];i++)n+=String.fromCharCode(b[i]);add({t:'f',h:Math.abs(s(0)),b:s(4),i:b[q+10],cs:b[q+13],n});}
    else if(f===0x2FA)add({t:'p',s:s(0),w:s(1),c:rgb(d.getUint32(q+6,true))});
    else if(f===0x2FC)add({t:'b',s:s(0),c:rgb(d.getUint32(q+2,true))});
    else if(f===0xF7||f===0x6FF||f===0x142||f===0x1F9)add({t:'x'});
    else if(f===0x12D){const o=objs[s(0)];if(o){if(o.t==='f')font=o;else if(o.t==='p')pen=o;else if(o.t==='b')brush=o;}}
    else if(f===0x1F0)objs[s(0)]=null;
    else if(f===0x12E)al=s(0);
    else if(f===0x209)color=rgb(d.getUint32(q,true));
    else if(f===0x214){y=s(0);x=s(1);}
    else if(f===0x213){g.beginPath();g.moveTo(X(x),Y(y));y=s(0);x=s(1);g.lineTo(X(x),Y(y));stroke();}
    else if(f===0x325||f===0x324){const n=s(0);if(n>12)curve=true;g.beginPath();poly(1,n);if(f===0x324){g.closePath();fill();}stroke();}
    else if(f===0x538){curve=true;const m=s(0);let z=1+m;g.beginPath();for(let j=0;j<m;j++){const n=s(1+j);poly(z,n);z+=2*n;g.closePath();}fill();stroke();}
    else if(f===0x418){curve=true;g.beginPath();oval();fill();stroke();}
    else if(f===0x817){curve=true;const cx=(X(s(5))+X(s(7)))/2,cy=(Y(s(4))+Y(s(6)))/2,ang=(yy,xx)=>Math.atan2(Y(yy)-cy,X(xx)-cx);   // 圓弧：起點、終點都是方向
      g.beginPath();g.ellipse(cx,cy,Math.abs(X(s(5))-X(s(7)))/2,Math.abs(Y(s(4))-Y(s(6)))/2,0,ang(s(2),s(3)),ang(s(0),s(1)),true);stroke();}
    else if(f===0x41B){curve=true;g.beginPath();g.rect(X(s(3)),Y(s(2)),X(s(1))-X(s(3)),Y(s(0))-Y(s(2)));fill();stroke();}
    else if(f===0x521){const c=s(0),z=q+2+c+(c&1);write(b.subarray(q+2,q+2+c),d.getInt16(z+2,true),d.getInt16(z,true));}
    else if(f===0xA32){const c=s(2),o=d.getUint16(q+6,true),z=q+8+(o&6?8:0),p=z+c+(c&1);write(b.subarray(z,z+c),s(1),s(0),p+c*2<=end?Array.from({length:c},(_,i)=>d.getInt16(p+i*2,true)):null);}
    else if(f===0x1E)save.push([ox,oy,ex,ey]);
    else if(!WMF_SKIP.has(f))bad=true;
  }
  if(bad)return null;
  const s=atob(cv.toDataURL('image/png').split(',')[1]),data=new Uint8Array(s.length);for(let i=0;i<s.length;i++)data[i]=s.charCodeAt(i);
  return {data,eq:text>0&&!curve&&cv.height/scale<130&&[...names].every(n=>/times|symbol|mt extra|euclid|細明|明體|標楷|MingLiU|DFKai/i.test(n||''))};
}
