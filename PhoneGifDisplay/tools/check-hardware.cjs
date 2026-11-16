// Run after uploading the corresponding converted GIF through the webpage.
// Compares a paused OLED framebuffer against every decoded GIF frame.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {parseGIF,decompressFrames}=require('../web/node_modules/gifuct-js');
const host=process.env.CAT_DISPLAY_URL||'http://192.168.4.1';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function control(action){const r=await fetch(host+'/api/control',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'action='+action});if(!r.ok)throw Error(await r.text());}
async function status(){return (await fetch(host+'/api/status')).json();}
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,b){const t=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(b.length);crc.writeUInt32BE(crc32(Buffer.concat([t,b])));return Buffer.concat([len,t,b,crc]);}
function savePNG(bits,file){const scale=4,w=128*scale,h=64*scale,rows=Buffer.alloc((w+1)*h);for(let y=0;y<h;y++){for(let x=0;x<w;x++){let i=Math.floor(y/scale)*128+Math.floor(x/scale);rows[y*(w+1)+1+x]=bits[i]?0:255;}}const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w);ihdr.writeUInt32BE(h,4);ihdr[8]=8;fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));}
(async()=>{
 const file=path.resolve(process.argv[2]),name=path.basename(file,'.gif');
 await control('pause');const before=await status();await sleep(250);const after=await status();
 if(!after.paused||after.framesShown!==before.framesShown)throw Error('Pause did not hold the frame');
 const pbm=Buffer.from(await(await fetch(host+'/screen.pbm')).arrayBuffer());
 if(pbm.length!==1034||pbm.subarray(0,10).toString()!=='P4\n128 64\n')throw Error('Invalid OLED framebuffer response');
 const bits=Array.from({length:8192},(_,i)=>(pbm[10+(i>>3)]>>(7-(i&7)))&1);
 const bytes=fs.readFileSync(file),parsed=parseGIF(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 const frames=decompressFrames(parsed,true);let best=8193,matchingFrame=-1;
 for(let n=0;n<frames.length;n++){let mismatch=0;const frame=frames[n];for(let i=0;i<8192;i++){const black=frame.patch[i*4]<128?1:0;if(black!==bits[i])mismatch++;}if(mismatch<best){best=mismatch;matchingFrame=n;}}
 if(best!==0)throw Error(`OLED does not match GIF: ${best} pixels differ`);
 const screenshot=path.join(__dirname,'..','tests','screens',name+'.png');savePNG(bits,screenshot);
 await control('play');await sleep(350);const resumed=await status();if(resumed.framesShown<=after.framesShown)throw Error('Play did not resume');
 const result={file:name,frames:frames.length,gifBytes:bytes.length,matchingFrame,pixelMismatches:best,pauseAndResume:'passed',status:resumed};
 fs.writeFileSync(path.join(__dirname,'..','tests',name+'-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
