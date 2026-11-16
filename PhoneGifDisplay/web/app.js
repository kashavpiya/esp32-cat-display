import { parseGIF, decompressFrame } from 'gifuct-js';
import { GIFEncoder } from 'gifenc';

const $ = id => document.getElementById(id);
let source = null, converted = null, previewUrl = null, generation = 0, busy = false;
const palette = [[0, 0, 0], [255, 255, 255]];
const bayer = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
function message(text, error = false) { $('message').textContent = text; $('message').style.color = error ? '#ffb4a8' : '#c1e9c4'; }
function controls(disabled) {
  busy = disabled;
  for (const id of ['file','threshold','invert','dither','fit']) $(id).disabled = disabled;
  $('upload').disabled = disabled || !converted;
}
function invalidate() {
  generation++; converted = null; $('upload').disabled = true; $('download').hidden = true;
}

export async function convertGIF(buffer, options, onProgress = () => {}, cancelled = () => false) {
  const signature = String.fromCharCode(...new Uint8Array(buffer, 0, Math.min(6, buffer.byteLength)));
  if (!['GIF87a','GIF89a'].includes(signature)) throw new Error('Choose a GIF file, rather than a video or still photo.');
  if (buffer.byteLength > 10 * 1024 * 1024) throw new Error('Choose a GIF smaller than 10 MB.');
  const parsed = parseGIF(buffer), w = parsed.lsd.width, h = parsed.lsd.height;
  if (!w || !h || w > 1024 || h > 1024) throw new Error('Choose a GIF no larger than 1024 × 1024 pixels.');
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const patch = document.createElement('canvas'), pc = patch.getContext('2d');
  const out = document.createElement('canvas'); out.width = 128; out.height = 64;
  const oc = out.getContext('2d', {willReadFrequently:true});
  oc.imageSmoothingEnabled = false;
  const enc = GIFEncoder(); let previous = null, restore = null, frames = 0, duration = 0, truncated = false;
  const imageFrames = parsed.frames.filter(frame => frame.image);
  // Leave transparent GIF backgrounds transparent, so the OLED background is black.
  for (let n = 0; n < imageFrames.length; n++) {
    if (cancelled()) return null;
    if (frames >= 300 || duration >= 30000) { truncated = true; break; }
    const raw = imageFrames[n], dims = raw.image.descriptor;
    if (dims.width * dims.height > 1024 * 1024 || dims.left + dims.width > w || dims.top + dims.height > h) throw new Error('This GIF has invalid frame dimensions.');
    const f = decompressFrame(raw, parsed.gct, true);
    if (!f || f.pixels.length !== f.dims.width * f.dims.height) throw new Error('This GIF contains a damaged frame.');
    if (previous?.disposalType === 2) ctx.clearRect(previous.dims.left, previous.dims.top, previous.dims.width, previous.dims.height);
    else if (previous?.disposalType === 3 && restore) ctx.putImageData(restore, 0, 0);
    restore = f.disposalType === 3 ? ctx.getImageData(0,0,w,h) : null;
    patch.width = f.dims.width; patch.height = f.dims.height;
    pc.putImageData(new ImageData(f.patch, f.dims.width, f.dims.height),0,0);
    ctx.drawImage(patch,f.dims.left,f.dims.top);
    oc.fillStyle = '#000'; oc.fillRect(0,0,128,64);
    const scale = options.fit === 'cover' ? Math.max(128/w,64/h) : Math.min(128/w,64/h);
    oc.drawImage(canvas, Math.round((128-w*scale)/2), Math.round((64-h*scale)/2), Math.round(w*scale), Math.round(h*scale));
    const rgba = oc.getImageData(0,0,128,64).data, indexed = new Uint8Array(128*64);
    for (let i=0; i<indexed.length; i++) {
      const p=i*4, lum=rgba[p]*0.299+rgba[p+1]*0.587+rgba[p+2]*0.114;
      const cutoff=options.threshold+(options.dither ? (bayer[((i>>7)&3)*4+(i&3)]-7.5)*8 : 0);
      indexed[i] = (lum >= cutoff ? 1 : 0) ^ (options.invert ? 1 : 0);
    }
    const delay = Math.min(Math.max(f.delay || 100, 40), 10000, 30000-duration);
    enc.writeFrame(indexed,128,64,{palette,delay,repeat:0,dispose:1});
    duration += delay; frames++; previous=f;
    if (n % 4 === 0) { onProgress(n/imageFrames.length); await tick(); }
  }
  if (!frames) throw new Error('No animation frames found in that GIF.');
  enc.finish(); const bytes = enc.bytes();
  if (bytes.length > 512*1024) throw new Error('The converted GIF is over 512 KB. Try a shorter or simpler animation.');
  return {bytes,frames,duration,truncated,w,h};
}

