import {announce,waiting} from "./feedback.js";
const kinds=["Script","Audio","CTA Project","Background","Character","Reference","Raw Animation","အခြား"];
const decimal=new Intl.NumberFormat("my-MM",{maximumFractionDigits:1});
const endTime=new Intl.DateTimeFormat("my-MM",{hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true,timeZone:"Asia/Yangon"});
function duration(ms){
 const seconds=Math.max(0,Math.floor(ms/1000));
 return (seconds>=60?decimal.format(Math.floor(seconds/60))+" မိနစ် ":"")+decimal.format(seconds%60)+" စက္ကန့်";
}
function uploadClock(size,display){
 const start=performance.now();
 let phaseStart=start,label="ဖိုင်တင်ရန် ပြင်ဆင်နေသည်",bytes=0,measured=false,lastChange=start,lastText="";
 function draw(){
  const now=performance.now(),elapsed=now-phaseStart;
  const parts=[label];
  if(measured){
   parts.push(decimal.format(Math.floor(bytes*100/size))+"%","ကျန် "+decimal.format((size-bytes)/1e6)+" MB / "+decimal.format(size/1e6)+" MB");
   if(bytes>0&&elapsed>=1500&&now-lastChange<10000){
    const rate=bytes/(elapsed/1000);
    const remaining=Math.ceil((size-bytes)/rate)*1000;
    parts.push("နောက်ထပ် "+duration(remaining)+" ခန့်","ပြီးမည့်အချိန် "+endTime.format(Date.now()+remaining)+" ခန့်");
   }else parts.push("တင်နှုန်း တိုင်းနေသည်…");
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
  clock.stage("ဖိုင်တင်နေသည်",true);
  xhr.upload.onprogress=e=>{
   if(!e.lengthComputable)return;
   if(e.loaded>=e.total)clock.stage("ဆာဗာအတည်ပြုချက် စောင့်နေသည်");
   else clock.update(file.size*e.loaded/e.total);
  };
  xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error("upload"));
  xhr.onerror=xhr.onabort=xhr.ontimeout=()=>reject(Error("upload"));
  xhr.timeout=600000;xhr.send(file);
 });
}
async function desktopUpload(file,context,clock,job,call){
 clock.stage("ကွန်ပျူတာ uploader ချိတ်ဆက်နေသည်");
 const {ticket}=await call({action:"desktop_ticket",...context});
 let response;
 try{
  response=await fetch("http://127.0.0.1:18783/file",{method:"POST",credentials:"omit",headers:{
   "Content-Type":"application/octet-stream","X-MMSA-Ticket":ticket,
   "X-Filename":encodeURIComponent(file.name),"X-Upload":job
  },body:file});
 }catch{throw Error("desktopOffline")}
 if(!response.ok)throw Error(response.status===403?"desktopAccount":response.status===413?"fileSize":"upload");
 clock.stage("mmsa_fileserver သို့ ပို့နေသည်",true);
 const stream=response.body.pipeThrough(new TextDecoderStream()).getReader();let buffer="",url="";
 function parse(line){
  if(!line.trim())return;
  const item=JSON.parse(line);if(item.error)throw Error("upload");
  if(item.percent===100)clock.stage("ကျန် ၀ MB · Telegram ပို့စ်အတည်ပြုချက် စောင့်နေသည်");
  else if(Number.isFinite(item.percent))clock.update(file.size*item.percent/100);
  if(item.url && /^https:\/\/t\.me\/c\/3777809561\/\d+$/.test(item.url))url=item.url;
 }
 for(;;){const {value,done}=await stream.read();if(done)break;buffer+=value;const lines=buffer.split("\n");buffer=lines.pop();for(const line of lines)parse(line)}
 parse(buffer);if(!url)throw Error("archiveUnknown");return url;
}
export function assetPicker(parent,call,getContext){
 const box=document.createElement("fieldset"),legend=document.createElement("legend"),rows=document.createElement("div");
 legend.textContent="ပူးတွဲဖိုင်များ";box.append(legend,rows);parent.append(box);
 const entries=[];
 function add(link){
  if(entries.length>=25){announce("ဖိုင် ၂၅ ခုအထိသာ တွဲနိုင်ပါတယ်။","error");return}
  const row=document.createElement("div"),kind=document.createElement("select"),input=document.createElement("input"),del=document.createElement("button");
  kinds.forEach(k=>kind.add(new Option(k,k)));kind.setAttribute("aria-label","ဖိုင်အမျိုးအစား");
  const custom=document.createElement("input");
  custom.placeholder="ဖိုင်အမျိုးအစားအမည်";custom.setAttribute("aria-label",custom.placeholder);
  custom.maxLength=60;custom.hidden=true;
  kind.add(new Option("ကိုယ်တိုင်ရေးရန်…","custom"));
  let categoryChosen=false;
  kind.onchange=()=>{categoryChosen=true;custom.hidden=kind.value!=="custom";if(!custom.hidden)custom.focus()};
  input.type=link?"url":"file";input.placeholder="https://…";input.setAttribute("aria-label",link?"ဖိုင်လင့်ခ်":"ဖိုင်ရွေးရန်");
  const name=document.createElement("input");name.placeholder="ဖိုင်အမည်";name.maxLength=180;
  const status=document.createElement("p");status.setAttribute("role","status");
  if(!link){status.textContent="ဖိုင် မရွေးရသေးပါ။";input.onchange=()=>{
   const file=input.files[0];
   if(!categoryChosen&&file&&/\.ctproject$/i.test(file.name))kind.value="CTA Project";
   if(file){entry.job=crypto.randomUUID();begin(entry,file)}else status.textContent="ဖိုင် မရွေးရသေးပါ။";
  }}
  const retry=document.createElement("button");retry.type="button";retry.hidden=true;retry.textContent="ဤဖိုင်ကို ပြန်တင်ရန်";
  const entry={row,kind,custom,input,name,link,status,retry,del};
  retry.onclick=()=>{if(entry.failure&&input.files[0])begin(entry,input.files[0])};entries.push(entry);del.type="button";del.textContent="ဖယ်ရှားရန်";
  row.append(kind,custom,input);if(link)row.append(name);else row.append(status,retry);row.append(del);rows.append(row);
  del.onclick=()=>{entries.splice(entries.indexOf(entry),1);row.remove();announce("ပူးတွဲဖိုင်စာရင်းမှ ဖယ်ရှားပြီးပါပြီ။")};if(!link){announce("တင်မည့်ဖိုင် ရွေးပေးပါ။");input.click()}else{input.focus();announce("မျှဝေမည့် ဖိုင်လင့်ခ် ထည့်ပေးပါ။")}
 }
 for(const [label,link] of [["＋ ဖိုင်ထည့်ရန်",false],["＋ ဖိုင်လင့်ခ်ထည့်ရန်",true]]){const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=()=>add(link);box.append(btn)}
 function begin(e,file){
  const context=getContext();
  const finish=waiting("ဖိုင်တင်နေပါတယ်။ ခဏစောင့်ပေးပါ…");
  const clock=uploadClock(file.size,text=>{e.status.textContent=file.name+" · "+text;finish.update(e.status.textContent)});
  e.input.disabled=true;
  const remove=e.del;remove.disabled=true;e.retry.hidden=true;
  e.asset=null;e.failure=null;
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
    clock.stage("mmsa_fileserver သို့ ပို့ရန် ဖိုင်ပြင်ဆင်နေသည်");
    let transferring=false;
    const sent=await call({action:"archive_file",...context,path:e.path,name,progress:true},(bytes,total)=>{
     if(!transferring){clock.stage("mmsa_fileserver သို့ ပို့နေသည်",true);transferring=true}
     if(total>0&&bytes>=total)clock.stage("ကျန် ၀ MB · Telegram ပို့စ်အတည်ပြုချက် စောင့်နေသည်");
     else clock.update(bytes);
    });
    if(!sent.url)throw Error("archiveRejected");e.channelUrl=sent.url;
    e.asset={name,path:e.path,channel:true};
   }
   e.status.textContent="✓ mmsa_fileserver တွင် ဖိုင်ရောက်ပြီး · စုစုပေါင်း "+clock.elapsed()+" · "+e.channelUrl;
  })().catch(err=>{
   e.failure=err;
   e.status.textContent=err.message==="desktopOffline"?"ကွန်ပျူတာတွင် Start MMSA Upload ကို ဖွင့်ပြီး ပြန်စမ်းပါ။ Local network ခွင့်တောင်းလျှင် Allow နှိပ်ပါ။":err.message==="desktopAccount"?"ကွန်ပျူတာနှင့် Mini App မှာ ချန်နယ်တင်ခွင့်ရှိသော Telegram အကောင့်တူ သုံးပေးပါ။":"ဖိုင်တင်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။";
   if(err.message==="archiveUnknown")e.status.textContent="ဖိုင်ကို လက်ခံထားပြီးပါပြီ။ mmsa_fileserver မှ ပို့စ်အတည်ပြုချက် မရသေးပါ။";
   if(err.message==="desktopOffline"){
    const download=document.createElement("a");
    download.href="https://github.com/nainglinkyawanimator/mmsa-team-registration-v8/releases/download/uploader-v1.1.0/MMSA-Upload-Windows.exe";
    download.target="_blank";download.rel="noopener noreferrer";
    download.textContent="Windows အတွက် Start MMSA Upload ဒေါင်းလုဒ်ယူရန်";
    e.status.append(document.createElement("br"),download);
   }
  }).finally(()=>{clock.stop();finish(e.failure?e.status.textContent:"ဖိုင်တင်ပြီးပါပြီ။ စုစုပေါင်း "+clock.elapsed()+" · ဆက်လုပ်နိုင်ပါပြီ။",e.failure?"error":"ready");e.input.disabled=false;remove.disabled=false;e.retry.hidden=!e.failure});
 }
 return {clear(){entries.length=0;rows.replaceChildren()},async collect(call,id,purpose,channelLinks=false){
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
  summary.textContent=(assigned?"စလုပ်ရန် ပေးထားသောဖိုင်များ":submitted?"တင်ထားသောရလဒ် · Version "+version:e.status==="revision"?"ပြန်ပြင်ရန် မှတ်ချက်":"အတည်ပြုပြီး")+(e.assets?.length?" · တွဲသိမ်းပြီး "+e.assets.length+" ခု":"");
  details.append(summary);card.append(details);
  if(e.note&&!assigned){const p=document.createElement("p");p.textContent=e.note;details.append(p)}
  (e.assets||[]).forEach((asset,index)=>{const btn=document.createElement("button");btn.type="button";const privateFile=assigned && /^https:\/\/t\.me\/c\/3777809561\/[1-9]\d*$/.test(asset.url||"");
   btn.textContent=(privateFile?"ဘော့တ်ချတ်မှ ဖိုင်ယူရန် · ":"")+asset.kind+" · "+asset.name;details.append(btn);btn.onclick=()=>run(async()=>{
   if(privateFile){
    const response=await call({action:"receive_file",event:e.id,index});
    if(!response.delivered)throw Error("fileUnknown");
    return "သင့် MMSA bot ချတ်ထဲ ဖိုင်ရောက်ပါပြီ။ ချတ်ထဲက ဖိုင်ပေါ်မှာ ဒေါင်းလုဒ်ကို နှိပ်ပါ။";
   }
   const url=asset.url||(await call({action:"open_file",event:e.id,index})).url;
   if(new URL(url).protocol!=="https:")throw Error("form");
   const app=window.Telegram?.WebApp;
   if(new URL(url).hostname==="t.me" && app?.openTelegramLink)app.openTelegramLink(url);
   else if(app?.openLink)app.openLink(url);else location.assign(url);
  });
   if(privateFile&&!details.querySelector("a")){const chat=document.createElement("a");chat.href="https://t.me/MMSA_Team_Manager_Bot?start=staff";chat.textContent="ကျွန်ုပ်၏ ဘော့တ်ချတ်ကို ဖွင့်ရန်";details.append(chat)}
  });
 }
}
