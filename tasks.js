import {announce,waiting} from "./feedback.js";
import {setupShare} from "./share.js?v=explicit-upload-retry-1";
import {deadlineControls} from "./deadlines.js?v=feedback-1";
import {assetPicker,showHistory} from "./task-files.js?v=explicit-upload-retry-1";
const labels={assigned:"တာဝန်ပေးထား",accepted:"လက်ခံပြီး",in_progress:"လုပ်ဆဲ",blocked:"အကူအညီလိုသည်",submitted:"စစ်ဆေးရန်",revision:"ပြန်ပြင်ရန်",approved:"အတည်ပြုပြီး",cancelled:"ပယ်ဖျက်ပြီး"};
const actions={assigned:["accepted","blocked"],accepted:["in_progress","blocked"],in_progress:["submitted","blocked"],blocked:["in_progress"],revision:["in_progress","blocked"]};
const verbs={accepted:"လက်ခံမည်",in_progress:"စလုပ်မည်",blocked:"အကူအညီတောင်းမည်",submitted:"စစ်ဆေးရန် တင်မည်",approved:"အတည်ပြုမည်",revision:"ပြန်ပြင်ခိုင်းမည်"};
const $=id=>document.getElementById(id);
export function initTasks(call){
 let data={tasks:[],people:[]},admin=false,today="",scope="mine",busy=false,requestId=crypto.randomUUID(),loaded=false;
 setupShare(call);
 const form=$("taskForm"),message=$("taskMessage"),picker=$("workTask");
 const assignedFiles=assetPicker(form,call,()=>({id:requestId,purpose:"assign"}));form.insertBefore(form.lastElementChild,form.querySelector('button[type="submit"]'));
 function available(t){return t.assignee_id===data.self && !["approved","submitted","cancelled"].includes(t.status) && (!t.prerequisite_id||t.prerequisite_status==="approved")}
 function fillPicker(){const old=picker.value;picker.replaceChildren(new Option("မရွေးထားပါ",""));for(const t of data.tasks.filter(available))picker.add(new Option([t.project,t.title].filter(Boolean).join(" · "),t.id));picker.value=old;if(picker.selectedIndex<0)picker.selectedIndex=0}
 picker.onchange=()=>{const t=data.tasks.find(t=>t.id===picker.value);if(t){$("previous").value="";$("project").value=t.project||t.title;$("activity").value=t.title}};
 function date(t){
  if(!t.deadline)return "";
  const local=new Date(Date.parse(t.deadline)+23400000).toISOString();
  return local.slice(17,19)==="59"?local.slice(0,10):local.slice(0,16).replace("T"," ")+" (မြန်မာစံတော်ချိန်)";
 }
 const roleFilter=$("taskRole"),memberFilter=$("taskMember");
 const taskRole=t=>t.position?.trim()||"ရာထူး မသတ်မှတ်ရသေး";
 let linkedTaskId="";
 function fillRoleFilter(){
  const previous=roleFilter.value;
  const roles=[...new Set([...data.people.map(positionOf),...data.tasks.map(taskRole)])].sort((a,b)=>a.localeCompare(b));
  roleFilter.replaceChildren(new Option("ရာထူးအားလုံး",""));
  for(const role of roles)roleFilter.add(new Option(role,role));
  if(roles.includes(previous))roleFilter.value=previous;
 }
 function fillMemberFilter(){
  const previous=memberFilter.value, names=new Map();
  for(const p of data.people){
   if(!roleFilter.value||positionOf(p)===roleFilter.value)names.set(p.id,p.display_name);
  }
  for(const t of data.tasks){
   if(!names.has(t.assignee_id)&&(!roleFilter.value||taskRole(t)===roleFilter.value))names.set(t.assignee_id,t.person);
  }
  memberFilter.replaceChildren(new Option("အားလုံး",""));
  for(const [id,name] of [...names].sort((a,b)=>a[1].localeCompare(b[1])))memberFilter.add(new Option(name,id));
  if(names.has(previous))memberFilter.value=previous;
 }
 roleFilter.onchange=()=>{linkedTaskId="";memberFilter.value="";fillMemberFilter();render()};
 memberFilter.onchange=()=>{linkedTaskId="";render()};
 async function refresh(){data=await call({action:"tasks"});fillRoleFilter();fillMemberFilter();fillPicker();render()}
 async function run(fn){if(busy)return;busy=true;const panel=$("taskPanel");panel.inert=true;
 const label=document.activeElement?.closest("button")?.textContent;
 const finish=waiting((label?label+" · ":"")+"လုပ်ဆောင်နေပါတယ်။ ခဏစောင့်ပေးပါ…");message.textContent="စောင့်ပေးပါ…";try{const result=await fn();message.textContent=result||"လုပ်ဆောင်ပြီးပါပြီ။";finish(message.textContent)}catch(e){message.textContent=({attachmentIncomplete:"ဖိုင်တင်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ ဖိုင်အောက်က အခြေအနေကို စစ်ပါ။ ပြန်တင်လိုမှ «ဤဖိုင်ကို ပြန်တင်ရန်» ကို နှိပ်ပါ။",category:"ဖိုင်အမျိုးအစားအမည်ကို စာလုံး ၆၀ အတွင်း ဖြည့်ပေးပါ။",startBot:"ဘော့တ်ချတ်ကို ဖွင့်ပြီး Start နှိပ်ပါ။ ပြီးရင် ဖိုင်ယူရန် ပြန်နှိပ်ပါ။",copyFailed:"မူရင်းဖိုင်ကို ပို့မရပါ။ တာဝန်ပေးသူထံ ဖိုင် ပြန်စစ်ခိုင်းပါ။",fileUnknown:"ပို့ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ ဘော့တ်ချတ်ထဲ အရင်စစ်ပါ။",fileWait:"ခဏစောင့်ပြီးမှ ဖိုင်ယူရန် ပြန်နှိပ်ပါ။",desktopOffline:"ကွန်ပျူတာမှ Start MMSA Upload ကို ဖွင့်ပေးပါ။",desktopAccount:"ကွန်ပျူတာ Telegram အကောင့်နှင့် အသုံးပြုခွင့် ပြန်စစ်ပေးပါ။",archiveUnknown:"Telegram ဆီ ပို့ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ ချန်နယ်ထဲတွင် ဖိုင်ရောက်ပါက စာလင့်ခ်ကို ကူးတွဲပေးပါ။",archiveBusy:"ချန်နယ်သို့ ဖိုင်ပို့နေပါသည်။ ခဏနေ ပြန်စမ်းပေးပါ။",archiveRejected:"ချန်နယ်သို့ ဖိုင်ပို့မရသေးပါ။ ပြန်ကြိုးစားပေးပါ။",pastDue:"နောက်ဆုံးတင်ရမည့် ရက်နှင့်အချိန်ကို ယခုအချိန်ထက် နောက်ကျအောင် ရွေးပေးပါ။",telegram:"Telegram ချိတ်ဆက်ချိန် ကုန်သွားပါပြီ။ ဖြည့်ထားသည့်စာကို ကူးထားပြီး Bot မှ ဖောင်ပြန်ဖွင့်ပါ။",expired:"တောင်းဆိုထားသည့်အချိန် ကျော်သွားပါပြီ။ မူလအချိန်အတိုင်း ထားမည်ကို ရွေးပြီး အချိန်အသစ် ပြန်တောင်းနိုင်ပါတယ်။",fileSize:"တစ်ဖိုင်ကို ၅၀ MB အထိ တင်နိုင်ပါတယ်။ ဖိုင်ကြီးရင် လင့်ခ်ထည့်ပါ။",upload:"ဖိုင်တင်ရာတွင် ပြဿနာရှိသည်။ ပြန်စမ်းပေးပါ။",waiting:"ရှေ့အလုပ် အတည်ပြုရန် စောင့်နေသည်။",changed:"အခြေအနေ ပြောင်းသွားပါပြီ။ စာရင်းပြန်ဖွင့်ပါ။",form:"အကွက်များကို ပြန်စစ်ပါ။",denied:"ဤလုပ်ဆောင်ချက်အတွက် ခွင့်ပြုချက် မရှိပါ။"})[e.message]||"မရသေးပါ။ စာရင်းပြန်ဖွင့်ပြီး စစ်ပေးပါ။";finish(message.textContent,"error")}finally{panel.inert=false;busy=false}}
 function text(box,tag,value){const el=document.createElement(tag);el.textContent=value;box.append(el)}
 function render(){
 const box=$("taskCards");box.replaceChildren();
 $("workPeriodPanel").hidden=scope==="team";
 $("taskMemberWrap").hidden=$("taskRoleWrap").hidden=scope!=="team";
 const matched=data.tasks.filter(t=>(scope!=="team"||!roleFilter.value||taskRole(t)===roleFilter.value)&&(scope!=="team"||!memberFilter.value||t.assignee_id===memberFilter.value)&&(scope==="team"||t.assignee_id===data.self)&&(!linkedTaskId||t.id===linkedTaskId));
 if(!matched.length)text(box,"p","တာဝန် မရှိသေးပါ။");
 for(const t of matched)box.append(taskCard(t));
 }
 function taskCard(t){
 const card=document.createElement("article");card.className="entry";card.dataset.taskId=t.id;
 text(card,"h3",[t.project,t.title].filter(Boolean).join(" · "));text(card,"p",[t.person,t.position,labels[t.status],date(t)].filter(Boolean).join(" · "));
 if(t.deadline&&Date.parse(t.deadline)<Date.now()&&!["approved","cancelled"].includes(t.status))text(card,"strong","သတ်မှတ်ချိန် ကျော်နေပါပြီ");
 if(t.description)text(card,"p","တင်ပေးရန် — "+t.description);
 if(t.prerequisite)text(card,"p","ရှေ့အလုပ် — "+t.prerequisite+" · "+labels[t.prerequisite_status]);
 if(t.note && t.note!==t.description)text(card,"p",t.note);
 deadlineControls(card,t,data,body=>run(async()=>{const result=await call(body);try{await refresh()}catch{return "သိမ်းပြီးပါပြီ။ တာဝန်စာရင်းကို ပြန်ဖွင့်ကြည့်ပါ။"}return feedback(result)}));
 showHistory(card,t.events,call,run);
 const next=t.status==="submitted"&&admin?["approved","revision"]:t.assignee_id===data.self?(actions[t.status]||[]):[];
 const supplement=t.status==="submitted"&&t.assignee_id===data.self;
 if(supplement)next.push("submitted");
 let note;
 if(next.some(s=>["blocked","submitted","revision"].includes(s))){note=document.createElement("textarea");note.placeholder="အခက်အခဲ၊ တင်ပေးသောရလဒ် / ဖိုင်လင့်ခ်၊ သို့မဟုတ် ပြင်ရမည့်အချက်";note.maxLength=800;card.append(note)}
 const resultFiles=next.includes("submitted")?assetPicker(card,call,()=>({id:t.id,purpose:"submit"})):null;
 const operationId=crypto.randomUUID();
 for(const status of next){const btn=document.createElement("button");btn.type="button";btn.textContent=supplement&&status==="submitted"?"ဖိုင်ထပ်တင်မည်":verbs[status];btn.disabled=status==="in_progress"&&!!t.prerequisite_id&&t.prerequisite_status!=="approved";card.append(btn);
 btn.onclick=()=>run(async()=>{const value=note?.value.trim()||"";const assets=status==="submitted"?await resultFiles.collect(call,t.id,"submit"):[];if(supplement&&status==="submitted"&&!assets.length)return "ထပ်တင်မည့်ဖိုင်ကို အရင်ရွေးပါ။";if(["blocked","submitted","revision"].includes(status)&&!value&&!assets.length){note.focus();return "အကြောင်းအရာ ဖြည့်ပေးပါ။"}const result=await call({action:"transition",id:t.id,previous:t.status,next:status,note:value,operationId,assets,attachToSubmission:supplement&&status==="submitted"});try{await refresh()}catch{return "သိမ်းပြီးပါပြီ။ တာဝန်စာရင်းကို ပြန်ဖွင့်ကြည့်ပါ။"}return feedback(result)})}
 return card;
 }
 let checking=false;
 async function syncVisibleAssignments(){
  if(!loaded||busy||checking||document.hidden||$("taskList").hidden)return;
  const snapshot=data;
  const visible=[...$("taskCards").querySelectorAll("article")].filter(card=>snapshot.tasks.some(t=>t.id===card.dataset.taskId&&t.status==="assigned"));
  if(!visible.length)return;
  checking=true;
  try{
   const latest=await call({action:"tasks"});
   if(snapshot!==data||busy)return;
   for(const card of visible){
    const t=latest.tasks.find(item=>item.id===card.dataset.taskId);
    if(!card.isConnected||!t||t.status==="assigned")continue;
    const draft=card.querySelector(":scope > textarea")?.value;
    if(card.querySelector("form:not([hidden])")||card.contains(document.activeElement)&&document.activeElement.matches("input,textarea,select"))continue;
    const replacement=taskCard(t);
    if(draft&&replacement.querySelector(":scope > textarea"))replacement.querySelector(":scope > textarea").value=draft;
    card.replaceWith(replacement);
    data.tasks[data.tasks.findIndex(item=>item.id===t.id)]=t;
   }
  }catch{/* Retry on the next visible refresh. */}finally{checking=false}
 }
 document.addEventListener("visibilitychange",syncVisibleAssignments);
 window.addEventListener("focus",syncVisibleAssignments);
 setInterval(syncVisibleAssignments,30000);
 const feedback=r=>r.deliveryFailed?"သိမ်းပြီးပါပြီ။ သီးသန့်စာ ပို့မရသူရှိပါတယ်။ Bot မှာ Start နှိပ်ထားပေးပါ။":"သိမ်းပြီးပါပြီ။";
 function show(which){run(async()=>{scope=which;linkedTaskId="";await refresh();$("taskList").hidden=false;form.hidden=true;return "တာဝန်စာရင်း ဖွင့်ပြီးပါပြီ။"})}
 $("mineTasks").onclick=()=>show("mine");$("teamTasks").onclick=()=>show("team");
 const positionSelect=$("assigneePosition");
 const positionOf=person=>person.job_title?.trim()||"ရာထူး မသတ်မှတ်ရသေး";
 function fillPeople(previousPerson=""){
  const select=form.elements.person;
  select.replaceChildren(new Option("ရွေးပါ",""));
  select.disabled=!positionSelect.value;
  for(const person of data.people){
   if(positionOf(person)===positionSelect.value)select.add(new Option(person.display_name,person.id));
  }
  select.value=previousPerson;
  if(select.selectedIndex<0)select.selectedIndex=0;
 }
 positionSelect.onchange=()=>fillPeople();
 function fillPositions(){
  const previousPosition=positionSelect.value,previousPerson=form.elements.person.value;
  const positions=[...new Set(data.people.map(positionOf))].sort((a,b)=>a.localeCompare(b));
  positionSelect.replaceChildren(new Option("ရာထူး ရွေးပါ",""));
  for(const position of positions)positionSelect.add(new Option(position,position));
  positionSelect.value=positions.includes(previousPosition)?previousPosition:positions.length===1?positions[0]:"";
  fillPeople(previousPerson);
 }
 $("assignTask").onclick=()=>run(async()=>{await refresh();const f=form.elements;fillPositions();f.prerequisite.replaceChildren(new Option("မရှိပါ",""));data.tasks.filter(t=>t.status!=="cancelled").forEach(t=>f.prerequisite.add(new Option([t.project,t.title,t.person].filter(Boolean).join(" · "),t.id)));f.deadline.min=today;form.hidden=false;$("taskList").hidden=true;return "တာဝန်ပေးဖောင် အသင့်ဖြစ်ပါပြီ။ အချက်အလက် ဖြည့်ပေးပါ။"});
 const submit=form.querySelector('button[type="submit"]');
 const notice=document.createElement("p");
 notice.setAttribute("role","status");
 submit.before(notice);
 form.noValidate=true;
 form.onsubmit=async e=>{
  e.preventDefault();
  if(busy){notice.textContent="လုပ်ဆောင်နေပါတယ်။ ခဏစောင့်ပေးပါ။";return}
  const invalid=Array.from(form.elements).filter(el=>el.willValidate&&!el.validity.valid);
  if(invalid.length){
   const names=invalid.map(el=>el.labels?.[0]?.firstChild?.textContent?.trim()||el.getAttribute("aria-label")||"ဖိုင်လင့်ခ်");
   notice.textContent="ဖြည့်ရန် သို့မဟုတ် ပြင်ရန် — "+names.join("၊ ");
   message.textContent=notice.textContent;announce(notice.textContent,"error");invalid[0].focus();invalid[0].reportValidity();return;
  }
  const fields=Object.fromEntries(new FormData(form));
  submit.disabled=true;
  try{
   await run(async()=>{
    submit.textContent="စောင့်ပေးပါ…";notice.textContent="ပူးတွဲဖိုင်များ၏ ပို့စ်အတည်ပြုချက် စစ်နေပါတယ်…";
    if(Date.parse(fields.deadline+"T"+fields.deadlineTime+":00+06:30")<=Date.now())throw Error("pastDue");
    const assets=await assignedFiles.collect(call,requestId,"assign");
    notice.textContent="တာဝန် သိမ်းနေပါတယ်…";
    const r=await call({action:"assign",id:requestId,assets,...fields});
    requestId=crypto.randomUUID();assignedFiles.clear();form.reset();form.hidden=true;scope="team";$("taskList").hidden=false;
    try{await refresh()}catch{return "တာဝန် သိမ်းပြီးပါပြီ။ စာရင်းကို ပြန်ဖွင့်ကြည့်ပါ။"}
    return feedback(r);
   });
   if(form.hidden){notice.textContent="";message.scrollIntoView({block:"center"})}
   else{notice.textContent=message.textContent;notice.scrollIntoView({block:"center"})}
  }finally{submit.disabled=false;submit.textContent="တာဝန်ပေးမည်"}
 };
 return {fillPicker,async enable(isAdmin,day){admin=isAdmin;today=day;$("openShare").hidden=$("teamTasks").hidden=$("assignTask").hidden=!admin;if(!loaded){loaded=true;await refresh().then(()=>{const params=new URLSearchParams(location.search);
 if(params.get("view")==="team"&&admin){
  scope="team";render();$("taskList").hidden=false;
  requestAnimationFrame(()=>$("taskList").scrollIntoView({block:"start"}));
  return;
 }
 const id=params.get("task");const task=data.tasks.find(t=>t.id===id);if(task){scope=admin?"team":"mine";linkedTaskId=id;render();$("taskList").hidden=false;$("taskList").scrollIntoView()}}).catch(()=>{loaded=false;message.textContent="တာဝန်စာရင်း ပြန်ဖွင့်ပေးပါ။"})}$("taskPanel").hidden=false;return loaded}};
}
