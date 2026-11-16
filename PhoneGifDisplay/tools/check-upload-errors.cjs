const fs=require('node:fs'),path=require('node:path');
const host=process.env.CAT_DISPLAY_URL||'http://192.168.4.1';
const status=async()=> (await fetch(host+'/api/status')).json();
const post=async bytes=>{const form=new FormData();form.append('gif',new Blob([bytes],{type:'image/gif'}),'test.gif');const r=await fetch(host+'/api/upload',{method:'POST',body:form});return{status:r.status,body:await r.json()};};
(async()=>{
 const before=await status();if(!before.hasGif)throw Error('Upload a valid GIF before this test');
 const good=fs.readFileSync(path.join(__dirname,'..','tests','converted','IMG_5896-oled.gif'));
 const truncated=Buffer.concat([good.subarray(0,Math.floor(good.length/2)),Buffer.from([0x3b])]);
 const cases=[['invalid signature',Buffer.from('not a GIF file at all')],['unconverted input',fs.readFileSync(path.join(__dirname,'..','tests','originals','IMG_5896.gif'))],['truncated frame data',truncated],['over 512 KB',Buffer.alloc(512*1024+1)]];
 const results=[];
 for(const [name,bytes]of cases){const result=await post(bytes);const after=await status();if(result.status!==400||after.gifBytes!==before.gifBytes||!after.hasGif||after.mode!=='gif')throw Error(`Failed protection: ${name}: ${JSON.stringify(result)}`);results.push({name,...result,previousGIFPreserved:true});}
 const after=await status();if(after.framesShown<=before.framesShown)throw Error('Playback did not resume after invalid upload');
 fs.writeFileSync(path.join(__dirname,'..','tests','upload-errors-result.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1;});
