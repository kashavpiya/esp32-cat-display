const fs = require('node:fs');
const path = require('node:path');
const { GIFEncoder } = require('../web/node_modules/gifenc');
const sprite = fs.readFileSync(path.join(__dirname,'..','cat_renderer.h'),'utf8').match(/const char \*cat\[\] = \{([\s\S]*?)\};/)[1].match(/"([ #]+)"/g).map(row=>row.slice(1,-1));
const gif=GIFEncoder();
for(let frame=0;frame<32;frame++){
  const pix=new Uint8Array(256*128);
  const rect=(x,y,w,h,c=1)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&i<256&&j>=0&&j<128)pix[j*256+i]=c;};
  let x=88,y=20+(frame%12<6?0:4);
  sprite.forEach((row,j)=>[...row].forEach((p,i)=>{if(p==='#')rect(x+i*4,y+j*4,4,4);}));
  rect(148,y+64,20,12);rect(160,y+48,12,24);rect(164+(Math.floor(frame/3)%3)*4,y+36,8,20);
  const blink=frame%16>=14;
  for(const eye of [x+20,x+48]){rect(eye,y+24,8,blink?4:12,0);if(!blink)rect(eye,y+24,4,4);}
  rect(x+34,y+38,4,4,0);rect(x+30,y+44,4,4,0);rect(x+38,y+44,4,4,0);
  rect(x-8,y+36,20,2);rect(x-4,y+44,16,2);rect(x+60,y+36,20,2);rect(x+60,y+44,16,2);
  if(frame<16){let hx=202,hy=24-Math.floor(frame/4)*4;rect(hx,hy,8,8,2);rect(hx+12,hy,8,8,2);rect(hx,hy+8,20,4,2);rect(hx+4,hy+12,12,4,2);rect(hx+8,hy+16,4,4,2);}
  gif.writeFrame(pix,256,128,{palette:[[0,0,0],[210,255,220],[255,130,160]],delay:120,dispose:1,repeat:0});
}
gif.finish();const folder=path.join(__dirname,'..','assets');fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(path.join(folder,'demo-cat.gif'),gif.bytes());
console.log('Created assets/demo-cat.gif');
