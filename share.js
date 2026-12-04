import {announce,waiting} from "./feedback.js";
import {assetPicker} from "./task-files.js?v=explicit-upload-retry-1";

export function setupShare(call){
 const form=document.getElementById("shareForm"),open=document.getElementById("openShare");
 const status=form.querySelector("[role=status]"),submit=form.querySelector("[type=submit]");
 let draft=crypto.randomUUID(),picker;
 const receipts=new Map();
 open.onclick=()=>{
  if(!picker)picker=assetPicker(form.querySelector(".shareFiles"),call,()=>({id:draft,purpose:"assign"}));
  form.hidden=false;document.getElementById("taskForm").hidden=true;document.getElementById("taskList").hidden=true;
  form.elements.shareTitle.focus();announce("ဖိုင်မျှဝေရန် ခေါင်းစဉ်ဖြည့်ပြီး ဖိုင်ရွေးပါ။");
 };
 for(const id of ["mineTasks","teamTasks","assignTask"])document.getElementById(id).addEventListener("click",()=>{form.hidden=true});
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;
  const fields=form.querySelector("fieldset");
  submit.disabled=true;fields.disabled=true;
  const finish=waiting("မျှဝေမည့်ဖိုင်များ စစ်ဆေးနေပါတယ်။ ခဏစောင့်ပေးပါ…");
  let sent=0,success=false,deliveryStarted=false;
  try{
   const assets=await picker.collect(call,draft,"assign",true);
   const urls=[...new Set(assets.map(a=>a.url))];
   if(!urls.length||urls.some(url=>!/^https:\/\/t\.me\/c\/3777809561\/[1-9]\d*$/.test(url))){
    status.textContent="ဖိုင်ရွေးပါ သို့မဟုတ် mmsa_fileserver မှ ဖိုင်ပို့စ်လင့်ခ် ထည့်ပါ။";return;
   }
   const title=form.elements.shareTitle.value.trim(),note=form.elements.note.value.trim();
   for(const url of urls){
    if(!receipts.has(url))receipts.set(url,crypto.randomUUID());
    status.textContent="အဖွဲ့ထဲ ပို့နေသည်… "+(sent+1)+" / "+urls.length;
    deliveryStarted=true;
    await call({action:"share",id:receipts.get(url),title,note,url,kind:assets.find(a=>a.url===url).kind});sent++;
   }
   status.textContent="အဖွဲ့ထဲ ပို့ပြီးပါပြီ။ ဖိုင် "+sent+" ခု";
   success=true;form.reset();picker.clear();draft=crypto.randomUUID();receipts.clear();
  }catch(e){
   if(!deliveryStarted){
    status.textContent=e.message==="attachmentIncomplete"?"ဖိုင်တင်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ ဖိုင်အောက်က အခြေအနေကို စစ်ပါ။ ပြန်တင်လိုမှ «ဤဖိုင်ကို ပြန်တင်ရန်» ကို နှိပ်ပါ။":e.message==="category"?"ဖိုင်အမျိုးအစားအမည်ကို စာလုံး ၆၀ အတွင်း ဖြည့်ပေးပါ။":e.message==="archiveUnknown"?"အဖွဲ့ထဲ ပို့ခြင်း မစရသေးပါ။ ဖိုင်ဆာဗာတွင် ရောက်မရောက် အတည်မပြုနိုင်သေးပါ။ ချန်နယ်တွင် ရောက်ပြီးပါက ဖိုင်ကို ဖယ်ရှားပြီး ပို့စ်လင့်ခ်ကို တွဲပါ။":"အဖွဲ့ထဲ ပို့ခြင်း မစရသေးပါ။ ပူးတွဲဖိုင်အောက်က အခြေအနေကို စစ်ပြီး ပြန်စမ်းပါ။";
   }else status.textContent="အတည်ပြုပြီး "+sent+" ဖိုင်။ "+(e.message==="rejected"?"Telegram က ဖိုင်ပို့ခွင့်မပြုပါ။ မူရင်းဖိုင်ပို့စ်နဲ့ bot ရဲ့ ခွင့်ပြုချက်ကို စစ်ပါ။":"ကျန်ဖိုင်များ ပို့ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ အဖွဲ့ထဲ စစ်ပြီး ဒီဖောင်ကနေ ပြန်စမ်းပါ။");
  }finally{finish(status.textContent,success?"ready":"error");fields.disabled=false;submit.disabled=false}
 };
}
