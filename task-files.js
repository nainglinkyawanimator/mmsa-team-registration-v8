import {sceneGuard} from "./scene-guard.js?v=1";
import {announce,waiting} from "./feedback.js?v=upload-3";
function fileSize(bytes){
 if(bytes<1000)return Math.round(bytes)+" B";
 if(bytes<1e6)return (bytes/1000).toFixed(1)+" KB";
 return (bytes/1e6).toFixed(1)+" MB";
}
function amounts(sent,total){
 return (sent>0&&sent<total?"≈ ":"")+fileSize(sent)+" / "+fileSize(total);
}
function duration(ms){
 const seconds=Math.max(0,Math.floor(ms/1000));
 return (seconds>=60?Math.floor(seconds/60)+" min ":"")+seconds%60+" sec";
}
function uploadClock(size,display){
 const start=performance.now();
 let phaseStart=start,lastChange=start,label="Preparing",bytes=0,measured=false,base=0,span=1;
 function draw(){
  const now=performance.now(),elapsed=now-phaseStart;
  const rate=measured&&bytes>0&&elapsed>=1500&&now-lastChange<10000?bytes/elapsed/span:0;
  const fraction=Math.min(.99,base+span*bytes/(size||1));
  const left=rate?Math.ceil((1-fraction)*size/rate/1000)*1000:0;
  display(label,fraction,rate,left);
 }
 const timer=setInterval(draw,1000);
 draw();
 return {
  stage(next,track=false,offset=0,weight=1){
   label=next;measured=track;base=offset;span=weight;
   phaseStart=lastChange=performance.now();bytes=0;draw();
  },
  update(value){if(measured&&value>bytes){bytes=Math.min(size,value);lastChange=performance.now();draw()}},
  elapsed(){return duration(performance.now()-start)},
  stop(){clearInterval(timer)}
 };
}
function uploadFile(url,file,clock){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open("PUT",url);xhr.setRequestHeader("Content-Type","application/octet-stream");
  clock.stage("Uploading",true,0,.5);
  xhr.upload.onprogress=e=>{
   if(!e.lengthComputable)return;
   if(e.loaded>=e.total)clock.stage("Processing",false,.5);
   else clock.update(file.size*e.loaded/e.total);
  };
  xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error("upload"));
  xhr.onerror=xhr.onabort=xhr.ontimeout=()=>reject(Error("upload"));
  xhr.timeout=600000;xhr.send(file);
 });
}
async function desktopUpload(file,context,clock,job,call){
 clock.stage("Connecting");
 const {ticket}=await call({action:"desktop_ticket",...context});
 let response;
 try{
  response=await fetch("http://127.0.0.1:18783/file",{method:"POST",credentials:"omit",headers:{
   "Content-Type":"application/octet-stream","X-MMSA-Ticket":ticket,
   "X-Filename":encodeURIComponent(file.name),"X-Upload":job
  },body:file});
 }catch{throw Error("desktopOffline")}
 if(!response.ok)throw Error(response.status===403?"desktopAccount":response.status===413?"fileSize":"upload");
 clock.stage("Uploading",true);
 const stream=response.body.pipeThrough(new TextDecoderStream()).getReader();let buffer="",url="";
 function parse(line){
  if(!line.trim())return;
  const item=JSON.parse(line);if(item.error)throw Error("upload");
  if(item.percent===100)clock.stage("Confirming",false,.99);
  else if(Number.isFinite(item.percent))clock.update(file.size*item.percent/100);
  if(item.url && /^https:\/\/t\.me\/c\/3777809561\/\d+$/.test(item.url))url=item.url;
 }
 for(;;){const {value,done}=await stream.read();if(done)break;buffer+=value;const lines=buffer.split("\n");buffer=lines.pop();for(const line of lines)parse(line)}
 parse(buffer);if(!url)throw Error("archiveUnknown");return url;
}
export function assetPicker(parent,call,getContext,multi=false){
 const box=document.createElement("fieldset"),legend=document.createElement("legend"),rows=document.createElement("div");
 legend.textContent="Attachments";box.append(legend,rows);parent.append(box);
 const entries=[];
 const guard=multi?sceneGuard(box,entries,call,changed,schedule):null;
 function ready(){
  return !guard?.blocked() && entries.length>0 && entries.every(e=>{
   if(!e.link)return !!e.input.files.length && !!e.asset && !e.input.disabled;
   try{
    const url=new URL(e.input.value);
    return url.protocol==="https:" && !url.username && !url.password;
   }catch{return false}
  });
 }
 let summary;
 function overview(){
  const files=entries.filter(e=>!e.link&&e.input.files.length);
  const done=files.filter(e=>e.asset).length,failed=files.filter(e=>e.failure).length;
  const active=files.filter(e=>e.upload==="active"),queued=files.filter(e=>e.upload==="waiting").length;
  const issues=failed?" · Retry: "+failed:"";
  const total=files.reduce((n,e)=>n+e.input.files[0].size,0);
  const sent=files.reduce((n,e)=>n+e.input.files[0].size*(e.asset?1:e.fraction||0),0);
  if(!active.length&&!queued){
   const text=files.length?done+" of "+files.length+" uploaded"+(files.length>1?" · "+(done===files.length?fileSize(total):amounts(sent,total)):"")+issues:"Ready.";
   summary?.(text,failed?"error":"ready");summary=null;return;
  }
  summary??=waiting("Uploading…");
  const pct=Math.min(99,Math.floor(sent*100/(total||1)));
  const speed=active.reduce((n,e)=>n+(e.rate||0),0);
  const eta=speed&&!failed&&queued&&!files.some(e=>e.waiting)?
   " · ~"+duration(Math.ceil((total-sent)/speed/1000)*1000)+" left":"";
  const count=active.length===1&&!failed&&!files.some(e=>e.waiting)
   ?"Uploading "+(done+1)+" of "+files.length+" files"
   :done+" of "+files.length+" uploaded";
  const label=files.length===1?"Uploading 1 file":count+" · "+pct+"%"+issues;
  summary.update(label,files.length>1?pct:null,amounts(sent,total)+eta);
 }
 function changed(){overview();box.dispatchEvent(new Event("attachmentschange",{bubbles:true}))}
 box.addEventListener("input",changed);
 box.addEventListener("change",changed);
 let queue=Promise.resolve();
 if(multi){
  const tip=document.createElement("small");
  tip.textContent="Select multiple files with Ctrl or Shift · Up to 25 files and links per task";
  rows.before(tip);
 }
 function schedule(e,file){
  if(!multi)return begin(e,file);
  e.asset=null;e.failure=null;e.retry.hidden=true;e.input.disabled=true;
  e.upload=e.status.dataset.upload="waiting";e.fraction=0;e.status.textContent="Waiting · "+fileSize(file.size);
  changed();
  queue=queue.then(()=>{
   if(!entries.includes(e))return;
   begin(e,file);
   return e.pending;
  });
 }
 function add(link,silent=false){
  if(entries.length>=25){announce("file ၂၅ ခုအထိသာ တွဲနိုင်ပါတယ်။","error");return}
  const row=document.createElement("div"),input=document.createElement("input"),del=document.createElement("button");
  input.type=link?"url":"file";input.placeholder="https://…";input.setAttribute("aria-label",link?"file link":"Choose File");
  const name=document.createElement("input");name.placeholder="File Name";name.maxLength=180;
  const status=document.createElement("p");status.setAttribute("role","status");
  if(!link){
   input.multiple=multi;
   status.textContent="No file selected.";
   input.onchange=()=>{
    const files=Array.from(input.files);
    entry.fraction=0;entry.upload="";delete status.dataset.upload;entry.scene=null;entry.waiting=false;entry.asset=null;entry.failure=null;retry.hidden=true;
    if(!files.length||entries.length+files.length-1>25){
     input.value="";
     status.textContent=files.length?"Too many files. Select up to "+(26-entries.length)+" here.":"No file selected.";
     announce(status.textContent,"error");guard?.check();changed();return;
    }
    files.forEach((file,i)=>{
     const target=i?add(false,true):entry;
     if(files.length>1){
      const single=new DataTransfer();single.items.add(file);target.input.files=single.files;
     }
     target.job=crypto.randomUUID();
     if(multi&&/\.ctproject$/i.test(file.name.trim())){
      target.scene=file;target.waiting=true;target.status.textContent="Waiting for project check";
     }else schedule(target,file);
    });
    guard?.check();
   };
  }
  const retry=document.createElement("button");retry.type="button";retry.hidden=true;retry.textContent="Retry Upload";
  const entry={row,input,name,link,status,retry,del};
  if(link&&multi){input.addEventListener("input",guard.check);name.addEventListener("input",guard.check)}
  retry.onclick=()=>{if(entry.failure&&input.files[0])schedule(entry,input.files[0])};entries.push(entry);del.type="button";del.textContent="Remove";
  row.append(input);if(link)row.append(name);else row.append(status,retry);row.append(del);rows.append(row);changed();
  del.onclick=()=>{entries.splice(entries.indexOf(entry),1);row.remove();guard?.check();changed();announce("ပူးတွဲ file စာရင်းမှ ဖယ်ရှားပြီးပါပြီ။")};if(silent)return entry;if(!link){announce("တင်မည့် file ရွေးပေးပါ။");input.click()}else{input.focus();announce("မျှဝေမည့် file link ထည့်ပေးပါ။")}
 }
 for(const [label,link] of [["＋ Add File",false],["＋ Add File Link",true]]){const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=()=>add(link);box.append(btn)}
 function begin(e,file){
  const context=getContext();
  e.asset=null;e.failure=null;e.upload=e.status.dataset.upload="active";
  const line=document.createElement("span"),meter=document.createElement("progress");
  meter.className="uploadMeter";meter.max=100;meter.setAttribute("aria-label",file.name);
  const detail=document.createElement("span");
  e.status.replaceChildren(line,meter,detail);
  const clock=uploadClock(file.size,(label,fraction,rate,left)=>{
   e.fraction=fraction;e.rate=rate;
   meter.value=Math.floor(fraction*100);
   line.textContent=label+" · "+meter.value+"%";
   detail.textContent=amounts(file.size*fraction,file.size)+(left?" · ~"+duration(left)+" left":"");
   overview();
  });
  e.input.disabled=true;
  const remove=e.del;remove.disabled=true;e.retry.hidden=true;
  e.asset=null;e.failure=null;changed();
  e.pending=(async()=>{
   const name=file.name.slice(0,180);
   if(!file.size)throw Error("fileSize");
   if(file.size>50*1024*1024){
    e.channelUrl=await desktopUpload(file,context,clock,e.job,call);
    e.asset={name,url:e.channelUrl};
   }else{
    if(e.file!==file||e.task!==context.id){

     const {path,url}=await call({action:"prepare_file",...context,size:file.size});
     await uploadFile(url,file,clock);e.path=path;e.file=file;e.task=context.id;
    }
    clock.stage("Processing",false,.5);
    let transferring=false;
    const sent=await call({action:"archive_file",...context,path:e.path,name,progress:true},(bytes,total)=>{
     if(!transferring){clock.stage("Sending",true,.5,.5);transferring=true}
     if(total>0&&bytes>=total)clock.stage("Confirming",false,.99);
     else clock.update(bytes);
    });
    if(!sent.url)throw Error("archiveRejected");e.channelUrl=sent.url;
    e.asset={name,path:e.path,channel:true};
   }
   e.upload=e.status.dataset.upload="done";
   e.status.textContent="✓ Uploaded · "+fileSize(file.size)+" · "+clock.elapsed();
   if(/^https:\/\/t\.me\/c\/3777809561\/\d+$/.test(e.channelUrl)){
    const post=document.createElement("a");
    post.href=e.channelUrl;post.textContent="View";post.target="_blank";post.rel="noopener noreferrer";
    e.status.append(" · ",post);
   }
  })().catch(err=>{
   e.failure=err;e.fraction=0;e.upload=e.status.dataset.upload="failed";
   e.status.textContent=err.message==="desktopOffline"?"ကွန်ပျူတာတွင် Start MMSA Upload ကို ဖွင့်ပြီး ပြန်စမ်းပါ။ Local network ခွင့်တောင်းလျှင် Allow နှိပ်ပါ။":err.message==="desktopAccount"?"ကွန်ပျူတာနှင့် Mini App မှာ channel တင်ခွင့်ရှိသော Telegram အကောင့်တူ သုံးပေးပါ။":"Upload unconfirmed";
   if(err.message==="archiveUnknown")e.status.textContent="file ကို လက်ခံထားပြီးပါပြီ။ mmsa_fileserver မှ post အတည်ပြုချက် မရသေးပါ။";
   if(err.message==="desktopOffline"){
    const download=document.createElement("a");
    download.href="https://github.com/nainglinkyawanimator/mmsa-team-registration-v8/releases/download/uploader-v1.1.0/MMSA-Upload-Windows.exe";
    download.target="_blank";download.rel="noopener noreferrer";
    download.textContent="Download MMSA Upload for Windows";
    e.status.append(document.createElement("br"),download);
   }
  }).finally(()=>{clock.stop();e.input.disabled=false;remove.disabled=false;e.retry.hidden=!e.failure;changed()});
 }
 return {ready,showConflicts:guard?.show,clear(){entries.length=0;rows.replaceChildren();guard?.check();changed()},async collect(call,id,purpose,channelLinks=false){
  const assets=[];
  for(const e of entries){
   if(e.link?!e.input.value&&!e.name.value:!e.input.files.length)continue;
   // Keep the required API field without asking the user to classify attachments.
   const kind="File";
   if(e.link){const url=new URL(e.input.value);if(url.protocol!=="https:"||url.username||url.password)throw Error("form");assets.push({name:e.name.value.trim()||url.hostname,kind,url:url.href});continue}
   // Submission only consumes the original upload. Retries require an explicit click.
   await e.pending;if(!e.asset)throw Error("attachmentIncomplete");
   assets.push(channelLinks?{url:e.channelUrl,name:e.asset.name,kind}:{...e.asset,kind});
  }
  return assets;
 }};
}
export function showHistory(card,events,call,run){
 let version=0;
 for(const e of events||[]){
  const assigned=e.status==="assigned",submitted=e.status==="submitted";
  if(submitted)version++;
  if(assigned&&!e.assets?.length)continue;
  const details=document.createElement("details"),summary=document.createElement("summary");
  summary.textContent=(assigned?"Task Files":submitted?"Submission · Version "+version:e.status==="revision"?"Revision Notes":"Approved")+(e.assets?.length?" · "+e.assets.length+(e.status==="revision"?" to revise":" attached"):"");
  details.append(summary);card.append(details);
  if(e.note&&!assigned){const p=document.createElement("p");p.textContent=e.note;details.append(p)}
  if(e.status==="revision"){
   if(e.assets?.length){const files=document.createElement("p");files.textContent="Revise · "+e.assets.map(a=>a.name).join(", ");details.append(files)}
   continue;
  }
  (e.assets||[]).forEach((asset,index)=>{const btn=document.createElement("button");btn.type="button";const privateFile=assigned && /^https:\/\/t\.me\/c\/3777809561\/[1-9]\d*$/.test(asset.url||"");
   btn.textContent=(privateFile?"Download via Bot Chat · ":"")+(asset.kind&&asset.kind!=="File"?asset.kind+" · ":"")+asset.name;details.append(btn);btn.onclick=()=>run(async()=>{
   if(privateFile){
    const response=await call({action:"receive_file",event:e.id,index});
    if(!response.delivered)throw Error("fileUnknown");
    return "သင့် MMSA bot chat ထဲ file ရောက်ပါပြီ။ chat ထဲက file ပေါ်မှာ download ကို နှိပ်ပါ။";
   }
   const url=asset.url||(await call({action:"open_file",event:e.id,index})).url;
   if(new URL(url).protocol!=="https:")throw Error("form");
   const app=window.Telegram?.WebApp;
   if(new URL(url).hostname==="t.me" && app?.openTelegramLink)app.openTelegramLink(url);
   else if(app?.openLink)app.openLink(url);else location.assign(url);
  });
   if(privateFile&&!details.querySelector("a")){const chat=document.createElement("a");chat.href="https://t.me/MMSA_Team_Manager_Bot?start=staff";chat.textContent="Open Bot Chat";details.append(chat)}
  });
 }
}
