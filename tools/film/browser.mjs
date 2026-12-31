// Chromium without a window on the NVIDIA card, and on no other (an Intel chip hung with a headless browser on 25 December 2026). import { open } from "./browser.mjs"
import { spawn } from 'node:child_process'; import fs from 'node:fs';import os from "node:os";
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function open(name,url,w=960,h=600){
 const S=fs.mkdtempSync(os.tmpdir()+"/film-"), prof=`${S}/profile-${name}-${process.pid}`; fs.mkdirSync(S+'/shots',{recursive:true});
 const bin=fs.globSync(process.env.HOME+'/.cache/ms-playwright/chromium-1234/chrome-linux*/chrome')[0];
 const env={...process.env};// only the NVIDIA driver can be found, never the Intel chip (it hung with a headless browser on 25 December 2026)
 Object.assign(env,{VK_DRIVER_FILES:'/usr/share/vulkan/icd.d/nvidia_icd.json',VK_ICD_FILENAMES:'/usr/share/vulkan/icd.d/nvidia_icd.json',__EGL_VENDOR_LIBRARY_FILENAMES:'/usr/share/glvnd/egl_vendor.d/10_nvidia.json',__NV_PRIME_RENDER_OFFLOAD:'1',__GLX_VENDOR_LIBRARY_NAME:'nvidia'});
 const b=spawn(bin,['--headless=new','--user-data-dir='+prof,'--remote-debugging-port=0','--no-first-run','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface','--ignore-gpu-blocklist','about:blank'],{stdio:'ignore',env});
 const stop=()=>{b.kill('SIGKILL');for(let i=0;i<5;i++)try{fs.rmSync(prof,{recursive:true,force:true});break}catch{Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,120)}}; process.on('exit',stop); for(const s of ['SIGTERM','SIGINT'])process.on(s,()=>process.exit(1));
 let page;for(let i=0;i<80&&!page;i++){await sleep(250);try{const p=fs.readFileSync(prof+'/DevToolsActivePort','utf8').split('\n')[0];page=(await(await fetch(`http://127.0.0.1:${p}/json`)).json()).find(t=>t.type==='page');}catch{}}
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const q=new Map(),errs=[];
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description);if(d.method==='Runtime.consoleAPICalled'&&/error|warning/.test(d.params.type))errs.push(d.params.type+': '+d.params.args.map(a=>a.value??a.description).join(' ').slice(0,300));q.get(d.id)?.(d.result);};
 const c=(method,params={})=>new Promise(r=>{q.set(++id,r);ws.send(JSON.stringify({id,method,params}));});
 const ev=async(e)=>{const r=await c('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r?.exceptionDetails)errs.push('eval '+r.exceptionDetails.exception?.description);return r?.result?.value;};
 await c('Runtime.enable');await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 // check the renderer BEFORE the game is loaded
 const gl=await ev("(()=>{const g=document.createElement('canvas').getContext('webgl2'),x=g?.getExtension('WEBGL_debug_renderer_info');return g?g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER):'none'})()");
 if(!/nvidia/i.test(gl??'')){stop();throw new Error('not the NVIDIA card: '+gl);}
 await c('Page.navigate',{url});globalThis.__early={ev,errs,c};
 const shot=async n=>{const s=await c('Page.captureScreenshot',{format:'jpeg',quality:85});fs.writeFileSync(`${S}/shots/${n}.jpg`,Buffer.from(s.data,'base64'));};
 return {c,ev,shot,errs,stop,gl};
}
