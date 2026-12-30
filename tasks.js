import {projectFiles} from "./project-files.js?v=zip-1";
import {taskLayout,fileNames,assignmentParts} from "./task-table.js?v=parts-1";
import {timePicker,localStamp} from "./time12.js?v=1";
import {announce,waiting} from "./feedback.js?v=upload-3";
import {setupShare} from "./share.js?v=server-1";
import {deadlineControls} from "./deadlines.js?v=upload-3";
import {assetPicker,showHistory} from "./task-files.js?v=zip-1";
import {addFolders} from "./add-folders.js?v=zip-1";
import {fileBrowser} from "./file-browser.js?v=server-1";
const labels={assigned:"Assigned",accepted:"Accepted",in_progress:"In Progress",blocked:"Blocked",submitted:"Pending Review",revision:"Changes Requested",approved:"Approved",cancelled:"Cancelled"};
const actions={assigned:["accepted","blocked"],accepted:["in_progress","blocked"],in_progress:["submitted","blocked"],blocked:["in_progress"],revision:["in_progress","blocked"]};
const verbs={accepted:"Accept",in_progress:"Start Task",blocked:"Request Help",submitted:"Submit for Review",approved:"Approve",revision:"Request Changes"};
const $=id=>document.getElementById(id);
function assignmentNote(task){
 // Older assignments copied the deliverable into the assignment event.
 const value=task.events?.find(event=>event.status==="assigned")?.note;
 return value && value!==task.description ? value : "";
}
function setupHistory(form,field,getTasks,getUser){
 const input=form.elements.namedItem(field);
 input.autocomplete="off";
 const panel=document.createElement("div"),heading=document.createElement("strong"),list=document.createElement("div");
 panel.className="taskHistory";
 panel.id="history-"+field;
 heading.textContent=({project:"Project",title:"Task Name",assignmentNote:"Note",description:"Deliverable"})[field]+" History";
 panel.append(heading,list);
 input.closest("label").after(panel);
 input.setAttribute("aria-controls",panel.id);
 const close=()=>{panel.hidden=true;input.setAttribute("aria-expanded","false")};
 close();
 const normalize=value=>value.trim().normalize().toLowerCase();
 const valueOf=task=>(field==="assignmentNote"?assignmentNote(task):task[field])?.trim()||"";
 let owner,state;
 function history(){
  const key="mmsa.history.v1."+getUser()+"."+field;
  if(owner!==key){
   owner=key;state={recent:[],hidden:[]};
   try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(saved?.recent)&&Array.isArray(saved.hidden))state=saved;
   }catch{}
  }
  return state;
 }
 function save(){
  try{localStorage.setItem(owner,JSON.stringify(state))}
  catch{announce("History changes will only last until this page closes.","error")}
 }
 function remember(){
  const name=input.value.trim();
  if(field!=="project"||!name||!getUser())return;
  const data=history();
  data.recent=[{name,at:Date.now()},...data.recent.filter(item=>normalize(item.name)!==normalize(name))].slice(0,100);
  save();
 }
 function show(){
  if(!getUser()||input.readOnly)return close();
  const query=normalize(input.value),data=history(),hidden=new Set(data.hidden);
  const tasks=getTasks(),seen=new Set();
  const items=tasks.filter(t=>!hidden.has(t.id)).map(t=>({name:valueOf(t),at:Date.parse(t.created_at)||0}));
  if(field==="project")items.push(...data.recent);
  items.sort((a,b)=>b.at-a.at);
  list.replaceChildren();
  for(const {name} of items){
   if(!name||name.length>input.maxLength)continue;
   const key=normalize(name);
   if(seen.has(key)||!key.includes(query))continue;
   seen.add(key);
   const row=document.createElement("div"),choice=document.createElement("button"),remove=document.createElement("button");
   row.className="historyRow";
   choice.type=remove.type="button";
   choice.textContent=name;
   choice.onclick=()=>{
    input.value=name;
    remember();
    input.focus({preventScroll:true});
    input.dispatchEvent(new Event("input",{bubbles:true}));
    close();
   };
   remove.className="historyRemove";
   remove.textContent="×";
   remove.title="Remove from history";
   remove.setAttribute("aria-label","Remove from history: "+name);
   remove.onclick=()=>{
    // Hide existing occurrences only. A future assignment can reuse the same name.
    for(const t of tasks)if(normalize(valueOf(t))===key)hidden.add(t.id);
    data.hidden=[...hidden];
    data.recent=data.recent.filter(item=>normalize(item.name)!==key);
    save();
    const next=row.nextElementSibling||row.previousElementSibling;
    row.remove();
    if(next)next.firstElementChild.focus({preventScroll:true});
    else{input.focus({preventScroll:true});close()}
   };
   row.append(choice,remove);list.append(row);
  }
  panel.hidden=!seen.size||(field==="project"&&seen.size===1&&seen.has(query));
  input.setAttribute("aria-expanded",String(!panel.hidden));
  list.scrollTop=0;
 }
 input.addEventListener("change",remember);
 input.addEventListener("focus",show);
 input.addEventListener("click",show);
 input.addEventListener("input",show);
 input.addEventListener("keydown",e=>{
  if(e.isComposing||panel.hidden)return;
  if(e.key==="Escape")close();
  if(e.key==="ArrowDown"&&!e.shiftKey&&!e.altKey&&input.selectionEnd===input.value.length){
   e.preventDefault();list.querySelector("button")?.focus();
  }
 });
 panel.addEventListener("keydown",e=>{
  if(e.key==="Escape"){input.focus();close()}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
   e.preventDefault();
   const row=e.target.closest(".historyRow");
   const next=e.key==="ArrowDown"?row.nextElementSibling:row.previousElementSibling;
   if(next)next.firstElementChild.focus();
   else if(e.key==="ArrowUp")input.focus();
  }
 });
 document.addEventListener("focusin",e=>{if(e.target!==input&&!panel.contains(e.target))close()});
 document.addEventListener("click",e=>{if(e.target!==input&&!e.composedPath().includes(panel))close()});
 form.addEventListener("reset",close);
}

