import {announce,waiting} from "./feedback.js";
const kinds=["Script","Audio","CTA Project","Background","Character","Reference","အခြား"];
function uploadFile(url,file,status){
 return new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open("PUT",url);xhr.setRequestHeader("Content-Type","application/octet-stream");
  xhr.upload.onprogress=e=>{
   if(!e.lengthComputable)return;
   const percent=Math.floor(100*e.loaded/e.total);
   status.textContent=percent<100?"တင်နေသည် — "+percent+"%":"၁၀၀% ပို့ပြီး · ဆာဗာအတည်ပြုချက် စောင့်နေသည်";
  };
  xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error("upload"));
  xhr.onerror=xhr.onabort=xhr.ontimeout=()=>reject(Error("upload"));
  xhr.timeout=600000;xhr.send(file);
 });
}
async function desktopUpload(file,context,status,job,call){
 status.textContent="ကွန်ပျူတာမှ mmsa_fileserver သို့ ပို့နေသည်…";
 const {ticket}=await call({action:"desktop_ticket",...context});
 let response;
 try{
  response=await fetch("http://127.0.0.1:18783/file",{method:"POST",credentials:"omit",headers:{
   "Content-Type":"application/octet-stream","X-MMSA-Ticket":ticket,
   "X-Filename":encodeURIComponent(file.name),"X-Upload":job
  },body:file});
 }catch{throw Error("desktopOffline")}
 if(!response.ok)throw Error(response.status===403?"desktopAccount":response.status===413?"fileSize":"upload");
 const stream=response.body.pipeThrough(new TextDecoderStream()).getReader();let buffer="",url="";
 function parse(line){
  if(!line.trim())return;
  const item=JSON.parse(line);if(item.error)throw Error("upload");
  if(item.percent!==undefined)status.textContent="mmsa_fileserver သို့ ပို့နေသည် — "+item.percent+"%";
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
  input.type=link?"url":"file";input.placeholder="https://…";input.setAttribute("aria-label",link?"ဖိုင်လင့်ခ်":"ဖိုင်ရွေးရန်");
  const name=document.createElement("input");name.placeholder="ဖိုင်အမည်";name.maxLength=180;
  const status=document.createElement("p");status.setAttribute("role","status");
  if(!link){status.textContent="ဖိုင် မရွေးရသေးပါ။";input.onchange=()=>{
   const file=input.files[0];
   if(file&&/\.ctproject$/i.test(file.name))kind.value="CTA Project";
   if(file){entry.job=crypto.randomUUID();begin(entry,file)}else status.textContent="ဖိုင် မရွေးရသေးပါ။";
  }}
  const entry={row,kind,input,name,link,status};entries.push(entry);del.type="button";del.textContent="ဖယ်ရှားရန်";
  row.append(kind,input);if(link)row.append(name);else row.append(status);row.append(del);rows.append(row);
  del.onclick=()=>{entries.splice(entries.indexOf(entry),1);row.remove();announce("ပူးတွဲဖိုင်စာရင်းမှ ဖယ်ရှားပြီးပါပြီ။")};if(!link){announce("တင်မည့်ဖိုင် ရွေးပေးပါ။");input.click()}else{input.focus();announce("မျှဝေမည့် ဖိုင်လင့်ခ် ထည့်ပေးပါ။")}
 }
 for(const [label,link] of [["＋ ဖိုင်ထည့်ရန်",false],["＋ ဖိုင်လင့်ခ်ထည့်ရန်",true]]){const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=()=>add(link);box.append(btn)}
 function begin(e,file){
  const context=getContext();
  const finish=waiting("ဖိုင်တင်နေပါတယ်။ ခဏစောင့်ပေးပါ…");
  const progress=new MutationObserver(()=>finish.update(e.status.textContent));
  progress.observe(e.status,{childList:true});
  e.input.disabled=true;
  const remove=e.row.querySelector("button");remove.disabled=true;
  e.asset=null;e.failure=null;
  e.pending=(async()=>{
   const name=file.name.slice(0,180);
   if(!file.size)throw Error("fileSize");
   if(file.size>50*1024*1024){
    e.channelUrl=await desktopUpload(file,context,e.status,e.job,call);
    e.asset={name,url:e.channelUrl};
   }else{
    if(e.file!==file||e.task!==context.id){
     e.status.textContent="ဖိုင်တင်နေသည်…";
     const {path,url}=await call({action:"prepare_file",...context,size:file.size});
     await uploadFile(url,file,e.status);e.path=path;e.file=file;e.task=context.id;
    }
    e.status.textContent="mmsa_fileserver သို့ ပို့နေသည်…";
    const sent=await call({action:"archive_file",...context,path:e.path,name});
    if(!sent.url)throw Error("archiveRejected");e.channelUrl=sent.url;
    e.asset={name,path:e.path,channel:true};
   }
   e.status.textContent="✓ mmsa_fileserver တွင် ဖိုင်ရောက်ပြီး · "+e.channelUrl;
  })().catch(err=>{
   e.failure=err;
   e.status.textContent=err.message==="desktopOffline"?"ကွန်ပျူတာတွင် Start MMSA Upload ကို ဖွင့်ပြီး ပြန်စမ်းပါ။ Local network ခွင့်တောင်းလျှင် Allow နှိပ်ပါ။":err.message==="desktopAccount"?"ကွန်ပျူတာနှင့် Mini App မှာ ချန်နယ်တင်ခွင့်ရှိသော Telegram အကောင့်တူ သုံးပေးပါ။":"ဖိုင်တင်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။";
   if(err.message==="desktopOffline"){
    const download=document.createElement("a");
    download.href="https://github.com/nainglinkyawanimator/mmsa-team-registration-v8/releases/download/uploader-v1.0.0/MMSA-Upload-Windows.exe";
    download.target="_blank";download.rel="noopener noreferrer";
    download.textContent="Windows အတွက် Start MMSA Upload ဒေါင်းလုဒ်ယူရန်";
    e.status.append(document.createElement("br"),download);
   }
  }).finally(()=>{progress.disconnect();finish(e.failure?e.status.textContent:"ဖိုင်တင်ပြီးပါပြီ။ ဆက်လုပ်နိုင်ပါပြီ။",e.failure?"error":"ready");e.input.disabled=false;remove.disabled=false});
 }
 return {clear(){entries.length=0;rows.replaceChildren()},async collect(call,id,purpose,channelLinks=false){
  const assets=[];
  for(const e of entries){
   if(e.link){if(!e.input.value&&!e.name.value)continue;const url=new URL(e.input.value);if(url.protocol!=="https:"||url.username||url.password)throw Error("form");assets.push({name:e.name.value.trim()||url.hostname,kind:e.kind.value,url:url.href});continue}
   const file=e.input.files[0];if(!file)continue;
   if(e.failure)begin(e,file);
   await e.pending;if(!e.asset)throw e.failure||Error("upload");
   assets.push(channelLinks?{url:e.channelUrl,name:e.asset.name,kind:e.kind.value}:{...e.asset,kind:e.kind.value});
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
