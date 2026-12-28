(() => {
'use strict';
const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d',{alpha:false});
const input=document.querySelector('#photos'),thumbs=document.querySelector('#thumbs'),empty=document.querySelector('#emptyState');
const $=id=>document.getElementById(id);
const W=540,H=960,TAU=Math.PI*2;
let images=[],targets=[],particles=[],current=0,raf=0,last=0,recorder=null;
let renderEnabled=false,phase='idle',phaseStart=0,transitionStarted=false;
const rand=(a,b)=>a+Math.random()*(b-a);
const petalColors=['#ffb6dc','#f6d58b','#a8e9ff','#d4b6ff'];
function resize(){
 const d=Math.min(devicePixelRatio||1,1.25);
 canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);
 ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
}
new ResizeObserver(resize).observe(canvas);resize();
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else if(renderEnabled)requestRender();});
function flowerPoint(i,count){
 const a=i/count*TAU*9,petal=.5+.5*Math.cos(6*a),r=.045+.205*petal;
 return {x:.5+Math.cos(a)*r,y:.43+Math.sin(a)*r*1.12,c:petalColors[i%petalColors.length]};
}
function makeTarget(img,count){
 if(!(img instanceof HTMLImageElement)||!img.complete||!img.naturalWidth)throw new Error('Sumber foto tidak valid.');
 const off=document.createElement('canvas'),o=off.getContext('2d',{willReadFrequently:true});
 off.width=240;off.height=360;
 // Center-crop to a portrait close-up; use a face-filling source photo for best results.
 const sourceRatio=img.naturalWidth/img.naturalHeight,targetRatio=240/360;
 let sx=0,sy=0,sw=img.naturalWidth,sh=img.naturalHeight;
 if(sourceRatio>targetRatio){sw=sh*targetRatio;sx=(img.naturalWidth-sw)/2;}
 else{sh=sw/targetRatio;sy=(img.naturalHeight-sh)/2;}
 o.drawImage(img,sx,sy,sw,sh,0,0,240,360);
 const data=o.getImageData(0,0,240,360).data,pts=[];
 const stride=Math.max(1,Math.floor(Math.sqrt(240*360/count)));
 for(let y=0;y<360;y+=stride)for(let x=0;x<240;x+=stride){
  const k=(y*240+x)*4;if(data[k+3]>80&&data[k]+data[k+1]+data[k+2]>25)
   pts.push({x:x/240,y:y/360,c:'rgb('+data[k]+','+data[k+1]+','+data[k+2]+')'});
 }
 if(!pts.length)throw new Error('Foto tidak menghasilkan data gambar yang bisa diproses.');
 for(let i=pts.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pts[i],pts[j]]=[pts[j],pts[i]];}
 return Array.from({length:count},(_,i)=>pts[i%pts.length]);
}
function requestRender(){if(!renderEnabled||document.hidden||raf)return;last=0;raf=requestAnimationFrame(draw);}
function beginTransition(){
 const target=targets[current];if(!target)return;
 particles.forEach((p,i)=>{const q=target[i];p.tx=.13+q.x*.74;p.ty=.18+q.y*.64;p.targetColor=q.c;});
 $('status').textContent='BUNGA BERTRANSFORMASI MENJADI WAJAH';
 transitionStarted=true;
}
function draw(ts){
 if(!renderEnabled||document.hidden){raf=0;return;}
 const dt=Math.min((ts-last)/16.67||1,2);last=ts;
 if(phase==='flower'&&!transitionStarted&&ts-phaseStart>=900)beginTransition();
 const w=canvas.width,h=canvas.height,scale=Math.min(w/W,h/H),ox=(w-W*scale)/2,oy=(h-H*scale)/2;
 ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
 const speed=+$('speed').value,sz=+$('size').value,glow=+$('glow').value/100;
 ctx.globalCompositeOperation='lighter';let moving=false;
 for(const p of particles){
  const dx=p.tx-p.x,dy=p.ty-p.y;
  p.vx=(p.vx||0)*.88+dx*.052*speed*dt;p.vy=(p.vy||0)*.88+dy*.052*speed*dt;
  p.x+=p.vx;p.y+=p.vy;
  if(Math.abs(dx)+Math.abs(dy)>.0012||Math.abs(p.vx)+Math.abs(p.vy)>.0007)moving=true;
  if(transitionStarted&&p.targetColor&&Math.abs(dx)+Math.abs(dy)<.18)p.c=p.targetColor;
  ctx.globalAlpha=.65+glow*.35;ctx.fillStyle=p.c;ctx.shadowBlur=glow>0?Math.min(10,glow*10):0;ctx.shadowColor=p.c;
  ctx.beginPath();ctx.arc(p.x*W,p.y*H,sz,0,TAU);ctx.fill();
 }
 ctx.restore();ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.globalCompositeOperation='source-over';
 if(transitionStarted&&!moving){phase='portrait';$('status').textContent='POTRET SELESAI · '+(current+1)+' / '+targets.length;}
 if(phase==='flower'||moving){raf=requestAnimationFrame(draw);}else{raf=0;renderEnabled=false;}
}
function startTransform(index=current){
 if(!targets.length)return;
 current=(index+targets.length)%targets.length;
 const count=targets[current].length;
 particles=Array.from({length:count},(_,i)=>{
  const q=flowerPoint(i,count);
  return {x:q.x,y:q.y,tx:q.x,ty:q.y,c:q.c,vx:0,vy:0,targetColor:null};
 });
 renderEnabled=true;phase='flower';phaseStart=performance.now();transitionStarted=false;
 $('status').textContent='PARTIKEL MEMBENTUK BUNGA';
 requestRender();
}
function renderThumbs(){
 thumbs.innerHTML='';
 images.forEach((im,i)=>{const el=document.createElement('img');el.className='thumb';el.src=im.src;el.alt='Foto wajah '+(i+1);thumbs.append(el);});
 $('photoCount').textContent=images.length+' FOTO';
 empty.hidden=images.length>0;
 ['play','next','record'].forEach(id=>$(id).disabled=!images.length);
}
async function rebuild(onProgress=()=>{}){
 const count=+$('density').value;targets=[];
 for(let i=0;i<images.length;i++){
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const img=images[i]&&images[i].img;
  if(!(img instanceof HTMLImageElement)||!img.complete||!img.naturalWidth)throw new Error('Foto '+(i+1)+' belum berhasil dibaca. Pilih ulang JPG atau PNG.');
  if(typeof img.decode==='function'){try{await img.decode();}catch{throw new Error('Browser gagal mendekode foto '+(i+1)+'.');}}
  targets.push(makeTarget(img,count));onProgress(i+1,images.length);
 }
}
const progressBox=$('uploadProgress'),progressBar=$('uploadBar'),progressPercent=$('uploadPercent'),progressStatus=$('uploadStatus'),progressDetail=$('uploadDetail'),uploadError=$('uploadError');
function showProgress(percent,status,detail){progressBox.hidden=false;progressBar.style.width=Math.max(0,Math.min(100,percent))+'%';progressPercent.textContent=Math.round(percent)+'%';progressStatus.textContent=status;progressDetail.textContent=detail||'';}
function readFileWithProgress(file,onProgress){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onprogress=e=>{if(e.lengthComputable)onProgress(e.loaded,e.total);};reader.onload=()=>resolve(new Blob([reader.result],{type:file.type}));reader.onerror=()=>reject(new Error('Gagal membaca '+file.name));reader.onabort=()=>reject(new Error('Pembacaan foto dibatalkan.'));reader.readAsArrayBuffer(file);});}
function decodeImage(blob,name){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),im=new Image();im.onload=()=>resolve({src:url,img:im});im.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Format foto tidak dapat dibuka: '+name));};im.src=url;});}
input.addEventListener('change',async e=>{
 const chosen=[...e.target.files];uploadError.hidden=true;if(!chosen.length)return;
 const files=chosen.filter(f=>f.type.startsWith('image/')).slice(0,8);
 if(!files.length){uploadError.textContent='Pilih foto JPG, PNG, atau WebP.';uploadError.hidden=false;input.value='';return;}
 const tooLarge=files.find(f=>f.size>20*1024*1024);
 if(tooLarge){uploadError.textContent=tooLarge.name+' lebih dari 20 MB.';uploadError.hidden=false;input.value='';return;}
 if(chosen.length>8){uploadError.textContent='Maksimal 8 foto. Hanya 8 foto pertama diproses.';uploadError.hidden=false;}
 const total=files.reduce((n,f)=>n+f.size,0);let loaded=0;const fresh=[];input.disabled=true;
 try{
  showProgress(0,'Membaca foto…','0 dari '+files.length+' foto');
  for(let i=0;i<files.length;i++){
   const file=files[i],blob=await readFileWithProgress(file,part=>showProgress(total?((loaded+part)/total)*65:0,'Membaca foto '+(i+1)+'/'+files.length+'…',file.name+' · '+Math.round(part/file.size*100)+'%'));
   loaded+=file.size;showProgress(65+(i+1)/files.length*15,'Mendekode foto…',(i+1)+' dari '+files.length);
   fresh.push(await decodeImage(blob,file.name));
  }
  showProgress(80,'Foto terbaca','Menyiapkan titik-titik wajah…');
  const old=images;images=fresh;renderEnabled=false;phase='idle';if(raf)cancelAnimationFrame(raf);raf=0;
  renderThumbs();
  await rebuild((done,total)=>showProgress(80+done/total*19,'Menyiapkan partikel wajah…',done+' dari '+total+' foto'));
  old.forEach(x=>URL.revokeObjectURL(x.src));
  $('status').textContent='SIAP · TEKAN MULAI TRANSFORMASI';
  showProgress(100,'Foto siap diproses','Tekan tombol Mulai Transformasi untuk melihat bunga menjadi wajah.');
 }catch(err){
  fresh.forEach(x=>URL.revokeObjectURL(x.src));uploadError.textContent=(err&&err.message?err.message:'Terjadi kesalahan.')+' Coba foto close-up lain dengan format JPG atau PNG.';uploadError.hidden=false;
  showProgress(0,'Pemrosesan gagal','Silakan pilih ulang foto.');
 }finally{input.disabled=false;input.value='';}
});
$('play').onclick=()=>startTransform(current);
$('next').onclick=()=>startTransform(current+1);
['density','size','speed','glow'].forEach(id=>$(id).addEventListener('input',()=>{
 $(id+'Out').textContent=id==='speed'?$('speed').value+'×':id==='glow'?$('glow').value+'%':$(''+id).value;
 if(id==='density'&&images.length){renderEnabled=false;phase='idle';if(raf)cancelAnimationFrame(raf);raf=0;rebuild().then(()=>{$('status').textContent='SIAP · TEKAN MULAI TRANSFORMASI';}).catch(err=>{uploadError.textContent=err.message;uploadError.hidden=false;});}
}));
$('record').onclick=()=>{
 if(!canvas.captureStream||!window.MediaRecorder){alert('Browser belum mendukung rekaman Canvas. Gunakan Chrome terbaru.');return;}
 if(recorder&&recorder.state==='recording'){recorder.stop();$('record').textContent='● Rekam WebM';return;}
 const stream=canvas.captureStream(30),chunks=[];
 try{recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9'});}catch{recorder=new MediaRecorder(stream);}
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 recorder.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='flower-to-portrait.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);};
 recorder.start();$('record').textContent='■ Hentikan rekaman';
};
})();
