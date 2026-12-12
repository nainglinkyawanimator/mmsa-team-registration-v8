import {timePicker,localStamp} from "./time12.js?v=1";
import {announce} from "./feedback.js?v=workflow-en-3";
export function deadlineControls(card,task,user,save){
 const request=task.deadline_request;
 const pending=request?.status==="pending";
 const active=!["approved","cancelled","submitted"].includes(task.status);
 function button(label,click,parent=card){
  const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=click;parent.append(b);
 }
 if(request){
  const line=document.createElement("p");
  const states={pending:"Pending Founder Approval",approved:"New Deadline Approved",declined:"Original Deadline Retained",closed:"Request Closed"};
  const date=localStamp(new Date(Date.parse(request.proposed)+23400000).toISOString());
  line.textContent=states[request.status]+" · "+date+" (Myanmar Time) · "+request.reason;card.append(line);
 }
 if(pending && active && user.founderReviewer){
  for(const [decision,label] of [["approved","Approve New Deadline"],["declined","Keep Original Deadline"]]){
   button(label,()=>save({action:"decide_due",decision,id:task.id,requestId:request.id}));
  }
 }
 if(pending||!active||task.assignee_id!==user.self)return;
 const form=document.createElement("form");const params=new URLSearchParams(location.search);form.hidden=!(params.get("adjust")==="1" && params.get("task")===task.id);
 button("🕒 Request Deadline Change",()=>{form.hidden=!form.hidden;if(!form.hidden){picker.focus();announce("တင်နိုင်မည့်အချိန်နဲ့ အကြောင်းရင်းကို ဖြည့်ပေးပါ။")}else announce("အချိန်ညှိ form ပိတ်ပြီးပါပြီ။")});card.append(form);
 function field(label,tag){
  const wrapper=document.createElement("label");wrapper.textContent=label;
  const el=document.createElement(tag);el.required=true;wrapper.append(el);form.append(wrapper);return el;
 }
 const when=field("Proposed Deadline (Myanmar Time)","input");when.type="datetime-local";const picker=timePicker(when);
 const why=field("Reason for Change","input");why.maxLength=600;
 const submit=document.createElement("button");submit.textContent="Send Request to Founder";form.append(submit);
 const requestId=crypto.randomUUID();
 form.onsubmit=e=>{e.preventDefault();save({action:"propose_due",id:task.id,requestId,proposed:when.value,reason:why.value.trim()})};
}
