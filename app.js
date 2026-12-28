(()=>{'use strict';
const $=id=>document.getElementById(id),canvas=$('stage'),ctx=canvas.getContext('2d',{alpha:false}),input=$('photos'),thumbs=$('thumbs'),empty=$('emptyState');
const W=540,H=960,T=2*Math.PI,colors=['#ffd3ed','#ffe2a8','#b9f3ff','#d9c5ff'];
let images=[],targets=[],flower=[],particles=[],current=0,raf=0,last=0,recording=null,webm=null,mp4Blob=null,vision=null,ffmpeg=null,active=false,phase='idle',started=0,renderBusy=false;
const rand=(a,b)=>a+Math.random()*(b-a);
const progress=(n,s,d)=>{$('uploadProgress').hidden=false;$('uploadBar').style.width=Math.max(0,Math.min(100,n))+'%';$('uploadPercent').textContent=Math.round(n)+'%';$('uploadStatus').textContent=s;$('uploadDetail').textContent=d||'';};
function resize(){let d=Math.min(devicePixelRatio||1,1.25);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);}
new ResizeObserver(resize).observe(canvas);resize();
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else if(active)request();});
function request(){if(active&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(draw);}}
async function loadVision(){
 if(vision)return vision;
 progress(15,'Memuat AI deteksi wajah…','Mengunduh model wajah dan segmentasi background.');
 const mp=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14');
 const fs=await mp.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
 const detector=await mp.FaceDetector.createFromOptions(fs,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'},runningMode:'IMAGE',minDetectionConfidence:.45});
 const segmenter=await mp.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite'},runningMode:'IMAGE',outputConfidenceMasks:true,outputCategoryMask:false});
 return vision={detector,segmenter};
}
function isolateFace(img,detector,segmenter){
 const face=detector.detect(img)?.detections?.[0];if(!face)throw Error('Wajah tidak terdeteksi. Gunakan foto close-up, jelas, dan menghadap kamera.');
 const b=face.boundingBox,iw=img.naturalWidth,ih=img.naturalHeight,cx=b.originX+b.width/2,cy=b.originY+b.height/2;
 let cw=Math.max(b.width*2.05,b.height*1.35),ch=Math.max(cw*1.5,b.height*1.65);cw=ch/1.5;
 cw=Math.min(cw,iw);ch=Math.min(ch,ih);
 const sx=Math.max(0,Math.min(iw-cw,cx-cw/2)),sy=Math.max(0,Math.min(ih-ch,cy-ch*.43));
 const res=segmenter.segment(img),mask=res.confidenceMasks?.[0];if(!mask)throw Error('AI penghapus background tidak menghasilkan mask.');
 const values=mask.getAsFloat32Array(),mw=mask.width,mh=mask.height,out=document.createElement('canvas');out.width=240;out.height=360;
 const c=out.getContext('2d',{willReadFrequently:true});c.drawImage(img,sx,sy,cw,ch,0,0,240,360);
 const im=c.getImageData(0,0,240,360),d=im.data;
 for(let y=0;y<360;y++)for(let x=0;x<240;x++){let mx=Math.min(mw-1,Math.floor((sx+x/240*cw)/iw*mw)),my=Math.min(mh-1,Math.floor((sy+y/360*ch)/ih*mh)),a=Math.max(0,Math.min(1,(values[my*mw+mx]-.22)/.38));d[(y*240+x)*4+3]=Math.round(d[(y*240+x)*4+3]*a);}
 c.putImageData(im,0,0);return out;
}
function sampleFace(cutout,count){
 const d=cutout.getContext('2d',{willReadFrequently:true}).getImageData(0,0,240,360).data,pts=[],step=Math.max(1,Math.floor(Math.sqrt(86400/count)));
 for(let y=0;y<360;y+=step)for(let x=0;x<240;x+=step){let k=(y*240+x)*4;if(d[k+3]>65)pts.push({x:x/240,y:y/360,c:'rgb('+d[k]+','+d[k+1]+','+d[k+2]+')'});}
 if(!pts.length)throw Error('Wajah tidak berhasil dipisahkan dari background.');
 for(let i=pts.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[pts[i],pts[j]]=[pts[j],pts[i]];}
 return Array.from({length:count},(_,i)=>pts[i%pts.length]);
}
function makeFlower(n){return Array.from({length:n},(_,i)=>{let pet=i%7,ring=Math.floor(i/7),u=Math.sqrt((ring+rand(0,1))/Math.ceil(n/7)),a=pet*T/7+rand(-.22,.22)+(u-.5)*.55,r=.035+u*.30;return{x:Math.cos(a)*r,y:Math.sin(a)*r*.76,z:.12*Math.cos(u*Math.PI)+.055*Math.sin(a*2)+rand(-.025,.025),c:colors[i%4]};});}
function project(q,t){let r=t*.00023,cy=Math.cos(r),sy=Math.sin(r),cz=Math.cos(r*.45),sz=Math.sin(r*.45),x=q.x*cy-q.z*sy,z=q.x*sy+q.z*cy,xx=x*cz-q.y*sz,yy=x*sz+q.y*cz,p=1/(1.25-z*.48);return{x:.5+xx*p*.93,y:.43+yy*p*.82};}
async function start(index=current){
 if(!targets.length||renderBusy)return;
 if(!canvas.captureStream||!window.MediaRecorder){$('uploadError').textContent='Browser ini belum mendukung render video otomatis. Gunakan Chrome terbaru.';$('uploadError').hidden=false;return;}
 renderBusy=true;mp4Blob=null;$('play').disabled=true;$('mp4').disabled=true;$('mp4').textContent='Menunggu hasil render…';
 try{
  const stream=canvas.captureStream(60),chunks=[];
  const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';
  recording=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:16000000});
  recording.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  recording.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop());webm=new Blob(chunks,{type:mime});
   $('status').textContent='ANIMASI SELESAI · MENYIAPKAN MP4';
   try{await convertToMp4();}
   catch(err){renderBusy=false;$('play').disabled=false;$('uploadError').textContent='MP4 gagal dibuat: '+(err.message||'memori tidak cukup')+'. Kurangi jumlah partikel atau durasi.';$('uploadError').hidden=false;$('status').textContent='KONVERSI GAGAL';}
  };
  recording.start(250);
  current=(index+targets.length)%targets.length;let n=targets[current].length;
  flower=makeFlower(n);particles=Array.from({length:n},(_,i)=>({x:rand(.08,.92),y:rand(.08,.92),vx:rand(-.002,.002),vy:rand(-.002,.002),c:colors[i%4]}));
  phase='flower';started=performance.now();active=true;$('status').textContent='DEBU MENYUSUN BUNGA 3D';
  progress(0,'Merender animasi…','Debu → bunga 3D → wajah. Jangan tutup halaman.');request();
 }catch(err){renderBusy=false;$('play').disabled=false;$('uploadError').textContent='Tidak dapat memulai render: '+(err.message||'kesalahan browser');$('uploadError').hidden=false;}
}
function draw(ts){
 if(!active||document.hidden){raf=0;return;}let dt=Math.min((ts-last)/16.67||1,2);last=ts;
 if(phase==='flower'&&ts-started>3300){phase='face';particles.forEach((p,i)=>{let q=targets[current][i];p.tx=.18+q.x*.64;p.ty=.245+q.y*.51;p.tc=q.c;});$('status').textContent='BUNGA BERTRANSFORMASI MENJADI WAJAH';}
 let w=canvas.width,h=canvas.height,s=Math.min(w/W,h/H),ox=(w-W*s)/2,oy=(h-H*s)/2;ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(s,s);
 let speed=+$('speed').value,size=+$('size').value,glow=+$('glow').value/100,moving=false;ctx.globalCompositeOperation='lighter';
 particles.forEach((p,i)=>{let q=phase==='flower'?project(flower[i],ts):{x:p.tx,y:p.ty};let dx=q.x-p.x,dy=q.y-p.y;p.vx=(p.vx||0)*.87+dx*.047*speed*dt;p.vy=(p.vy||0)*.87+dy*.047*speed*dt;p.x+=p.vx;p.y+=p.vy;if(Math.abs(dx)+Math.abs(dy)>.001||Math.abs(p.vx)+Math.abs(p.vy)>.00065)moving=true;if(phase==='face'&&Math.abs(dx)+Math.abs(dy)<.25)p.c=p.tc||p.c;ctx.globalAlpha=.68+glow*.32;ctx.fillStyle=p.c;ctx.shadowBlur=(phase==='flower'?12:7)*glow;ctx.shadowColor=p.c;ctx.beginPath();ctx.arc(p.x*W,p.y*H,size*(phase==='flower'?1+Math.max(0,flower[i].z)*2:1),0,T);ctx.fill();});
 ctx.restore();ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.globalCompositeOperation='source-over';
 if(phase==='face'&&!moving){active=false;raf=0;$('status').textContent='WAJAH SELESAI · MENYIAPKAN MP4';progress(72,'Animasi selesai','Sedang menyimpan video…');if(recording&&recording.state==='recording')recording.stop();return;}if(phase==='flower')progress(Math.min(32,((ts-started)/3300)*32),'Merender bunga 3D…','Tahap 1 dari 2');else progress(Math.min(70,32+Math.min(1,(ts-started-3300)/5000)*38),'Membentuk wajah…','Tahap 2 dari 2');raf=requestAnimationFrame(draw);
}
function renderThumbs(){thumbs.innerHTML='';images.forEach((im,i)=>{let el=document.createElement('img');el.className='thumb';el.src=im.src;el.alt='Foto '+(i+1);thumbs.append(el);});$('photoCount').textContent=images.length+' FOTO';empty.hidden=images.length>0;$('play').disabled=!targets.length||renderBusy;$('mp4').disabled=!mp4Blob;}
function decode(blob,name){return new Promise((resolve,reject)=>{let url=URL.createObjectURL(blob),im=new Image();im.onload=()=>resolve({src:url,img:im});im.onerror=()=>reject(Error('Foto gagal dibuka: '+name));im.src=url;});}
input.addEventListener('change',async e=>{
 let files=[...e.target.files].filter(f=>f.type.startsWith('image/')).slice(0,8);$('uploadError').hidden=true;if(!files.length)return;
 let big=files.find(f=>f.size>15*1024*1024);if(big){$('uploadError').textContent=big.name+' lebih dari 15 MB.';$('uploadError').hidden=false;return;}
 input.disabled=true;
 try{
  let fresh=[],total=files.reduce((a,f)=>a+f.size,0),loaded=0;progress(0,'Membaca foto…','');
  for(let i=0;i<files.length;i++){let f=files[i],blob=await new Promise((resolve,reject)=>{let r=new FileReader();r.onprogress=e=>{if(e.lengthComputable)progress((loaded+e.loaded)/total*10,'Membaca foto '+(i+1)+'/'+files.length,f.name);};r.onload=()=>resolve(new Blob([r.result],{type:f.type}));r.onerror=()=>reject(Error('Gagal membaca '+f.name));r.readAsArrayBuffer(f);});loaded+=f.size;fresh.push(await decode(blob,f.name));}
  images=fresh;targets=[];active=false;cancelAnimationFrame(raf);raf=0;phase='idle';renderThumbs();let models=await loadVision(),n=+$('density').value;
  for(let i=0;i<images.length;i++){progress(20+i/files.length*75,'Mendeteksi wajah & menghapus background…','Foto '+(i+1)+' dari '+files.length);let cutout=isolateFace(images[i].img,models.detector,models.segmenter);targets.push(sampleFace(cutout,n));progress(20+(i+1)/files.length*75,'Menyusun titik wajah…',(i+1)+' foto selesai');await new Promise(r=>requestAnimationFrame(r));}
  $('play').disabled=false;$('mp4').disabled=true;$('status').textContent='SIAP · DEBU → BUNGA 3D → WAJAH';progress(100,'Foto siap','Tekan Buat Video Otomatis.');
 }catch(err){targets=[];$('uploadError').textContent=(err.message||'Gagal memproses foto.')+' Gunakan foto wajah yang jelas.';$('uploadError').hidden=false;progress(0,'Pemrosesan gagal','Periksa koneksi internet dan foto.');}
 finally{input.disabled=false;input.value='';}
});
$('play').onclick=()=>start(current);
['density','size','speed','glow'].forEach(id=>$(id).addEventListener('input',()=>{$(id+'Out').textContent=id==='speed'?$(id).value+'×':id==='glow'?$(id).value+'%':$(id).value;if(id==='density'&&images.length){$('uploadError').textContent='Kepadatan berubah. Unggah ulang foto untuk menerapkan pengaturan.';$('uploadError').hidden=false;}}));
async function convertToMp4(){if(!webm)throw Error('Data video kosong.');let btn=$('mp4');btn.disabled=true;btn.textContent='Mengonversi MP4…';try{if(!ffmpeg){progress(2,'Memuat encoder MP4…','Unduhan FFmpeg WebAssembly pertama bisa besar.');let pkg=await import('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js'),util=await import('https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.1/dist/esm/index.js');ffmpeg=new pkg.FFmpeg();ffmpeg.on('progress',({progress:p})=>progress(10+Math.max(0,Math.min(1,p))*80,'Mengonversi MP4…',Math.round(p*100)+'%'));let base='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd';const workerURL=await util.toBlobURL('https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/worker.js','text/javascript');await ffmpeg.load({coreURL:await util.toBlobURL(base+'/ffmpeg-core.js','text/javascript'),wasmURL:await util.toBlobURL(base+'/ffmpeg-core.wasm','application/wasm'),workerURL});}await ffmpeg.writeFile('input.webm',new Uint8Array(await webm.arrayBuffer()));await ffmpeg.exec(['-i','input.webm','-vf','scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black,fps=60','-r','60','-c:v','libx264','-preset','ultrafast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','output.mp4']);let data=await ffmpeg.readFile('output.mp4');mp4Blob=new Blob([data.buffer],{type:'video/mp4'});btn.disabled=false;btn.textContent='⬇ Unduh MP4 9:16 · 60 FPS';renderBusy=false;$('play').disabled=false;$('status').textContent='VIDEO SIAP DIUNDUH';progress(100,'Render MP4 selesai','1080×1920 · 60 FPS · H.264. Tekan Unduh MP4.');}catch(err){throw err;}}
$('mp4').onclick=()=>{if(!mp4Blob)return;const url=URL.createObjectURL(mp4Blob),a=document.createElement('a');a.href=url;a.download='dust-flower-face-1080x1920-60fps.mp4';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
})();