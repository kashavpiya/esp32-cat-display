const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const host=process.env.CAT_DISPLAY_URL||'http://192.168.4.1';
function check(script,...args){const p=spawnSync(process.execPath,[path.join(__dirname,script),...args],{stdio:'inherit'});if(p.status!==0)throw Error(script+' failed');}
async function upload(file){const form=new FormData();form.append('gif',new Blob([fs.readFileSync(file)],{type:'image/gif'}),path.basename(file));const r=await fetch(host+'/api/upload',{method:'POST',body:form});if(!r.ok)throw Error(await r.text());}
(async()=>{
 for(const name of ['IMG_5895','IMG_5894','IMG_5896']){const file=path.join(__dirname,'..','tests','converted',name+'-oled.gif');await upload(file);check('check-hardware.cjs',file);}
 check('check-upload-errors.cjs');
 const caption=path.join(__dirname,'..','assets','check-ur-lights-plz-oled.gif');await upload(caption);check('check-hardware.cjs',caption);
 // Info overlay must return to exactly the held frame when playback is paused.
 const control=async action=>fetch(host+'/api/control',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'action='+action});
 await control('pause');const before=Buffer.from(await(await fetch(host+'/screen.pbm')).arrayBuffer());await control('info');
 await new Promise(r=>setTimeout(r,10500));const after=Buffer.from(await(await fetch(host+'/screen.pbm')).arrayBuffer());
 if(!before.equals(after))throw Error('Wi-Fi info did not restore the paused frame');await control('play');
 const result={allThreeGIFs:'passed',captionedGIF:'passed',invalidUploads:'passed',pausedInfoRestoration:'passed'};
 fs.writeFileSync(path.join(__dirname,'..','tests','suite-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