import {reminderControl} from "./reminders.js?v=remind-1";
export function initTasks(call){
 let data={tasks:[],people:[]},admin=false,today="",scope="mine",busy=false,requestId=crypto.randomUUID(),loaded=false;
 setupShare(call);
 const form=$("taskForm"),message=$("taskMessage"),picker=$("workTask");
 timePicker(form.elements.deadlineTime);
 const ownHistory=()=>data.tasks.filter(t=>data.self && t.assigned_by===data.self);
 for(const field of ["project","title","description","assignmentNote"])setupHistory(form,field,ownHistory,()=>data.self);
 const filesPanel=$("assignmentFiles");
 const context=()=>({id:requestId,purpose:"assign"});
 const assignedFiles=assetPicker(filesPanel,call,context,true,{remaining:()=>25-shared.count()});
 const shared=projectFiles(form,call,context,()=>data,assignedFiles);
 addFolders(form,assignedFiles,shared,context,call,()=>data.tasks);
 function showAssignment(field){
  requestAnimationFrame(()=>{
   if(form.hidden)return;
   field.focus({preventScroll:true});
   const top=$("appStatus").getBoundingClientRect().bottom;
   window.scrollBy({top:field.closest("label").getBoundingClientRect().top-top-12,behavior:"instant"});
  });
 }
 function available(t){return t.assignee_id===data.self && !["approved","submitted","cancelled"].includes(t.status) && (!t.prerequisite_id||t.prerequisite_status==="approved")}
 function fillPicker(){const old=picker.value;picker.replaceChildren(new Option("None",""));for(const t of data.tasks.filter(available))picker.add(new Option([t.project,t.title].filter(Boolean).join(" · "),t.id));picker.value=old;if(picker.selectedIndex<0)picker.selectedIndex=0}
 picker.onchange=()=>{const t=data.tasks.find(t=>t.id===picker.value);if(t){$("previous").value="";$("project").value=t.project||t.title;$("activity").value=t.title}};
 function date(t){
  if(!t.deadline)return "";
  const local=new Date(Date.parse(t.deadline)+23400000).toISOString();
  return local.slice(17,19)==="59"?local.slice(0,10):localStamp(local)+" (Myanmar Time)";
 }
 const storyFilter=$("taskStory"),storyMembers=$("storyMembers");
 const roleFilter=$("taskRole"),memberFilter=$("taskMember");
 const taskRole=t=>t.position?.trim()||"Unspecified Role";
 function folderActions(task){
  if(!admin||!task.project||!/Windows/i.test(navigator.userAgent))return null;
  const group=document.createElement("div");group.className="folderActions";
  for(const kind of ["project","raw"]){
   if(kind==="raw"&&task.position?.trim().toLowerCase()!=="animator")continue;
   const button=document.createElement("button");button.type="button";button.className="folderLink";
   button.textContent=kind==="raw"?"RAW":"Open Folder";
   button.title=button.textContent+" · "+task.project;
   button.onclick=async()=>{
    const finish=waiting("Opening "+task.project+"…");
    for(const b of group.children)b.disabled=true;
    try{
     const {ticket}=await call({action:"desktop_ticket",id:task.id,purpose:"assign"});
     const response=await fetch("http://127.0.0.1:18783/open-folder?kind="+kind,{
      method:"POST",credentials:"omit",redirect:"error",headers:{"X-MMSA-Ticket":ticket},signal:AbortSignal.timeout(16000)});
     if(response.status===403)return finish("Use the same admin account in Telegram and Desktop Manager.","error");
     if(!response.ok)throw Error("manager");
     const {result}=await response.json();
     if(result==="opened")finish(task.project+" · "+(kind==="raw"?"RAW folder":"Project folder")+" opened.");
     else if(result==="sync")finish("Desktop Manager is syncing. Try again shortly.","error");
     else finish(task.project+" · Desktop Manager ရဲ့ Project Folder Manager မှာ Folder ချိတ်ထားတာ စစ်ပေးပါ။","error");
    }catch{
     finish("MMSA Desktop Manager ဗားရှင်းအသစ်ကို ဖွင့်ပြီး Upload ready ဖြစ်မှ ထပ်နှိပ်ပါ။","error");
    }finally{for(const b of group.children)b.disabled=false}
   };
   group.append(button);
  }
  return group;
 }
 const layout=taskLayout($("taskCards"),labels,date,folderActions);
 let linkedTaskId="";
 const preset=$("datePreset"),from=$("assignedFrom"),to=$("assignedTo");
 const myanmarDay=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Yangon",year:"numeric",month:"2-digit",day:"2-digit"});
 const assignedDay=t=>t.created_at?myanmarDay.format(new Date(t.created_at)):"";
 function dateRange(){
  const day=myanmarDay.format(new Date());
  const start=new Date(day+"T00:00:00Z");
  const iso=d=>d.toISOString().slice(0,10);
  switch(preset.value){
   case "today":return [day,day];
   case "week":{
    start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
    return [iso(start),iso(new Date(+start+6*86400000))];
   }
   case "month":return [day.slice(0,7)+"-01",iso(new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)))];
   case "custom":return [from.value,to.value||from.value];
   default:return null;
  }
 }
 const statusFilter=$("taskStatus");
 for(const [value,label] of Object.entries(labels))statusFilter.add(new Option(label,value));
 statusFilter.onchange=preset.onchange=from.onchange=to.onchange=()=>{linkedTaskId="";render()};
 const storyName=t=>(t.project||"").trim().normalize();
 const inStory=t=>!storyFilter.value||storyName(t)===storyFilter.value;
 function fillStories(){
  const previous=storyFilter.value;
  const recent=new Map();
  for(const t of data.tasks){
   const name=storyName(t);
   if(name)recent.set(name,Math.max(recent.get(name)||0,Date.parse(t.created_at)||0));
  }
  storyFilter.replaceChildren(new Option("All Projects",""));
  for(const [name] of [...recent].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"my")))
   storyFilter.add(new Option(name,name));
  if(recent.has(previous))storyFilter.value=previous;
 }
 function clearTaskFilters(){
  linkedTaskId="";roleFilter.value=memberFilter.value=statusFilter.value=preset.value=from.value=to.value="";
  fillRoleFilter();fillMemberFilter();
 }
 storyFilter.onchange=()=>{clearTaskFilters();render()};
 function showStoryMembers(team){
  storyMembers.replaceChildren();
  storyMembers.hidden=!team||!storyFilter.value;
  if(storyMembers.hidden)return;
  const roster=new Map();
  for(const t of data.tasks){
   if(!inStory(t))continue;
   const row=roster.get(t.assignee_id)||{name:t.person,active:0,parts:new Set()};
   if(t.status!=="cancelled"){
    row.active++;
    for(const part of assignmentParts(t))row.parts.add(part);
   }
   roster.set(t.assignee_id,row);
  }
  const count=[...roster.values()].filter(row=>row.active).length;
  text(storyMembers,"strong",count+(count===1?" assigned member":" assigned members"));
  for(const [id,row] of [...roster].sort((a,b)=>Number(!a[1].active)-Number(!b[1].active)||a[1].name.localeCompare(b[1].name))){
   const button=document.createElement("button");
   button.type="button";button.dataset.cancelled=String(!row.active);
   button.dataset.member=id;
   text(button,"span",row.name+(row.active?" · "+row.active+" "+(row.active===1?"task":"tasks"):" · Cancelled"));
   if(row.parts.size){
    const sorted=[...row.parts].sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));
    text(button,"b",sorted.join(", "));
   }
   button.setAttribute("aria-pressed",String(memberFilter.value===id));
   button.onclick=()=>{
    const selected=memberFilter.value===id;
    clearTaskFilters();
    if(!selected)memberFilter.value=id;
    render();
    [...storyMembers.querySelectorAll("button")].find(b=>b.dataset.member===id)?.focus({preventScroll:true});
   };
   storyMembers.append(button);
  }
 }
 function fillRoleFilter(){
  const previous=roleFilter.value;
  const roles=[...new Set([...(storyFilter.value?[]:data.people.map(positionOf)),...data.tasks.filter(inStory).map(taskRole)])].sort((a,b)=>a.localeCompare(b));
  roleFilter.replaceChildren(new Option("All Roles",""));
  for(const role of roles)roleFilter.add(new Option(role,role));
  if(roles.includes(previous))roleFilter.value=previous;
 }
 function fillMemberFilter(){
  const previous=memberFilter.value, names=new Map();
  if(!storyFilter.value)for(const p of data.people){
   if(!roleFilter.value||positionOf(p)===roleFilter.value)names.set(p.id,p.display_name);
  }
  for(const t of data.tasks){
   if(inStory(t)&&!names.has(t.assignee_id)&&(!roleFilter.value||taskRole(t)===roleFilter.value))names.set(t.assignee_id,t.person);
  }
  memberFilter.replaceChildren(new Option("All Members",""));
  for(const [id,name] of [...names].sort((a,b)=>a[1].localeCompare(b[1])))memberFilter.add(new Option(name,id));
  if(names.has(previous))memberFilter.value=previous;
 }
 roleFilter.onchange=()=>{linkedTaskId="";memberFilter.value="";fillMemberFilter();render()};
 memberFilter.onchange=()=>{linkedTaskId="";render()};
 async function refresh(){data=await call({action:"tasks"});fillStories();fillRoleFilter();fillMemberFilter();fillPicker();render()}
 async function run(fn,{topOnly=false}={}){if(busy)return;busy=true;const panel=$("taskPanel");panel.inert=true;
 const label=document.activeElement?.closest("button")?.textContent;
 const finish=waiting((label?label+" · ":"")+"Processing…");message.textContent="Please wait…";try{const result=await fn()||"Done.";message.textContent=topOnly||scope==="team"&&!$("taskList").hidden?"":result;finish(result)}catch(e){message.textContent=({revisionDeadline:"Choose a future revision date and time (Myanmar Time).",alreadyAssigned:"Already Assigned. Check Project Files.",fileRequired:"Attach a project file or HTTPS link first.",attachmentIncomplete:"file တင်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ file အောက်က အခြေအနေကို စစ်ပါ။ ပြန်တင်လိုမှ «Retry Upload» ကို နှိပ်ပါ။",category:"file အမျိုးအစားအမည်ကို စာလုံး ၆၀ အတွင်း ဖြည့်ပေးပါ။",startBot:"bot chat ကို ဖွင့်ပြီး Start နှိပ်ပါ။ ပြီးရင် file ယူရန် ပြန်နှိပ်ပါ။",copyFailed:"မူရင်း file ကို ပို့မရပါ။ တာဝန်ပေးသူထံ file ပြန်စစ်ခိုင်းပါ။",fileUnknown:"ပို့ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ bot chat ထဲ အရင်စစ်ပါ။",fileWait:"ခဏစောင့်ပြီးမှ file ယူရန် ပြန်နှိပ်ပါ။",desktopOffline:"MMSA Desktop Manager သို့မဟုတ် MMSA Upload ကို ဖွင့်ပေးပါ။",desktopAccount:"ကွန်ပျူတာ Telegram အကောင့်နှင့် အသုံးပြုခွင့် ပြန်စစ်ပေးပါ။",archiveUnknown:"Telegram ဆီ ပို့ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ channel ထဲတွင် file ရောက်ပါက စာ link ကို ကူးတွဲပေးပါ။",archiveBusy:"channel သို့ file ပို့နေပါသည်။ ခဏနေ ပြန်စမ်းပေးပါ။",archiveRejected:"channel သို့ file ပို့မရသေးပါ။ ပြန်ကြိုးစားပေးပါ။",pastDue:"နောက်ဆုံးတင်ရမည့် ရက်နှင့်အချိန်ကို ယခုအချိန်ထက် နောက်ကျအောင် ရွေးပေးပါ။",telegram:"Telegram ချိတ်ဆက်ချိန် ကုန်သွားပါပြီ။ ဖြည့်ထားသည့်စာကို ကူးထားပြီး Bot မှ form ပြန်ဖွင့်ပါ။",expired:"တောင်းဆိုထားသည့်အချိန် ကျော်သွားပါပြီ။ မူလအချိန်အတိုင်း ထားမည်ကို ရွေးပြီး အချိန်အသစ် ပြန်တောင်းနိုင်ပါတယ်။",fileSize:"ဖိုင်အရွယ်အစား ကန့်သတ်ချက် ကျော်နေပါတယ်။",upload:"file တင်ရာတွင် ပြဿနာရှိသည်။ ပြန်စမ်းပေးပါ။",waiting:"ရှေ့အလုပ် အတည်ပြုရန် စောင့်နေသည်။",changed:"အခြေအနေ ပြောင်းသွားပါပြီ။ စာရင်းပြန်ဖွင့်ပါ။",form:"အကွက်များကို ပြန်စစ်ပါ။",denied:"ဤလုပ်ဆောင်ချက်အတွက် ခွင့်ပြုချက် မရှိပါ။"})[e.message]||"မရသေးပါ။ စာရင်းပြန်ဖွင့်ပြီး စစ်ပေးပါ။";finish(message.textContent,"error")}finally{panel.inert=false;busy=false}}
 function text(box,tag,value){const el=document.createElement(tag);el.textContent=value;box.append(el)}
 $("resetTasks").onclick=()=>{
  storyFilter.value="";clearTaskFilters();render();
 };
 function render(){
 const box=$("taskCards");box.replaceChildren();
 $("workPeriodPanel").hidden=scope==="team";
 $("taskMemberWrap").hidden=$("taskRoleWrap").hidden=scope!=="team";
 const team=scope==="team";
 $("taskStoryWrap").hidden=!team;showStoryMembers(team);
 $("assignedDates").hidden=!team;
 $("customDates").hidden=preset.value!=="custom";
 const range=team?dateRange():null;
 const result=$("dateResult");
 result.textContent="";$("pendingCount").textContent="";
 if(range&&(!range[0]||range[1]<range[0])){
  result.textContent=!range[0]?"Choose From for one day. Add To for a date range.":"To must be on or after From.";
  return;
 }
 const matched=data.tasks.filter(t=>{
  if(linkedTaskId && t.id!==linkedTaskId)return false;
  if(!team)return t.assignee_id===data.self;
  if(!inStory(t))return false;
  if(roleFilter.value && taskRole(t)!==roleFilter.value)return false;
  if(memberFilter.value && t.assignee_id!==memberFilter.value)return false;
  if(statusFilter.value && t.status!==statusFilter.value)return false;
  if(!range)return true;
  const day=assignedDay(t);
  return day>=range[0]&&day<=range[1];
 });
 if(team)result.textContent=(range?[...new Set(range)].join(" – ")+" · ":"")+matched.length+(matched.length===1?" task":" tasks");
 if(!matched.length)text(box,"p","No matching tasks.");
 if(team&&matched.length)$("pendingCount").textContent=matched.filter(t=>t.status==="submitted").length+" Pending Review";
 layout.layout(matched.map(t=>{
  const card=taskCard(t);
  layout.remember(card,t,admin&&t.status==="submitted",linkedTaskId===t.id);
  return card;
 }));
 }
 function taskCard(t){
 const entry=document.createElement("article");entry.className="entry";entry.dataset.taskId=t.id;
 const team=admin&&scope==="team";
 function column(cls,title){
  if(!team)return entry;
  const part=document.createElement("div");part.className=cls;
  text(part,"h4",title);entry.append(part);return part;
 }
 if(team)entry.classList.add("teamDetail");
 let card=column("taskInfo","Task Details");
 const history=column("taskHistoryFiles","Files & History");
 const controls=column("taskActions","Actions");
 text(card,"h3",[t.project,t.title].filter(Boolean).join(" · "));text(card,"p",[t.person,t.position,labels[t.status],date(t)&&((t.events||[]).some(e=>e.status==="revision")?"Revision Deadline · ":"Due ")+date(t)].filter(Boolean).join(" · "));
 if(scope==="team"&&t.created_at)text(card,"small","Assigned "+assignedDay(t));
 if(t.deadline&&Date.parse(t.deadline)<Date.now()&&!["approved","cancelled"].includes(t.status))text(card,"strong","Overdue");
 const sources=(t.events||[]).filter(e=>e.status==="assigned").flatMap(e=>e.assets||[]);
 const names=fileNames(t);
 if(names.length)text(history,"p",(names.length===1?"Project File — ":"Project Files — ")+names.join(", "));
 else if(sources.length)text(history,"p","Project File — Name unavailable");
 if(t.description)text(card,"p","Deliverable — "+t.description);
 const instructions=assignmentNote(t);
 if(instructions){
  const line=document.createElement("p");
  line.style.whiteSpace="pre-wrap";
  line.textContent="Note — "+instructions;
  card.append(line);
 }
 if(t.prerequisite)text(card,"p","Prerequisite — "+t.prerequisite+" · "+labels[t.prerequisite_status]);
 const revision=[...(t.events||[])].reverse().find(e=>e.status==="revision");
 const revising=!!revision&&["revision","in_progress","blocked"].includes(t.status);
 if(revising){
  const summary=document.createElement("div");summary.className="revisionSummary";
  text(summary,"strong","Revise · "+(revision.assets?.length?revision.assets.map(a=>a.name).join(", "):"All Files"));
  text(summary,"p",revision.note);card.append(summary);
 }
 if(t.status==="approved"){
  const info=t.approval;
  const manual=info?.manual??(t.note==="Manual Approval");
  const event=[...(t.events||[])].reverse().find(e=>e.status==="approved");
  const versions=(t.events||[]).filter(e=>e.status==="submitted").length;
  const at=event?.at?localStamp(new Date(Date.parse(event.at)+23400000).toISOString()):"";
  text(card,"p",[manual?"Manual Approval":"Approved",!manual&&versions?"V"+versions:"",at].filter(Boolean).join(" · "));
  if(admin&&info){
   const state=value=>({sending:"Sending",queued:"Queued",sent:"Sent",failed:"Failed",unknown:"Unconfirmed"})[value]||"Not recorded";
   text(card,"p","Group · "+state(info.group)+"  /  Private Chat · "+state(info.private));
   if(["queued","sending"].includes(info.group)||info.private==="sending"){
    const button=document.createElement("button");button.type="button";button.textContent="Refresh Delivery Status";
    button.onclick=()=>run(async()=>{await refresh();return "Delivery status updated."});card.append(button);
   }
  }
 }else if(t.status==="cancelled"&&t.note)text(card,"p","Cancellation Reason — "+t.note);
 else if(t.note && (!revising||t.note!==revision.note) && t.note!==t.description && t.note!==instructions)text(card,"p",t.note);
 card=controls;
 deadlineControls(card,t,data,body=>run(async()=>{const result=await call(body);try{await refresh()}catch{return "Saved. တာဝန်စာရင်းကို ပြန်ဖွင့်ကြည့်ပါ။"}return feedback(result)}));
 showHistory(history,t.events,call,run);
 if(team&&history.childElementCount===1)text(history,"small","No files attached.");
 if(admin&&!team)reminderControl(card,t,call);
 if(linkedTaskId===t.id&&t.status==="approved"){
  const details=[...history.querySelectorAll("details")].filter(el=>el.querySelector("summary")?.textContent.startsWith("Submission"));
  if(details.length)details[details.length-1].open=true;
 }
 const next=t.status==="submitted"&&admin?["approved","revision"]:t.assignee_id===data.self?(actions[t.status]||[]):[];
 const supplement=t.status==="submitted"&&t.assignee_id===data.self;
 if(supplement)next.push("submitted");
 let scopePicker,revisionPanel;
 if(next.includes("revision")){
  const toggle=document.createElement("button");
  toggle.type="button";toggle.className="revisionToggle";toggle.textContent="Request Changes";toggle.setAttribute("aria-label","Request Changes");
  revisionPanel=document.createElement("div");revisionPanel.className="revisionPanel";
  revisionPanel.id="changes-"+t.id;revisionPanel.hidden=true;
  toggle.setAttribute("aria-controls",revisionPanel.id);
  toggle.setAttribute("aria-expanded","false");
  toggle.onclick=()=>{
   revisionPanel.hidden=!revisionPanel.hidden;
   toggle.setAttribute("aria-expanded",String(!revisionPanel.hidden));
  };
  card.append(toggle,revisionPanel);
 }
 if(next.includes("revision")&&sources.length){
  const field=document.createElement("fieldset");field.className="revisionScope";
  text(field,"legend","Request Changes · Files to revise");
  function box(label){
   const line=document.createElement("label"),input=document.createElement("input");
   input.type="checkbox";line.append(input,document.createTextNode(label));field.append(line);return input;
  }
  const all=sources.length>1?box("All Files"):null;
  const choices=sources.map((a,i)=>box(a.name||"File "+(i+1)));
  if(all){
   all.onchange=()=>choices.forEach(c=>c.checked=all.checked);
   for(const c of choices)c.onchange=()=>{all.checked=choices.every(x=>x.checked);all.indeterminate=!all.checked&&choices.some(x=>x.checked)};
  }else choices[0].checked=true;
  scopePicker=()=>choices.flatMap((c,i)=>c.checked?[i]:[]);
  revisionPanel.append(field);
 }
 let revisionDate,revisionTime,duePanel,revisionPicker;
 if(next.includes("revision")){
  const context=()=>({id:t.id,purpose:"assign"});
  revisionPicker=assetPicker(revisionPanel,call,context,true,{revision:true});
  const field=revisionPanel.lastElementChild;
  field.className="revisionAttachments";
  const hint=document.createElement("small");
  hint.textContent="For a new .ctProject, use Add File. Browse File Server requires Desktop Manager.";
  field.append(hint);
  fileBrowser({field,call,context,project:()=>t.project||t.title,capacity:()=>25-revisionPicker.count(),
   existing:revisionPicker.sharedAssets,insert:items=>revisionPicker.appendSaved(items)});
  duePanel=document.createElement("fieldset");duePanel.className="revisionDue";
  text(duePanel,"legend","Revision Deadline · Myanmar Time");
  function dueField(title,type){
   const label=document.createElement("label");label.textContent=title;
   const input=document.createElement("input");input.type=type;input.required=true;
   label.append(input);duePanel.append(label);return input;
  }
  revisionDate=dueField("Due Date","date");revisionDate.min=today;
  revisionTime=dueField("Due Time","time");timePicker(revisionTime);
  text(duePanel,"small","Required for Request Changes only.");
  revisionPanel.append(duePanel);
 }
 let note;
 if(next.some(s=>["blocked","submitted","revision"].includes(s))){note=document.createElement("textarea");note.placeholder=next.includes("revision")?"Revision note · What needs to change?":"Describe the issue, add a file link, or leave review notes";note.maxLength=800;(revisionPanel||card).append(note)}
 const resultFiles=next.includes("submitted")?assetPicker(card,call,()=>({id:t.id,purpose:"submit"})):null;
 const operationId=crypto.randomUUID();
 function approvalField(container){
  const field=document.createElement("label");field.textContent="Approval Note (optional)";
  const input=document.createElement("textarea");input.maxLength=800;input.placeholder="Private feedback for the assignee";field.append(input);container.append(field);return input;
 }
 const approvalInput=next.includes("approved")?approvalField(card):null;
 if(approvalInput){
  card.querySelector(".revisionToggle").before(approvalInput.parentElement);
 }
 for(const status of next){const btn=document.createElement("button");btn.type="button";btn.textContent=t.status==="revision"&&status==="in_progress"?"Start Revision":supplement&&status==="submitted"?"Add to Submission":verbs[status];btn.disabled=status==="in_progress"&&!!t.prerequisite_id&&t.prerequisite_status!=="approved";if(status==="approved"){
   btn.className="approveAction";approvalInput.parentElement.after(btn);
  }else if(status==="revision"){
   btn.textContent="Send Revision Request";revisionPanel.append(btn);
  }else card.append(btn);
 btn.onclick=()=>run(async()=>{
  const revisionFiles=status==="revision"?scopePicker?.():undefined;
  if(revisionFiles&&!revisionFiles.length){card.querySelector(".revisionScope input").focus();return "Select a project file or All Files to revise."}
  let revisionDeadline,revisionAttachments;
  if(status==="revision"){
   const invalid=duePanel.querySelector(":invalid");
   if(invalid){duePanel.scrollIntoView({block:"center"});return "Select the revision date, hour, minute and AM/PM."}
   revisionDeadline=revisionDate.value+"T"+revisionTime.value;
   const due=Date.parse(revisionDeadline+":00+06:30");
   if(!Number.isFinite(due)||due<=Date.now()){duePanel.scrollIntoView({block:"center"});throw Error("revisionDeadline")}
   if(revisionPicker.count()&&!revisionPicker.ready())return "Finish uploading, check HTTPS links or remove incomplete attachments.";
   revisionAttachments=await revisionPicker.collect(call,t.id,"assign",true);
  }
  const reviewEvent=(status==="revision"||status==="approved")?[...(t.events||[])].reverse().find(e=>e.status==="submitted")?.id:t.status==="revision"&&status==="in_progress"?revision?.id:undefined;
  const value=note?.value.trim()||"";const assets=status==="submitted"?await resultFiles.collect(call,t.id,"submit"):[];if(supplement&&status==="submitted"&&!assets.length)return "ထပ်တင်မည့် file ကို အရင်ရွေးပါ။";if(["blocked","submitted","revision"].includes(status)&&!value&&!assets.length){note.focus();return "အကြောင်းအရာ ဖြည့်ပေးပါ။"}const result=await call({action:"transition",id:t.id,previous:t.status,next:status,approvalNote:status==="approved"?approvalInput.value.trim():undefined,revisionDeadline,revisionFiles,revisionAttachments,reviewEvent,note:value,operationId,assets,attachToSubmission:supplement&&status==="submitted"});try{await refresh()}catch{return "Saved. တာဝန်စာရင်းကို ပြန်ဖွင့်ကြည့်ပါ။"}return feedback(result)})}
 if(team)reminderControl(card,t,call);
 if(admin&&["accepted","in_progress","submitted","revision"].includes(t.status)){
  const open=document.createElement("button");
  open.type="button";open.className="manualApprove";open.textContent="Manual Approve";
  const approvalId=crypto.randomUUID();
  open.onclick=()=>{
   const dialog=document.createElement("dialog");
   dialog.className="manualDialog";
   dialog.setAttribute("aria-label","Manual Approval");
   dialog.innerHTML='<h3>Approve this task?</h3><p></p><p></p><p>App ထဲမှာ File မတင်ထားလည်း အလုပ်ပြီးဆုံးကြောင်း အတည်ပြုပါမယ်။ Group နဲ့ သက်ဆိုင်သူရဲ့ Private Chat ကို အသိပေးပါမယ်။</p><div class="row"><button type="button" autofocus>Go Back</button><button type="button">Confirm Approve</button></div>';
   const [title,member]=dialog.querySelectorAll("p");
   title.textContent=[t.project,t.title].filter(Boolean).join(" · ");
   member.textContent=[t.person,t.position,labels[t.status]].filter(Boolean).join(" · ");
   const reasonInput=approvalField(dialog);
   reasonInput.value=approvalInput?.value||"";
   dialog.append(dialog.querySelector(".row"));
   const [back,confirm]=dialog.querySelectorAll("button");
   back.onclick=()=>dialog.close();
   dialog.onclose=()=>dialog.remove();
   confirm.onclick=()=>{
    confirm.disabled=true;dialog.close();
    run(async()=>{
     const result=await call({action:"transition",id:t.id,previous:t.status,next:"approved",manualApprove:true,approvalNote:reasonInput.value.trim(),confirmApprove:true,operationId:approvalId});
     const saved=result.deliveryFailed?"Approved. Private notification failed.":"Task approved manually.";
     try{await refresh()}catch{return saved+" Refresh the task list."}
     return saved;
    });
   };
   document.body.append(dialog);dialog.showModal();
  };
  card.append(open);
 }
 if(admin&&["assigned","accepted","in_progress","blocked","submitted","revision"].includes(t.status)){
  const open=document.createElement("button");
  open.type="button";open.className="cancelAction";open.textContent="Cancel Task";
  const dialog=document.createElement("form");
  dialog.className="cancelForm";dialog.hidden=true;
  dialog.innerHTML='<strong>Cancel this task?</strong><p></p><label>Cancellation Reason<textarea required maxlength="800"></textarea></label><p>အကြောင်းရင်းကို Group နဲ့ သက်ဆိုင်သူရဲ့ Private Chat မှာ ပို့ပါမယ်။</p><div class="row"><button type="button">Keep Task</button><button type="submit">Confirm Cancel</button></div>';
  dialog.querySelector("p").textContent=[t.project,t.title,t.person].filter(Boolean).join(" · ");
  const reason=dialog.querySelector("textarea");
  const cancelId=crypto.randomUUID();
  open.onclick=()=>{open.hidden=true;dialog.hidden=false;reason.focus()};
  dialog.querySelector("button").onclick=()=>{dialog.hidden=true;open.hidden=false;open.focus()};
  reason.oninput=()=>reason.setCustomValidity("");
  dialog.onsubmit=e=>{
   e.preventDefault();
   const note=reason.value.trim();
   if(!note){reason.setCustomValidity("Enter a reason.");reason.reportValidity();return}
   run(async()=>{
    const result=await call({action:"transition",id:t.id,previous:t.status,next:"cancelled",operationId:cancelId,confirmCancel:true,note});
    dialog.hidden=true;
    const saved=result.deliveryFailed?"Task cancelled. Private message failed.":"Task cancelled.";
    try{await refresh()}catch{return saved+" Refresh the task list."}
    return saved;
   });
  };
  card.append(open,dialog);
 }
 return entry;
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
    const draft=card.querySelector(":scope > textarea, .taskActions > textarea")?.value;
    if(card.querySelector("form:not([hidden])")||card.contains(document.activeElement)&&document.activeElement.matches("input,textarea,select"))continue;
    const replacement=taskCard(t);
    const nextDraft=replacement.querySelector(":scope > textarea, .taskActions > textarea");
    if(draft&&nextDraft)nextDraft.value=draft;
    layout.replace(card,replacement,t,admin&&t.status==="submitted");
    data.tasks[data.tasks.findIndex(item=>item.id===t.id)]=t;
   }
  }catch{/* Retry on the next visible refresh. */}finally{checking=false}
 }
 document.addEventListener("visibilitychange",syncVisibleAssignments);
 window.addEventListener("focus",syncVisibleAssignments);
 setInterval(syncVisibleAssignments,30000);
 const feedback=r=>r.deliveryFailed?"Saved. သီးသန့်စာ ပို့မရသူရှိပါတယ်။ Bot မှာ Start နှိပ်ထားပေးပါ။":"Saved.";
 function show(which){run(async()=>{scope=which;linkedTaskId="";await refresh();$("taskList").hidden=false;form.hidden=true;return "Task list loaded."})}
 $("mineTasks").onclick=()=>show("mine");$("teamTasks").onclick=()=>show("team");
 const positionSelect=$("assigneePosition");
 const positionOf=person=>person.job_title?.trim()||"Unspecified Role";
 function fillPeople(previousPerson=""){
  const select=form.elements.person;
  select.replaceChildren(new Option("Select a member",""));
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
  positionSelect.replaceChildren(new Option("Select a role",""));
  for(const position of positions)positionSelect.add(new Option(position,position));
  positionSelect.value=positions.includes(previousPosition)?previousPosition:positions.length===1?positions[0]:"";
  fillPeople(previousPerson);
 }
 $("assignTask").onclick=()=>run(async()=>{await refresh();const f=form.elements;fillPositions();shared.load();f.deadline.min=today;form.hidden=false;$("taskList").hidden=true;showAssignment(f.project);return "Enter Project and select the assignee, then add files."},{topOnly:true});
 const submit=$("assignFinish");
 const nextButton=$("assignNext");
 const requirement=document.createElement("p");
 requirement.id="fileRequirement";
 requirement.setAttribute("role","status");
 submit.setAttribute("aria-describedby",requirement.id);
 nextButton.before(requirement);
 filesPanel.querySelector("legend").textContent="Individual Project Files";
 let assigning=false;
 function checkFiles(){
  const count=shared.count()+assignedFiles.count();
  const ready=count>0&&count<=25&&(!shared.count()||shared.ready())&&(!assignedFiles.count()||assignedFiles.ready());
  nextButton.disabled=submit.disabled=assigning||!ready;
  requirement.textContent=ready?"":count>25?"Remove files to stay within 25 attachments.":!count?"Add a shared or individual file or HTTPS link.":"Finish uploads and check links. Put .ctProject files in Individual Project Files.";
  requirement.hidden=ready;
  return ready;
 }
 form.addEventListener("attachmentschange",checkFiles);
 checkFiles();
 const notice=document.createElement("p");
 notice.setAttribute("role","status");
 nextButton.before(notice);
 form.noValidate=true;
 form.onsubmit=async e=>{
  e.preventDefault();
  if(busy){notice.textContent="လုပ်ဆောင်နေပါတယ်။ ခဏစောင့်ပေးပါ။";return}
  if(!checkFiles()){announce(requirement.textContent,"error");return}
  const invalid=Array.from(form.elements).filter(el=>el.willValidate&&!el.validity.valid);
  if(invalid.length){
   const names=invalid.map(el=>el.labels?.[0]?.firstChild?.textContent?.trim()||el.getAttribute("aria-label")||"file link");
   notice.textContent="ဖြည့်ရန် သို့မဟုတ် ပြင်ရန် — "+names.join("၊ ");
   message.textContent=notice.textContent;announce(notice.textContent,"error");invalid[0].focus();invalid[0].reportValidity();return;
  }
  const fields=Object.fromEntries(new FormData(form));
  const again=e.submitter===nextButton;
  const pressed=again?nextButton:submit;
  const original=pressed.textContent;
  const assignee=form.elements.person.selectedOptions[0].textContent;
  let continued=false;
  assigning=true;checkFiles();
  try{
   await run(async()=>{
    pressed.textContent="Please wait…";notice.textContent="Verifying attachments…";
    if(Date.parse(fields.deadline+"T"+fields.deadlineTime+":00+06:30")<=Date.now())throw Error("pastDue");
    const assets=await assignedFiles.collect(call,requestId,"assign");
    assets.push(...shared.forTask(fields.project));
    if(!assets.length)throw Error("fileRequired");
    notice.textContent="Saving task…";
    const r=await call({action:"assign",id:requestId,assets,...fields}).catch(err=>{
     if(err.conflicts){assignedFiles.showConflicts(err.conflicts);notice.textContent="Already Assigned. Check Project Files."}
     throw err;
    });
    shared.committed(requestId);requestId=crypto.randomUUID();assignedFiles.clear();
    if(again){
     form.elements.person.value="";
     continued=true;
     const summary=assignee+" · "+feedback(r);
     try{await refresh();fillPositions()}catch{return summary+" Refresh to update the task list."}
     return summary+" Choose the next assignee and file.";
    }
    if(storyFilter.value){storyFilter.value="";clearTaskFilters()}
    form.reset();shared.load();form.hidden=true;scope="team";$("taskList").hidden=false;
    try{await refresh()}catch{return "Task saved. စာရင်းကို ပြန်ဖွင့်ကြည့်ပါ။"}
    return feedback(r);
   },{topOnly:again});
   if(continued){
    notice.textContent="";
    showAssignment(form.elements.person);
   }else if(form.hidden){notice.textContent="";message.scrollIntoView({block:"center"})}
   else{notice.textContent=message.textContent;notice.scrollIntoView({block:"center"})}
  }finally{assigning=false;checkFiles();pressed.textContent=original}
 };
 return {fillPicker,async enable(isAdmin,day){admin=isAdmin;today=day;$("mineTasks").hidden=admin;$("openShare").hidden=$("teamTasks").hidden=$("assignTask").hidden=!admin;if(!loaded){loaded=true;await refresh().then(()=>{const params=new URLSearchParams(location.search);
 if(params.get("view")==="next"){
  const due=t=>t.deadline?Date.parse(t.deadline):Infinity;
  const upcoming=data.tasks.filter(t=>available(t)&&t.status!=="blocked").sort((a,b)=>due(a)-due(b)||Date.parse(a.created_at)-Date.parse(b.created_at))[0];
  scope="mine";linkedTaskId=upcoming?.id||"empty";render();
  if(!upcoming)$("taskCards").textContent="No actionable tasks right now.";
  $("taskList").hidden=false;requestAnimationFrame(()=>$("taskList").scrollIntoView({block:"start"}));return;
 }
 if(params.get("view")==="team"&&admin){
  scope="team";render();$("taskList").hidden=false;
  requestAnimationFrame(()=>$("taskList").scrollIntoView({block:"start"}));
  return;
 }
 const id=params.get("task");const task=data.tasks.find(t=>t.id===id);if(task){scope=admin?"team":"mine";linkedTaskId=id;render();$("taskList").hidden=false;$("taskList").scrollIntoView()}}).catch(()=>{loaded=false;message.textContent="တာဝန်စာရင်း ပြန်ဖွင့်ပေးပါ။"})}$("taskPanel").hidden=false;return loaded}};
}
