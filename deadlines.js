import {announce} from "./feedback.js";
export function deadlineControls(card,task,user,save){
 const request=task.deadline_request;
 const pending=request?.status==="pending";
 const active=!["approved","cancelled","submitted"].includes(task.status);
 function button(label,click,parent=card){
  const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=click;parent.append(b);
 }
 if(request){
  const line=document.createElement("p");
  const states={pending:"Founder အတည်ပြုရန် စောင့်နေသည်",approved:"အချိန်အသစ် အတည်ပြုပြီး",declined:"မူလအချိန်အတိုင်း ဆောင်ရွက်ရန်",closed:"တောင်းဆိုမှု ပိတ်ပြီး"};
  const date=new Date(Date.parse(request.proposed)+23400000).toISOString().slice(0,16).replace("T"," ");
  line.textContent=states[request.status]+" · "+date+" (မြန်မာစံတော်ချိန်) · "+request.reason;card.append(line);
 }
 if(pending && active && user.founderReviewer){
  for(const [decision,label] of [["approved","အချိန်အသစ် အတည်ပြုမည်"],["declined","မူလအချိန်အတိုင်း ထားမည်"]]){
   button(label,()=>save({action:"decide_due",decision,id:task.id,requestId:request.id}));
  }
 }
 if(pending||!active||task.assignee_id!==user.self)return;
 const form=document.createElement("form");const params=new URLSearchParams(location.search);form.hidden=!(params.get("adjust")==="1" && params.get("task")===task.id);
 button("🕒 အချိန်ညှိရန်",()=>{form.hidden=!form.hidden;if(!form.hidden){when.focus();announce("တင်နိုင်မည့်အချိန်နဲ့ အကြောင်းရင်းကို ဖြည့်ပေးပါ။")}else announce("အချိန်ညှိ form ပိတ်ပြီးပါပြီ။")});card.append(form);
 function field(label,tag){
  const wrapper=document.createElement("label");wrapper.textContent=label;
  const el=document.createElement(tag);el.required=true;wrapper.append(el);form.append(wrapper);return el;
 }
 const when=field("တင်နိုင်မည့် ရက်နှင့်အချိန် (မြန်မာစံတော်ချိန်)","input");when.type="datetime-local";
 const why=field("အချိန်ညှိလိုသည့် အကြောင်းရင်း","input");why.maxLength=600;
 const submit=document.createElement("button");submit.textContent="Founder ထံ တောင်းဆိုမည်";form.append(submit);
 const requestId=crypto.randomUUID();
 form.onsubmit=e=>{e.preventDefault();save({action:"propose_due",id:task.id,requestId,proposed:when.value,reason:why.value.trim()})};
}