async function render() {
  if (!source || busy) return;
  invalidate(); const version=generation;
  message('Converting on your phone…'); controls(true);
  try {
    const result = await convertGIF(source, {threshold:+$('threshold').value,invert:$('invert').checked,dither:$('dither').checked,fit:$('fit').value},
      p => message(`Converting… ${Math.round(p*100)}%`), () => version!==generation);
    if (!result || version !== generation) return;
    converted=result;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl=URL.createObjectURL(new Blob([result.bytes],{type:'image/gif'}));
    $('preview').src=previewUrl; $('preview').hidden=false; $('placeholder').hidden=true;
    $('download').href=previewUrl; $('download').hidden=false;
    const originalName=$('file').files[0]?.name||'animation.gif';
    $('download').download=originalName.replace(/\.gif$/i,'')+'-oled.gif';
    $('fileInfo').textContent=`128 × 64 · ${result.frames} frames · ${(result.duration/1000).toFixed(1)} seconds · ${(result.bytes.length/1024).toFixed(1)} KB${result.truncated?' · trimmed to first 30 seconds / 300 frames':''}`;
    message('Preview ready. Adjust the image or tap Upload & play.');
  } catch(e) { message(e.message || 'Could not read that GIF.',true); }
  finally { controls(false); }
}

$('file').addEventListener('change',async () => {
  invalidate(); source=null;
  const file=$('file').files[0]; if(!file) return;
  if(file.size>10*1024*1024) { message('Choose a GIF smaller than 10 MB.',true); return; }
  try { source=await file.arrayBuffer(); await render(); } catch(e) { message('Could not open that file.',true); }
});
for (const id of ['threshold','invert','dither','fit']) $(id).addEventListener('change',render);
$('threshold').addEventListener('input',() => {$('thresholdValue').value=$('threshold').value;});

$('upload').addEventListener('click',() => {
  if(!converted || busy) return;
  controls(true); message('Uploading. Keep this page open…');
  $('progress').hidden=false; $('progress').value=0;
  const request=new XMLHttpRequest(); request.open('POST','/api/upload'); request.timeout=90000;
  request.upload.onprogress=e=>{if(e.lengthComputable)$('progress').value=e.loaded/e.total*100;};
  const done=()=>{controls(false);$('progress').hidden=true;refresh();};
  request.onload=()=>{
    let reply={};try{reply=JSON.parse(request.responseText);}catch{}
    message(request.status===200?'Saved! Your GIF is playing on the OLED.':reply.error||'Upload failed. Your previous GIF was kept.',request.status!==200); done();
  };
  request.onerror=request.ontimeout=()=>{message('Connection lost. Rejoin CatDisplay, then check the display status before retrying.',true);done();};
  const form=new FormData();form.append('gif',new Blob([converted.bytes],{type:'image/gif'}),'oled-animation.gif');request.send(form);
});

async function refresh(){
  try{
    const r=await fetch('/api/status',{cache:'no-store'});if(!r.ok)throw new Error();const s=await r.json();
    $('connection').textContent='Connected';
    $('deviceStatus').textContent=`${s.mode==='gif'?(s.paused?'GIF paused':'GIF playing'):s.mode==='info'?'Wi-Fi info on screen':'Pixel cat playing'} · ${s.hasGif?`Saved GIF: ${(s.gifBytes/1024).toFixed(1)} KB`:'No uploaded GIF yet'}${!s.storageReady?' · Storage unavailable':''}${!s.oledReady?' · OLED unavailable':''}`;
    $('play').disabled=!s.hasGif; $('pause').disabled=s.mode!=='gif';
  }catch{ $('connection').textContent='Offline'; $('deviceStatus').textContent='Join CatDisplay Wi-Fi and open http://192.168.4.1'; }
}
for(const action of ['play','pause','cat','info']) $(action).onclick=async()=>{
  try{const r=await fetch('/api/control',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:`action=${action}`});const s=await r.json();if(!r.ok)throw new Error(s.error);await refresh();}
  catch(e){message(e.message||'Could not reach the display.',true);}
};
refresh();setInterval(refresh,5000);
