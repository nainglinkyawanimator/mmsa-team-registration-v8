import {announce,waiting} from "./feedback.js?v=workflow-en-3";
const kinds=["Script","Audio","CTA Project","Background","Character","Reference","Raw Animation","အခြား"];
const decimal=new Intl.NumberFormat("my-MM",{maximumFractionDigits:1});
const endTime=new Intl.DateTimeFormat("my-MM",{hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true,timeZone:"Asia/Yangon"});
function duration(ms){
 const seconds=Math.max(0,Math.floor(ms/1000));
 return (seconds>=60?decimal.format(Math.floor(seconds/60))+" min ":"")+decimal.format(seconds%60)+" sec";
}
function uploadClock(size,display){
 const start=performance.now();
 let phaseStart=start,label="Preparing Upload",bytes=0,measured=false,lastChange=start,lastText="";
 function draw(){
  const now=performance.now(),elapsed=now-phaseStart;
  const parts=[label];
  if(measured){
   parts.push(decimal.format(Math.floor(bytes*100/size))+"%","Remaining: "+decimal.format((size-bytes)/1e6)+" MB / "+decimal.format(size/1e6)+" MB");
   if(bytes>0&&elapsed>=1500&&now-lastChange<10000){
    const rate=bytes/(elapsed/1000);
    const remaining=Math.ceil((size-bytes)/rate)*1000;
    parts.push("Time left: "+duration(remaining)+" approx.","ETA: "+endTime.format(Date.now()+remaining)+" approx.");
   }else parts.push("Measuring upload speed…");
  }
  const text=parts.join(" · ");
  if(text!==lastText){lastText=text;display(text)}
 }
 const timer=setInterval(draw,1000);
 draw();
 return {
  stage(next,track=false){label=next;measured=track;phaseStart=lastChange=performance.now();bytes=0;draw()},
  update(value){if(measured&&value>bytes){bytes=Math.min(size,value);lastChange=performance.now();draw()}},
  elapsed(){return duration(performance.now()-start)},
  stop(){clearInterval(timer)}
 };
}
function uploadFile(url,file,clock){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open("PUT",url);xhr.setRequestHeader("Content-Type","application/octet-stream");
  clock.stage("Uploading",true);
  xhr.upload.onprogress=e=>{
   if(!e.lengthComputable)return;
   if(e.loaded>=e.total)clock.stage("Waiting for server confirmation");
   else clock.update(file.size*e.loaded/e.total);
  };
  xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error("upload"));
  xhr.onerror=xhr.onabort=xhr.ontimeout=()=>reject(Error("upload"));
  xhr.timeout=600000;xhr.send(file);
 });
}
async function desktopUpload(file,context,clock,job,call){
 clock.stage("Connecting to desktop uploader");
 const {ticket}=await call({action:"desktop_ticket",...context});
 let response;
 try{
  response=await fetch("http://127.0.0.1:18783/file",{method:"POST",credentials:"omit",headers:{
   "Content-Type":"application/octet-stream","X-MMSA-Ticket":ticket,
   "X-Filename":encodeURIComponent(file.name),"X-Upload":job
  },body:file});
 }catch{throw Error("desktopOffline")}
 if(!response.ok)throw Error(response.status===403?"desktopAccount":response.status===413?"fileSize":"upload");
 clock.stage("Uploading to mmsa_fileserver",true);
 const stream=response.body.pipeThrough(new TextDecoderStream()).getReader();let buffer="",url="";
 function parse(line){
  if(!line.trim())return;
  const item=JSON.parse(line);if(item.error)throw Error("upload");
  if(item.percent===100)clock.stage("0 MB left · Waiting for Telegram confirmation");
  else if(Number.isFinite(item.percent))clock.update(file.size*item.percent/100);
  if(item.url && /^https:\/\/t\.me\/c\/3777809561\/\d+$/.test(item.url))url=item.url;
 }
 for(;;){const {value,done}=await stream.read();if(done)break;buffer+=value;const lines=buffer.split("\n");buffer=lines.pop();for(const line of lines)parse(line)}
 parse(buffer);if(!url)throw Error("archiveUnknown");return url;
}
export function assetPicker(parent,call,getContext){
 const box=document.createElement("fieldset"),legend=document.createElement("legend"),rows=document.createElement("div");
 legend.textContent="Attachments";box.append(legend,rows);parent.append(box);
 const entries=[];
 function ready(){
  return entries.length>0 && entries.every(e=>{
   if(!e.link)return !!e.input.files.length && !!e.asset && !e.input.disabled;
   try{
    const url=new URL(e.input.value);
    return url.protocol==="https:" && !url.username && !url.password;
   }catch{return false}
  });
 }
 function changed(){box.dispatchEvent(new Event("attachmentschange",{bubbles:true}))}
 box.addEventListener("input",changed);
 box.addEventListener("change",changed);
 function add(link){
  if(entries.length>=25){announce("file ၂၅ ခုအထိသာ တွဲနိုင်ပါတယ်။","error");return}
  const row=document.createElement("div"),kind=document.createElement("select"),input=document.createElement("input"),del=document.createElement("button");
  kinds.forEach(k=>kind.add(new Option(k==="အခြား"?"Other":k,k)));kind.setAttribute("aria-label","File Type");
  const custom=document.createElement("input");
  custom.placeholder="Custom File Type";custom.setAttribute("aria-label",custom.placeholder);
  custom.maxLength=60;custom.hidden=true;
  kind.add(new Option("Custom…","custom"));
  let categoryChosen=false;
  kind.onchange=()=>{categoryChosen=true;custom.hidden=kind.value!=="custom";if(!custom.hidden)custom.focus()};
  input.type=link?"url":"file";input.placeholder="https://…";input.setAttribute("aria-label",link?"file link":"Choose File");
  const name=document.createElement("input");name.placeholder="File Name";name.maxLength=180;
  const status=document.createElement("p");status.setAttribute("role","status");
  if(!link){status.textContent="No file selected.";input.onchange=()=>{
   const file=input.files[0];
   if(!categoryChosen&&file&&/\.ctproject$/i.test(file.name))kind.value="CTA Project";
   if(file){entry.job=crypto.randomUUID();begin(entry,file)}else status.textContent="No file selected.";
  }}
  const retry=document.createElement("button");retry.type="button";retry.hidden=true;retry.textContent="Retry Upload";
  const entry={row,kind,custom,input,name,link,status,retry,del};
  retry.onclick=()=>{if(entry.failure&&input.files[0])begin(entry,input.files[0])};entries.push(entry);del.type="button";del.textContent="Remove";
  row.append(kind,custom,input);if(link)row.append(name);else row.append(status,retry);row.append(del);rows.append(row);changed();
  del.onclick=()=>{entries.splice(entries.indexOf(entry),1);row.remove();changed();announce("ပူးတွဲ file စာရင်းမှ ဖယ်ရှားပြီးပါပြီ။")};if(!link){announce("တင်မည့် file ရွေးပေးပါ။");input.click()}else{input.focus();announce("မျှဝေမည့် file link ထည့်ပေးပါ။")}
 }
 for(const [label,link] of [["＋ Add File",false],["＋ Add File Link",true]]){const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=()=>add(link);box.append(btn)}
 function begin(e,file){
  const context=getContext();
  const finish=waiting("file တင်နေပါတယ်။ ခဏစောင့်ပေးပါ…");
  const clock=uploadClock(file.size,text=>{e.status.textContent=file.name+" · "+text;finish.update(e.status.textContent)});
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
    clock.stage("Preparing file for mmsa_fileserver");
    let transferring=false;
    const sent=await call({action:"archive_file",...context,path:e.path,name,progress:true},(bytes,total)=>{
     if(!transferring){clock.stage("Uploading to mmsa_fileserver",true);transferring=true}
     if(total>0&&bytes>=total)clock.stage("0 MB left · Waiting for Telegram confirmation");
     else clock.update(bytes);
    });
    if(!sent.url)throw Error("archiveRejected");e.channelUrl=sent.url;
    e.asset={name,path:e.path,channel:true};
   }
   e.status.textContent="✓ Uploaded to mmsa_fileserver · Total time: "+clock.elapsed()+" · "+e.channelUrl;
  })().catch(err=>{
   e.failure=err;
   e.status.textContent=err.message==="desktopOffline"?"ကွန်ပျူတာတွင် Start MMSA Upload ကို ဖွင့်ပြီး ပြန်စမ်းပါ။ Local network ခွင့်တောင်းလျှင် Allow နှိပ်ပါ။":err.message==="desktopAccount"?"ကွန်ပျူတာနှင့် Mini App မှာ channel တင်ခွင့်ရှိသော Telegram အကောင့်တူ သုံးပေးပါ။":"file တင်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။";
   if(err.message==="archiveUnknown")e.status.textContent="file ကို လက်ခံထားပြီးပါပြီ။ mmsa_fileserver မှ post အတည်ပြုချက် မရသေးပါ။";
   if(err.message==="desktopOffline"){
    const download=document.createElement("a");
    download.href="https://github.com/nainglinkyawanimator/mmsa-team-registration-v8/releases/download/uploader-v1.1.0/MMSA-Upload-Windows.exe";
    download.target="_blank";download.rel="noopener noreferrer";
    download.textContent="Download MMSA Upload for Windows";
    e.status.append(document.createElement("br"),download);
   }
  }).finally(()=>{clock.stop();finish(e.failure?e.status.textContent:"file တင်ပြီးပါပြီ။ စုစုပေါင်း "+clock.elapsed()+" · ဆက်လုပ်နိုင်ပါပြီ။",e.failure?"error":"ready");e.input.disabled=false;remove.disabled=false;e.retry.hidden=!e.failure;changed()});
 }
 return {ready,clear(){entries.length=0;rows.replaceChildren();changed()},async collect(call,id,purpose,channelLinks=false){
  const assets=[];
  for(const e of entries){
   if(e.link?!e.input.value&&!e.name.value:!e.input.files.length)continue;
   const kind=e.kind.value==="custom"?e.custom.value.trim().normalize("NFC"):e.kind.value;
   if(!kind||kind.length>60||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(kind)){e.custom.focus();throw Error("category")}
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
  summary.textContent=(assigned?"Task Files":submitted?"Submission · Version "+version:e.status==="revision"?"Revision Notes":"Approved")+(e.assets?.length?" · "+e.assets.length+" attached":"");
  details.append(summary);card.append(details);
  if(e.note&&!assigned){const p=document.createElement("p");p.textContent=e.note;details.append(p)}
  (e.assets||[]).forEach((asset,index)=>{const btn=document.createElement("button");btn.type="button";const privateFile=assigned && /^https:\/\/t\.me\/c\/3777809561\/[1-9]\d*$/.test(asset.url||"");
   btn.textContent=(privateFile?"Download via Bot Chat · ":"")+asset.kind+" · "+asset.name;details.append(btn);btn.onclick=()=>run(async()=>{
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
