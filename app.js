(() => {
const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d',{alpha:false});
const input=document.querySelector('#photos'),thumbs=document.querySelector('#thumbs'),empty=document.querySelector('#emptyState');
const $=id=>document.getElementById(id);
let images=[],targets=[],particles=[],current=0,playing=false,raf=0,last=0,recorder=null,sequenceTimer=null,sequenceMode=false;
const W=540,H=840,TAU=Math.PI*2;
const rand=(a,b)=>a+Math.random()*(b-a);
function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d)}
new ResizeObserver(resize).observe(canvas);resize();
function makeTarget(img,count){
 const off=document.createElement('canvas'),o=off.getContext('2d');off.width=240;off.height=360;
 const scale=Math.min(210/img.width,330/img.height),w=img.width*scale,h=img.height*scale;
 o.drawImage(img,(240-w)/2,(360-h)/2,w,h);
 const data=o.getImageData(0,0,240,360).data,pts=[],stride=Math.max(1,Math.floor(Math.sqrt(240*360/count)));
 for(let y=0;y<360;y+=stride)for(let x=0;x<240;x+=stride){const i=(y*240+x)*4;if(data[i+3]>80&&data[i]+data[i+1]+data[i+2]>35)pts.push({x:x/240,y:y/360,c:'rgb('+data[i]+','+data[i+1]+','+data[i+2]+')'})}
 for(let i=pts.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pts[i],pts[j]]=[pts[j],pts[i]]}
 return Array.from({length:count},(_,i)=>pts[i%Math.max(1,pts.length)]||{x:Math.random(),y:Math.random(),c:'#fff'});
}
function flowerPoint(i,count){
 const a=i/count*TAU*9,petal=.5+.5*Math.cos(6*a),r=.035+.19*petal;
 return {x:.5+Math.cos(a)*r,y:.39+Math.sin(a)*r*1.12,c:['#ffb6dc','#f6d58b','#a8e9ff','#d4b6ff'][i%4]};
}
function setPoints(list,label,instant=false){
 particles.forEach((p,i)=>{const q=list[i]||list[i%list.length];p.tx=.275+q.x*.45;p.ty=.20+q.y*.52;p.c=q.c||'#fff';if(instant){p.x=p.tx;p.y=p.ty}});
 $('status').textContent=label;
}
function applyTarget(n,instant=false){if(!targets.length)return;current=(n+targets.length)%targets.length;setPoints(targets[current],'POTRET '+(current+1)+' / '+targets.length,instant)}
function burst(){particles.forEach(p=>{const a=rand(0,TAU),v=rand(.008,.035);p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.x=rand(.25,.75);p.y=rand(.2,.8)});$('status').textContent='PARTICLE BURST';}
function rebuild(){const count=+$('density').value;targets=images.map(im=>makeTarget(im,count));particles=Array.from({length:count},(_,i)=>({x:rand(0,1),y:rand(0,1),tx:.5,ty:.5,c:'#fff',vx:0,vy:0,phase:rand(0,TAU)}));if(targets.length)applyTarget(0,true)}
function drawButterflies(ts){
 for(let k=0;k<5;k++){const x=270+Math.sin(ts*.00035+k*2.1)*170,y=420+Math.cos(ts*.00042+k*1.7)*240;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(ts*.001+k)*.35);ctx.globalAlpha=.48;
  const flap=Math.abs(Math.sin(ts*.012+k))*7+2;ctx.fillStyle=k%2?'#9beeff':'#f3b8e8';ctx.shadowBlur=15;ctx.shadowColor=ctx.fillStyle;
  ctx.beginPath();ctx.ellipse(-flap/2,-3,flap,5,-.4,0,TAU);ctx.ellipse(flap/2,-3,flap,5,.4,0,TAU);ctx.fill();ctx.restore();
 }
}
function draw(ts){
 const w=canvas.width,h=canvas.height,scale=Math.min(w/W,h/H),ox=(w-W*scale)/2,oy=(h-H*scale)/2;
 ctx.fillStyle='rgba(5,6,16,.22)';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
 const speed=+$('speed').value,sz=+$('size').value,glow=+$('glow').value/100,dt=Math.min((ts-last)/16.67||1,2);last=ts;
 ctx.globalCompositeOperation='lighter';
 for(const p of particles){
  const dx=p.tx-p.x,dy=p.ty-p.y;p.vx=(p.vx||0)*.90+dx*.045*speed*dt;p.vy=(p.vy||0)*.90+dy*.045*speed*dt;
  p.x+=p.vx;p.y+=p.vy;
  const drift=playing?Math.sin(ts*.001+p.phase)*.0015:0,x=p.x*W+drift*W,y=p.y*H+Math.cos(ts*.001+p.phase)*drift*H;
  ctx.globalAlpha=.52+glow*.45;ctx.fillStyle=p.c;ctx.shadowBlur=glow*13;ctx.shadowColor=p.c;ctx.beginPath();ctx.arc(x,y,sz,0,TAU);ctx.fill();
 }
 drawButterflies(ts);ctx.restore();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';raf=requestAnimationFrame(draw);
}
function start(){if(!images.length)return;playing=!playing;$('play').textContent=playing?'Ⅱ Jeda animasi':'▶ Mulai animasi';
 if(playing){last=0;raf=requestAnimationFrame(draw);sequenceMode=true;clearInterval(sequenceTimer);sequenceTimer=setInterval(()=>{if(!playing)return;burst();setTimeout(()=>applyTarget(current+1),450)},Math.max(5000,8500/+ $('speed').value))}
 else{clearInterval(sequenceTimer);sequenceTimer=null;sequenceMode=false}}
