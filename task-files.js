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
export function assetPicker(parent){
 const box=document.createElement("fieldset"),legend=document.createElement("legend"),rows=document.createElement("div");
 legend.textContent="ပူးတွဲဖိုင်များ";box.append(legend,rows);parent.append(box);
 const entries=[];
 function add(link){
  if(entries.length>=25)return;
  const row=document.createElement("div"),kind=document.createElement("select"),input=document.createElement("input"),del=document.createElement("button");
  kinds.forEach(k=>kind.add(new Option(k,k)));kind.setAttribute("aria-label","ဖိုင်အမျိုးအစား");
  input.type=link?"url":"file";input.placeholder="https://…";input.setAttribute("aria-label",link?"ဖိုင်လင့်ခ်":"ဖိုင်ရွေးရန်");
  const name=document.createElement("input");name.placeholder="ဖိုင်အမည်";name.maxLength=180;
  const status=document.createElement("p");status.setAttribute("role","status");
  if(!link){status.textContent="ဖိုင် မရွေးရသေးပါ။";input.onchange=()=>{
   const file=input.files[0];
   if(file&&/\.ctproject$/i.test(file.name))kind.value="CTA Project";
   status.textContent=file?(file.size>50*1024*1024?"၅၀ MB ကျော်နေပါတယ်။ ဖိုင်လင့်ခ် ထည့်ပေးပါ။":"ဖိုင်ရွေးထားပြီး · "+(file.size/1048576).toFixed(2)+" MB · ဖောင်ပို့သည့်အခါ ဖိုင်တင်ပါမည်။"):"ဖိုင် မရွေးရသေးပါ။";
  }}
  const entry={row,kind,input,name,link,status};entries.push(entry);del.type="button";del.textContent="ဖယ်ရှားရန်";
  row.append(kind,input);if(link)row.append(name);else row.append(status);row.append(del);rows.append(row);
  del.onclick=()=>{entries.splice(entries.indexOf(entry),1);row.remove()};if(!link)input.click();
 }
 for(const [label,link] of [["＋ ဖိုင်ထည့်ရန်",false],["＋ ဖိုင်လင့်ခ်ထည့်ရန်",true]]){const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=()=>add(link);box.append(btn)}
 return {clear(){entries.length=0;rows.replaceChildren()},async collect(call,id,purpose){
  const assets=[];
  for(const e of entries){
   if(e.link){if(!e.input.value&&!e.name.value)continue;const url=new URL(e.input.value);if(url.protocol!=="https:"||url.username||url.password)throw Error("form");assets.push({name:e.name.value.trim()||url.hostname,kind:e.kind.value,url:url.href});continue}
   const file=e.input.files[0];if(!file)continue;if(file.size>50*1024*1024||!file.size)throw Error("fileSize");
   if(e.file!==file||e.task!==id){
    e.status.textContent="ဖိုင်တင်ရန် ပြင်ဆင်နေသည်…";box.disabled=true;
    try{
     const {path,url}=await call({action:"prepare_file",id,purpose,size:file.size});
     await uploadFile(url,file,e.status);
     e.file=file;e.path=path;e.task=id;e.channelUrl=null;
    }catch(err){e.status.textContent="ဖိုင်တင်ပြီးကြောင်း အတည်မပြုနိုင်ပါ။ ချိတ်ဆက်မှုစစ်ပြီး ပြန်ပို့ပေးပါ။";throw err}
    finally{box.disabled=false}
   }
   if(!e.channelUrl){
    box.disabled=true;e.status.textContent="mmsa_fileserver သို့ ပို့နေသည်…";
    try{
     const sent=await call({action:"archive_file",id,purpose,path:e.path,name:file.name.slice(0,180)});
     if(!sent.url)throw Error("archiveRejected");
     e.channelUrl=sent.url;
    }catch(error){e.status.textContent="ချန်နယ်ဖိုင်လင့်ခ် မရသေးပါ။ Task မသိမ်းရသေးပါ။";throw error}
    finally{box.disabled=false}
   }
   e.status.textContent="✓ mmsa_fileserver တွင် ဖိုင်ရောက်ပြီး · Task တွင် လင့်ခ်တွဲနေသည်";
   assets.push({name:file.name.slice(0,180),kind:e.kind.value,path:e.path,channel:true});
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
  (e.assets||[]).forEach((asset,index)=>{const btn=document.createElement("button");btn.type="button";btn.textContent=asset.kind+" · "+asset.name;details.append(btn);btn.onclick=()=>run(async()=>{
   const url=asset.url||(await call({action:"open_file",event:e.id,index})).url;
   if(new URL(url).protocol!=="https:")throw Error("form");
   const app=window.Telegram?.WebApp;
   if(new URL(url).hostname==="t.me" && app?.openTelegramLink)app.openTelegramLink(url);
   else if(app?.openLink)app.openLink(url);else location.assign(url);
  })});
 }
}
