const kinds=["Script","Audio","CTA Project","Background","Character","Reference","အခြား"];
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
  const entry={row,kind,input,name,link};entries.push(entry);del.type="button";del.textContent="ဖယ်ရှားရန်";
  row.append(kind,input);if(link)row.append(name);row.append(del);rows.append(row);
  del.onclick=()=>{entries.splice(entries.indexOf(entry),1);row.remove()};if(!link)input.click();
 }
 for(const [label,link] of [["＋ ဖိုင်ထည့်ရန်",false],["＋ ဖိုင်လင့်ခ်ထည့်ရန်",true]]){const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.onclick=()=>add(link);box.append(btn)}
 return {clear(){entries.length=0;rows.replaceChildren()},async collect(call,id,purpose){
  const assets=[];
  for(const e of entries){
   if(e.link){if(!e.input.value&&!e.name.value)continue;const url=new URL(e.input.value);if(url.protocol!=="https:"||url.username||url.password)throw Error("form");assets.push({name:e.name.value.trim()||url.hostname,kind:e.kind.value,url:url.href});continue}
   const file=e.input.files[0];if(!file)continue;if(file.size>50*1024*1024||!file.size)throw Error("fileSize");
   if(e.file!==file||e.task!==id){const {path,url}=await call({action:"prepare_file",id,purpose,size:file.size});
    const r=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/octet-stream"},body:file});if(!r.ok)throw Error("upload");
    e.file=file;e.path=path;e.task=id;
   }
   assets.push({name:file.name.slice(0,180),kind:e.kind.value,path:e.path});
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
  summary.textContent=assigned?"စလုပ်ရန် ပေးထားသောဖိုင်များ":submitted?"တင်ထားသောရလဒ် · Version "+version:e.status==="revision"?"ပြန်ပြင်ရန် မှတ်ချက်":"အတည်ပြုပြီး";
  details.append(summary);card.append(details);
  if(e.note&&!assigned){const p=document.createElement("p");p.textContent=e.note;details.append(p)}
  (e.assets||[]).forEach((asset,index)=>{const btn=document.createElement("button");btn.type="button";btn.textContent=asset.kind+" · "+asset.name;details.append(btn);btn.onclick=()=>run(async()=>{
   const url=asset.url||(await call({action:"open_file",event:e.id,index})).url;
   if(new URL(url).protocol!=="https:")throw Error("form");
   if(window.Telegram?.WebApp?.openLink)window.Telegram.WebApp.openLink(url);else location.assign(url);
  })});
 }
}
