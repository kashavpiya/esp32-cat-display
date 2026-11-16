// Adds a caption sidebar while keeping every original animation frame and delay.
const fs=require('node:fs'),path=require('node:path');
const {parseGIF,decompressFrames}=require('../web/node_modules/gifuct-js');
const {GIFEncoder,quantize,applyPalette}=require('../web/node_modules/gifenc');
const glyphs={C:['01111','11000','11000','11000','11000','11000','01111'],H:['11011','11011','11011','11111','11011','11011','11011'],E:['11111','11000','11000','11110','11000','11000','11111'],K:['11001','11010','11100','11100','11100','11010','11001'],U:['11011','11011','11011','11011','11011','11011','01110'],R:['11110','11011','11011','11110','11100','11010','11011'],L:['11000','11000','11000','11000','11000','11000','11111'],I:['11111','00100','00100','00100','00100','00100','11111'],G:['01111','11000','11000','11011','11011','11011','01111'],T:['11111','00100','00100','00100','00100','00100','00100'],S:['01111','11000','11000','01110','00011','00011','11110'],P:['11110','11011','11011','11110','11000','11000','11000'],Z:['11111','00011','00110','01100','11000','11000','11111']};
const lines=['CHECK','UR','LIGHTS','PLZ'];
const outputName=process.argv[3]||'check-ur-lights-plz';
const threshold=Number(process.argv[4]||80);
function text(pix,w,h,panel,sx,sy,pitch,top,rgba){lines.forEach((line,row)=>{const left=Math.floor((panel-(line.length*6-1)*sx)/2);[...line].forEach((ch,j)=>glyphs[ch].forEach((bits,y)=>[...bits].forEach((v,x)=>{if(v!=='1')return;for(let yy=0;yy<sy;yy++)for(let xx=0;xx<sx;xx++){const px=left+j*6*sx+x*sx+xx,py=top+row*pitch+y*sy+yy;if(px<0||px>=w||py<0||py>=h)return;const i=py*w+px;if(rgba){pix[i*4]=pix[i*4+1]=pix[i*4+2]=pix[i*4+3]=255;}else pix[i]=1;}})));});}
const input=fs.readFileSync(process.argv[2]);const parsed=parseGIF(input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength));
const frames=decompressFrames(parsed,true),w=parsed.lsd.width,h=parsed.lsd.height;
let canvas=new Uint8Array(w*h*4),previous=null,restore=null;
const color=GIFEncoder(),oled=GIFEncoder(),panel=100,cw=w+panel;
const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
for(const frame of frames){
 if(previous?.disposalType===2){const d=previous.dims;for(let y=0;y<d.height;y++)canvas.fill(0,((d.top+y)*w+d.left)*4,((d.top+y)*w+d.left+d.width)*4);}
 else if(previous?.disposalType===3&&restore)canvas.set(restore);
 restore=frame.disposalType===3?canvas.slice():null;
 const d=frame.dims;for(let y=0;y<d.height;y++)for(let x=0;x<d.width;x++){const src=(y*d.width+x)*4,dst=((d.top+y)*w+d.left+x)*4;if(frame.patch[src+3])canvas.set(frame.patch.subarray(src,src+4),dst);}
 const rgba=new Uint8Array(cw*h*4);for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const src=(y*w+x)*4,dst=(y*cw+panel+x)*4;if(canvas[src+3])rgba.set(canvas.subarray(src,src+4),dst);}
 text(rgba,cw,h,panel,2,3,28,Math.floor((h-105)/2),true);
 const pal=quantize(rgba,256);color.writeFrame(applyPalette(rgba,pal),cw,h,{palette:pal,delay:frame.delay||100,dispose:1,repeat:0});
 const mono=new Uint8Array(8192);text(mono,128,64,46,1,2,15,3,false);
 const scale=Math.min(80/w,64/h),dw=Math.round(w*scale),dh=Math.round(h*scale),ox=48+Math.floor((80-dw)/2),oy=Math.floor((64-dh)/2);
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){const sx=Math.min(w-1,Math.floor(x/dw*w)),sy=Math.min(h-1,Math.floor(y/dh*h)),i=(sy*w+sx)*4;const lum=canvas[i+3]?(canvas[i]*.299+canvas[i+1]*.587+canvas[i+2]*.114):0;const cutoff=threshold+(bayer[((y&3)*4)+(x&3)]-7.5)*8;mono[(y+oy)*128+x+ox]=lum>=cutoff?1:0;}
 oled.writeFrame(mono,128,64,{palette:[[0,0,0],[255,255,255]],delay:frame.delay||100,dispose:1,repeat:0});previous=frame;
}
color.finish();oled.finish();
const folder=path.join(__dirname,'..','assets');fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(path.join(folder,outputName+'.gif'),color.bytes());
fs.writeFileSync(path.join(folder,outputName+'-oled.gif'),oled.bytes());
console.log(JSON.stringify({frames:frames.length,color:[cw,h,color.bytes().length],oled:[128,64,oled.bytes().length]}));