function renderThumbs(){thumbs.innerHTML='';images.forEach((im,i)=>{const el=document.createElement('img');el.className='thumb';el.src=im.src;el.alt='Foto '+(i+1);thumbs.append(el)});$('photoCount').textContent=images.length+' FOTO';empty.hidden=images.length>0;['play','next','record'].forEach(id=>$(id).disabled=!images.length);['flower','burst'].forEach(id=>$(id).disabled=false)}
input.addEventListener('change',async e=>{const files=[...e.target.files].filter(f=>f.type.startsWith('image/')).slice(0,8);images=await Promise.all(files.map(file=>new Promise(resolve=>{const url=URL.createObjectURL(file),im=new Image();im.onload=()=>resolve({src:url,img:im});im.src=url})));renderThumbs();rebuild();if(!playing){last=0;raf=requestAnimationFrame(draw)}});
$('play').onclick=start;$('next').onclick=()=>{burst();setTimeout(()=>applyTarget(current+1),350)};
$('flower').onclick=()=>{const list=particles.map((p,i)=>flowerPoint(i,particles.length));setPoints(list,'FORMASI BUNGA');};
$('burst').onclick=burst;
['density','size','speed','glow'].forEach(id=>$(id).addEventListener('input',()=>{$(id+'Out').textContent=id==='speed'?$('speed').value+'×':id==='glow'?$('glow').value+'%':$(''+id).value+(id==='size'?'':'');if(id==='density'&&images.length)rebuild()}));
$('record').onclick=()=>{if(!canvas.captureStream||!window.MediaRecorder){alert('Browser ini belum mendukung rekaman Canvas. Coba Chrome terbaru.');return}
 if(recorder&&recorder.state==='recording'){recorder.stop();$('record').textContent='● Rekam WebM';return}
 const stream=canvas.captureStream(30),chunks=[];try{recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9'})}catch{recorder=new MediaRecorder(stream)}
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='particle-portrait.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
 recorder.start();$('record').textContent='■ Hentikan rekaman';};
if(!particles.length)particles=Array.from({length:+$('density').value},()=>({x:rand(0,1),y:rand(0,1),tx:.5,ty:.5,c:'#b8eaff',vx:0,vy:0,phase:rand(0,TAU)}));ctx.fillStyle='#070811';ctx.fillRect(0,0,canvas.width,canvas.height);raf=requestAnimationFrame(draw);
})();