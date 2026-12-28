(() => {
const canvas=document.querySelector('#stage'),ctx=canvas.getContext('2d',{alpha:false});
const input=document.querySelector('#photos'),thumbs=document.querySelector('#thumbs'),empty=document.querySelector('#emptyState');
const $=id=>document.getElementById(id);
let images=[],targets=[],particles=[],current=0,playing=false,raf=0,last=0,recorder=null,engineReady=false,renderEnabled=false;
const W=540,H=840,TAU=Math.PI*2;
const rand=(a,b)=>a+Math.random()*(b-a);
function resize(){const d=Math.min(devicePixelRatio||1,1.25);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);ctx.fillStyle='#080914';ctx.fillRect(0,0,canvas.width,canvas.height);requestRender()}
new ResizeObserver(resize).observe(canvas);resize();
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else if(engineReady&&renderEnabled)requestRender();});
function makeTarget(img,count){
 if(!(img instanceof HTMLImageElement)||!img.complete||!img.naturalWidth)throw new Error('Sumber foto tidak valid untuk diproses.');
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
function burst(){particles.forEach(p=>{const a=rand(0,TAU),v=rand(.008,.035);p.vx=Math.cos(a)*v;p.vy=Math.sin(a)*v;p.x=rand(.25,.75);p.y=rand(.2,.8)});$('status').textContent='PARTICLE BURST';requestRender();}
async function rebuild(onProgress=()=>{}){const count=+$('density').value;engineReady=true;targets=[];for(let i=0;i<images.length;i++){await new Promise(resolve=>requestAnimationFrame(resolve));const item=images[i];const img=item&&item.img?item.img:item;if(!(img instanceof HTMLImageElement)||!img.complete||!img.naturalWidth){throw new Error('Foto '+(i+1)+' belum berhasil didekode oleh browser. Pilih ulang foto dalam format JPG atau PNG.')}if(typeof img.decode==='function'){try{await img.decode()}catch{throw new Error('Browser gagal mendekode foto '+(i+1)+'. Coba simpan ulang sebagai JPG atau PNG.')}}targets.push(makeTarget(img,count));onProgress(i+1,images.length)}particles=Array.from({length:count},()=>({x:rand(0,1),y:rand(0,1),tx:.5,ty:.5,c:'#fff',vx:0,vy:0,phase:rand(0,TAU)}));if(targets.length)applyTarget(0,true)}
function requestRender(){if(!engineReady||!renderEnabled||document.hidden)return;if(!raf){last=0;raf=requestAnimationFrame(draw)}}
function draw(ts){
 if(!engineReady||!renderEnabled||document.hidden){raf=0;return}
 let moving=false;
 const w=canvas.width,h=canvas.height,scale=Math.min(w/W,h/H),ox=(w-W*scale)/2,oy=(h-H*scale)/2;
 ctx.fillStyle='rgba(5,6,16,.22)';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
 const speed=+$('speed').value,sz=+$('size').value,glow=+$('glow').value/100,dt=Math.min((ts-last)/16.67||1,2);last=ts;
 ctx.globalCompositeOperation='lighter';
 for(const p of particles){
  const dx=p.tx-p.x,dy=p.ty-p.y;p.vx=(p.vx||0)*.90+dx*.045*speed*dt;p.vy=(p.vy||0)*.90+dy*.045*speed*dt;
  p.x+=p.vx;p.y+=p.vy;if(Math.abs(dx)+Math.abs(dy)>.0015||Math.abs(p.vx)+Math.abs(p.vy)>.0008)moving=true;
  const drift=playing?Math.sin(ts*.001+p.phase)*.0015:0,x=p.x*W+drift*W,y=p.y*H+Math.cos(ts*.001+p.phase)*drift*H;
  ctx.globalAlpha=.52+glow*.45;ctx.fillStyle=p.c;ctx.shadowBlur=0;ctx.beginPath();ctx.arc(x,y,sz,0,TAU);ctx.fill();
 }
 ctx.restore();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';if(playing||moving){raf=requestAnimationFrame(draw)}else{raf=0}
}
function start(){if(!images.length)return;engineReady=true;renderEnabled=true;playing=!playing;$('play').textContent=playing?'Ⅱ Jeda animasi':'▶ Mulai animasi';if(playing)requestRender();}
function renderThumbs(){thumbs.innerHTML='';images.forEach((im,i)=>{const el=document.createElement('img');el.className='thumb';el.src=im.src;el.alt='Foto '+(i+1);thumbs.append(el)});$('photoCount').textContent=images.length+' FOTO';empty.hidden=images.length>0;['play','next','record'].forEach(id=>$(id).disabled=!images.length);['flower','burst'].forEach(id=>$(id).disabled=false)}
const progressBox=$('uploadProgress'),progressBar=$('uploadBar'),progressPercent=$('uploadPercent'),progressStatus=$('uploadStatus'),progressDetail=$('uploadDetail'),uploadError=$('uploadError');
function showProgress(percent,status,detail){progressBox.hidden=false;progressBar.style.width=Math.max(0,Math.min(100,percent))+'%';progressPercent.textContent=Math.round(percent)+'%';progressStatus.textContent=status;progressDetail.textContent=detail||'';}
function readFileWithProgress(file,onProgress){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onprogress=e=>{if(e.lengthComputable)onProgress(e.loaded,e.total)};reader.onload=()=>resolve(new Blob([reader.result],{type:file.type}));reader.onerror=()=>reject(new Error('Gagal membaca '+file.name));reader.onabort=()=>reject(new Error('Pembacaan foto dibatalkan.'));reader.readAsArrayBuffer(file);});}
function decodeImage(blob,fileName){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),im=new Image();im.onload=()=>resolve({src:url,img:im});im.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Format foto tidak dapat dibuka: '+fileName));};im.src=url;});}
input.addEventListener('change',async e=>{
 const chosen=[...e.target.files];uploadError.hidden=true;
 if(!chosen.length)return;
 const files=chosen.filter(f=>f.type.startsWith('image/')).slice(0,8);
 if(!files.length){uploadError.textContent='File tidak dikenali sebagai gambar. Pilih JPG, PNG, atau WebP.';uploadError.hidden=false;input.value='';return;}
 const tooLarge=files.find(f=>f.size>20*1024*1024);
 if(tooLarge){uploadError.textContent='Ukuran '+tooLarge.name+' lebih dari 20 MB. Kompres foto lalu coba lagi.';uploadError.hidden=false;input.value='';return;}
 if(chosen.length>8){uploadError.textContent='Maksimal 8 foto. Hanya 8 foto pertama yang akan diproses.';uploadError.hidden=false;}
 const total=files.reduce((n,f)=>n+f.size,0);let loaded=0;const fresh=[];
 input.disabled=true;
 try{
  showProgress(0,'Membaca foto…','0 dari '+files.length+' foto');
  for(let i=0;i<files.length;i++){
   const file=files[i];
   const blob=await readFileWithProgress(file,(part)=>{const pct=total?((loaded+part)/total)*65:0;showProgress(pct,'Membaca foto '+(i+1)+'/'+files.length+'…',file.name+' · '+Math.round((part/file.size)*100)+'%');});
   loaded+=file.size;
   showProgress(65+((i+1)/files.length)*15,'Memproses foto…',(i+1)+' dari '+files.length+' foto dibaca');
   const item=await decodeImage(blob,file.name);fresh.push(item);
  }
  showProgress(80,'Foto terbaca','Membuat target partikel…');
  const oldImages=images;images=fresh;renderEnabled=false;playing=false;if(raf)cancelAnimationFrame(raf);raf=0;$('play').textContent='▶ Mulai animasi';renderThumbs();
  await rebuild((done,count)=>showProgress(80+(done/count)*19,'Menyiapkan partikel…',done+' dari '+count+' foto disiapkan'));
  oldImages.forEach(x=>{if(x.src)URL.revokeObjectURL(x.src)});
  showProgress(100,'Foto berhasil dimuat','Siap. Tekan tombol untuk menjalankan animasi.');
 }catch(err){
  fresh.forEach(x=>{if(x.src)URL.revokeObjectURL(x.src)});
  uploadError.textContent=(err&&err.message?err.message:'Terjadi kesalahan saat memuat foto.')+' Coba foto lain atau kurangi ukuran file.';
  uploadError.hidden=false;showProgress(0,'Pengunggahan gagal','Silakan coba kembali.');
 }finally{input.disabled=false;input.value='';}
});
$('play').onclick=start;$('next').onclick=()=>{renderEnabled=true;applyTarget(current+1);requestRender()};
$('flower').onclick=()=>{if(!particles.length)return;renderEnabled=true;const list=particles.map((p,i)=>flowerPoint(i,particles.length));setPoints(list,'FORMASI BUNGA');requestRender();};
$('burst').onclick=()=>{if(!particles.length)return;renderEnabled=true;burst();};
['density','size','speed','glow'].forEach(id=>$(id).addEventListener('input',()=>{$(id+'Out').textContent=id==='speed'?$('speed').value+'×':id==='glow'?$('glow').value+'%':$(''+id).value+(id==='size'?'':'');if(id==='density'&&images.length){renderEnabled=false;playing=false;if(raf)cancelAnimationFrame(raf);raf=0;rebuild()}}));
$('record').onclick=()=>{if(!canvas.captureStream||!window.MediaRecorder){alert('Browser ini belum mendukung rekaman Canvas. Coba Chrome terbaru.');return}
 if(recorder&&recorder.state==='recording'){recorder.stop();$('record').textContent='● Rekam WebM';return}
 const stream=canvas.captureStream(30),chunks=[];try{recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9'})}catch{recorder=new MediaRecorder(stream)}
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='particle-portrait.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
 recorder.start();$('record').textContent='■ Hentikan rekaman';};
// Canvas dibiarkan kosong sampai pengguna menekan tombol aksi.
})();