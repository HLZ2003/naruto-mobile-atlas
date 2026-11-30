/* Two individually observed PNG poses. Coordinates are normalized in the original
   Tencent canvas, including its transparent margins. Feet stay fixed. */
(() => {
  const studies = {
    '90001': { file:'bd2.png', bounds:[87,96,351,489], chest:.414, fields:[
      {x:.335,y:.208,rx:.128,ry:.064,amp:.0045,speed:1.54,phase:.5},
      {x:.549,y:.299,rx:.066,ry:.028,amp:.008,speed:2.12,phase:1.3}
    ]},
    '90312': { file:'bd2.png', bounds:[0,120,412,458], chest:.467, fields:[
      {x:.894,y:.508,rx:.19,ry:.095,amp:.014,speed:1.6,phase:.2},
      {x:.54,y:.355,rx:.13,ry:.071,amp:.0048,speed:1.26,phase:1.2}
    ]}
  };
  function study(id,src) { const s=studies[id]; return s && src.includes('/'+s.file) ? s : null; }
  function animate(img,box,id) {
    const s=study(id,img.currentSrc||img.src);
    if(!s) return null;
    const canvas=document.createElement('canvas');
    const w=img.naturalWidth,h=img.naturalHeight;
    canvas.width=w;canvas.height=h;canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');if(!ctx)return null;
    // Scanline strips share the same continuous edge coordinates. Displacement
    // fields taper to zero away from the selected hair tips, tie or cloak.
    const cols=15, rows=116, strips=[];
    for(let row=0;row<rows;row++){
      const sy=row*h/rows,yn=(row+.5)/rows;
      const weights=[];
      for(let c=0;c<=cols;c++){
        const xn=c/cols;
        weights.push(s.fields.map(f=>{
          const q=((xn-f.x)/f.rx)**2+((yn-f.y)/f.ry)**2;
          return q>=1?0:f.amp*w*(1-q)**2;
        }));
      }
      const breath=y=>Math.abs(y-s.chest)<.21 ? Math.pow(1-((y-s.chest)/.21)**2,3)*h*.004:0;
      strips.push({sy,ey:(row+1)*h/rows,weights,by:breath(row/rows),eyb:breath((row+1)/rows)});
    }
    let frame=0,last=-100,visible=true,alive=true;
    function draw(ms){
      if(!alive)return;
      if(visible && !document.hidden && ms-last>=48){
        last=ms; const sec=ms/1000,b=Math.sin(sec*1.45);
        const phase=s.fields.map(f=>Math.sin(sec*f.speed+f.phase));
        ctx.clearRect(0,0,w,h);
        for(const row of strips){
          const top=row.sy+row.by*b,bottom=row.ey+row.eyb*b;
          const topPixel=Math.round(top),height=Math.round(bottom)-topPixel;
          let px=0;
          for(let c=1;c<=cols;c++){
            const weight=row.weights[c],end=Math.round(w*c/cols+weight[0]*phase[0]+weight[1]*phase[1]);
            ctx.drawImage(img,(c-1)*w/cols,row.sy,w/cols,row.ey-row.sy,px,topPixel,end-px,height);
            px=end;
          }
        }
        if(!canvas.isConnected){box.append(canvas);img.style.visibility='hidden'}
      }
      frame=requestAnimationFrame(draw);
    }
    const observer=new IntersectionObserver(v=>{visible=v[0].isIntersecting});observer.observe(box);
    frame=requestAnimationFrame(draw);
    return ()=>{alive=false;cancelAnimationFrame(frame);observer.disconnect();canvas.remove();img.style.visibility=''};
  }
  window.PoseMotion={study,animate};
})();
