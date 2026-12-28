(() => {
const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d',{alpha:false});
const input=document.querySelector('#photos'),thumbs=document.querySelector('#thumbs'),empty=document.querySelector('#emptyState');
const $=id=>document.getElementById(id);
let images=[],targets=[],particles=[],current=0,playing=false,raf=0,last=0,recording=null,recorder=null;
const W=540,H=840;
function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d)}
new ResizeObserver(resize).observe(canvas);resize();
const rand=(a,b)=>a+Math.random()*(b-a);
function makeTarget(img,count){
 const off=document.createElement('canvas'),o=off.getContext('2d');off.width=240;off.height=360;
 const scale=Math.min(210/img.width,330/img.height),w=img.width*scale,h=img.height*scale;
 o.drawImage(img,(240-w)/2,(360-h)/2,w,h);
 const data=o.getImageData(0,0,240,360).data,pts=[];
 const stride=Math.max(1,Math.floor(Math.sqrt(240*360/count)));
 for(let y=0;y<360;y+=stride)for(let x=0;x<240;x+=stride){const i=(y*240+x)*4,a=data[i+3];if(a>80&&data[i+0]+data[i+1]+data[i+2]>35)pts.push({x:x/240,y:y/360,c:'rgb('+data[i]+','+data[i+1]+','+data[i+2]+')'})}
 for(let i=pts.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pts[i],pts[j]]=[pts[j],pts[i]]}
 return Array.from({length:count},(_,i)=>pts[i%pts.length]||{x:Math.random(),y:Math.random(),c:'#fff'});
}
function rebuild(){
 const count=+$('density').value;targets=images.map(im=>makeTarget(im,count));
 particles=Array.from({length:count},(_,i)=>({x:rand(0,1),y:rand(0,1),tx:.5,ty:.5,c:'#fff',vx:0,vy:0,phase:rand(0,6.28)}));
 if(targets.length)applyTarget(0,true);
}
function applyTarget(n,instant=false){if(!targets.length)return;current=(n+targets.length)%targets.length;const t=targets[current];particles.forEach((p,i)=>{const q=t[i];p.tx=.275+q.x*.45;p.ty=.285+q.y*.43;p.c=q.c;if(instant){p.x=p.tx;p.y=p.ty}});$('status').textContent='FORMASI '+(current+1)+' / '+targets.length}
function draw(ts){
 const w=canvas.width,h=canvas.height,scale=Math.min(w/W,h/H),ox=(w-W*scale)/2,oy=(h-H*scale)/2;
 ctx.fillStyle='rgba(5,6,16,.25)';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
 const speed=+$('speed').value,sz=+$('size').value,glow=+$('glow').value/100,dt=Math.min((ts-last)/16.67||1,2);last=ts;
 ctx.globalCompositeOperation='lighter';
 for(const p of particles){const dx=p.tx-p.x,dy=p.ty-p.y;p.x+=dx*Math.min(.09*speed*dt,1);p.y+=dy*Math.min(.09*speed*dt,1);
 const drift=playing?Math.sin(ts*.001+p.phase)*.0015:0;
 const x=p.x*W+drift*W,y=p.y*H+Math.cos(ts*.001+p.phase)*drift*H;
 ctx.globalAlpha=.45+glow*.55;ctx.fillStyle=p.c;ctx.shadowBlur=glow*12;ctx.shadowColor=p.c;ctx.beginPath();ctx.arc(x,y,sz,0,Math.PI*2);ctx.fill();}
 ctx.restore();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 raf=requestAnimationFrame(draw);
}
function start(){if(!images.length)return;playing=!playing;$('play').textContent=playing?'Ⅱ Jeda animasi':'▶ Mulai animasi';if(playing){cancelAnimationFrame(raf);last=0;raf=requestAnimationFrame(draw);if(!window.__morphTimer)window.__morphTimer=setInterval(()=>{if(playing)applyTarget(current+1)},Math.max(1800,4500/+ $('speed').value))}else{clearInterval(window.__morphTimer);window.__morphTimer=null}}
function renderThumbs(){thumbs.innerHTML='';images.forEach((im,i)=>{const el=document.createElement('img');el.className='thumb';el.src=im.src;el.alt='Foto '+(i+1);thumbs.append(el)});$('photoCount').textContent=images.length+' FOTO';empty.hidden=images.length>0;['play','next','record'].forEach(id=>$(id).disabled=!images.length)}
input.addEventListener('change',async e=>{const files=[...e.target.files].filter(f=>f.type.startsWith('image/')).slice(0,8);images=await Promise.all(files.map(file=>new Promise(resolve=>{const url=URL.createObjectURL(file),im=new Image();im.onload=()=>resolve({src:url,img:im});im.src=url})));renderThumbs();rebuild();if(!playing){cancelAnimationFrame(raf);last=0;raf=requestAnimationFrame(draw)}});
$('play').onclick=start;$('next').onclick=()=>applyTarget(current+1);
['density','size','speed','glow'].forEach(id=>$(id).addEventListener('input',()=>{$(id+'Out').textContent=id==='speed'?$('speed').value+'×':id==='glow'?$('glow').value+'%':$(''+id).value+(id==='size'?'':'');if(id==='density'&&images.length)rebuild()}));
$('record').onclick=()=>{if(!canvas.captureStream||!window.MediaRecorder){alert('Browser ini belum mendukung rekaman Canvas. Coba Chrome terbaru.');return}
 if(recorder&&recorder.state==='recording'){recorder.stop();$('record').textContent='● Rekam WebM';return}
 const stream=canvas.captureStream(30),chunks=[];try{recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9'})}catch{recorder=new MediaRecorder(stream)}
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='particle-portrait.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};recorder.start();$('record').textContent='■ Hentikan rekaman';};
ctx.fillStyle='#070811';ctx.fillRect(0,0,canvas.width,canvas.height);raf=requestAnimationFrame(draw);
})();