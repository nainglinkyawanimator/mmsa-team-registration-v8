import {timePicker} from "./time12.js?v=1";
const choiceLabels={"အသစ်ဖန်တီးခြင်း": "New Animation", "ဆက်လုပ်ခြင်း": "Continue", "ပြန်ပြင်ခြင်း": "Revision", "အတို": "Short", "အရှည်": "Long", "အသစ်တည်းဖြတ်ခြင်း": "New Edit", "ဇာတ်ကောင်ပုံ": "Character", "နောက်ခံပုံ": "Background", "အသုံးအဆောင်ပုံ": "Prop", "အခြား": "Other", "ပုံကြမ်းဆွဲခြင်း": "Sketch", "မျဉ်းသတ်ခြင်း": "Line Art", "အရောင်ခြယ်ခြင်း": "Coloring"};
import {announce,waiting} from "./feedback.js?v=upload-3";
import {initTasks} from "./tasks.js?v=stories-1";
import {roles,progressLabels,tracksSeconds} from "./roles.js?layout=workflow-en-3";
const $=id=>document.getElementById(id);
const beginPicker=timePicker($("begin")),endPicker=timePicker($("end"));
const app=window.Telegram?.WebApp;
const api="https://cbkzfskoymwmcnekkcgl.supabase.co/functions/v1/mmsa-work-periods";
const errors={telegram:"bot chat မှ အလုပ်မှတ်တမ်းကို ပိတ်ပြီး ပြန်ဖွင့်ပါ။",member:"အဖွဲ့ဝင်စာရင်းသွင်းပြီး အကောင့်အသုံးပြုခွင့်ရရှိရန် လိုပါသည်။",denied:"ဤစာရင်းကြည့်ခွင့် မရှိပါ။",form:"လိုအပ်သော အကွက်များနှင့် ရက်စွဲကို ပြန်စစ်ပါ။",overlap:"အချိန်ပိုင်းနှစ်ခု ထပ်နေပါသည်။ စချိန်နှင့် ဆုံးချိန် ပြန်စစ်ပါ။",times:"ဆုံးချိန်သည် စချိန်ထက် နောက်ကျရပါမည်။",retry:"ချိတ်ဆက်၍ မရသေးပါ။ ပြန်ကြိုးစားပါ။",missing:"မှတ်တမ်းကို ပြန်ဖတ်ပေးပါ။"};
const number=n=>new Intl.NumberFormat("my-MM").format(n);
const local=d=>new Date(+new Date(d)+23400000).toISOString().slice(0,16);
const duration=s=>number(Math.floor(s/60))+" min "+number(s%60)+" sec";
const clock=d=>new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Yangon",hour:"numeric",minute:"2-digit",hour12:true}).format(new Date(d));
let state,mode,id,revision=0,saving=false;
function option(select,value,label){select.add(new Option(label,value))}
function paragraph(parent,text,tag="p"){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
async function call(body,onProgress){
 const control=new AbortController(),timer=setTimeout(()=>control.abort(),body.action==="archive_file"?130000:18000);
 try{const r=await fetch(body.action==="reminder"?api.replace("mmsa-work-periods","mmsa-task-reminders"):body.action==="share"?api.replace("mmsa-work-periods","mmsa-team-share"):api,{method:"POST",credentials:"omit",signal:control.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({initData:app.initData,...body})});
 if(onProgress && r.ok && r.headers.get("content-type")?.includes("application/x-ndjson")){
  const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();let buffer="",result;
  function parse(line){
   if(!line.trim())return;
   const item=JSON.parse(line);
   if(item.error)throw Error(item.error);
   if(item.url)result=item;
   else if(Number.isFinite(item.bytes))onProgress(item.bytes,item.total);
  }
  for(;;){const {done,value}=await reader.read();if(done)break;buffer+=value;const lines=buffer.split("\n");buffer=lines.pop();lines.forEach(parse)}
  parse(buffer);if(!result)throw Error("archiveUnknown");
  return result;
 }
 const data=await r.json().catch(()=>null);
 if(!r.ok&&data?.error==="alreadyAssigned")throw Object.assign(Error("alreadyAssigned"),{conflicts:data.conflicts});
 if(!r.ok)throw Error(data?.error||(r.status>=500?"retry":"response"));
 if(!data)throw Error("response");
 return data}catch(e){if(e.name==="AbortError")throw Error("timeout");if(e instanceof TypeError)throw Error("network");throw e}finally{clearTimeout(timer)}
}
document.addEventListener("invalid",event=>{
 const label=event.target.labels?.[0]?.firstChild?.textContent?.trim()||event.target.getAttribute("aria-label")||"အချက်အလက်";
 announce(label+" ကို ပြန်စစ်ပြီး ဖြည့်ပေးပါ။","error");
},true);
const taskUI=initTasks(call);
const minimize=$("minimize");
minimize.onclick=async()=>{
 if(minimize.disabled||!state?.admin)return;
 minimize.disabled=true;
 minimize.setAttribute("aria-busy","true");
 const finish=waiting("Minimizing…");
 try{
  const {ticket}=await call({action:"desktop_ticket",purpose:"assign",id:crypto.randomUUID()});
  const response=await fetch("http://127.0.0.1:18783/minimize",{
   method:"POST",credentials:"omit",redirect:"error",headers:{"X-MMSA-Ticket":ticket},
   signal:AbortSignal.timeout(14000)
  });
  if(response.status===409)return finish("MMSA Mini App window ကို ရှာမတွေ့ပါ။ Telegram Desktop မှာ ပြန်စမ်းပါ။","error");
  if(response.status===403)return finish("Desktop Manager နဲ့ Telegram မှာ တူညီတဲ့ Admin အကောင့် သုံးပါ။","error");
  if(!response.ok||!(await response.json()).minimized)throw Error("manager");
  finish();
 }catch{
  finish("Minimize မလုပ်နိုင်သေးပါ။ MMSA Desktop Manager အသစ်မှာ Upload ready ဖြစ်မဖြစ် စစ်ပါ။","error");
 }finally{
  minimize.disabled=false;
  minimize.removeAttribute("aria-busy");
 }
};
function workFields(){return roles[state.position]??[]}
function buildFields(){
 taskUI.fillPicker();
 $("specific").replaceChildren();
 for(const f of workFields()){
   const label=document.createElement("label");label.textContent=f.label+(f.optional?" (optional)":"");
   const input=document.createElement(f.choices?"select":"input");input.id="field-"+f.key;
   if(f.choices){option(input,"","Select an option");f.choices.forEach(v=>option(input,v,choiceLabels[v]??v))}else input.maxLength=160;
   label.append(input);$("specific").append(label);
 }
 $("previous").replaceChildren();option($("previous"),"","New Work");
 state.recent.forEach((v,i)=>option($("previous"),i,v.project+" · "+v.activity.slice(0,45)));
}
function availability(){
 const pos=mode==="finish"?state.open?.position:state.position;
 const kind=mode==="finish"?state.open?.details.kind:$("field-kind")?.value;
 $("production").hidden=!tracksSeconds(pos)||kind==="ပြန်ပြင်ခြင်း";
 $("finalDuration").hidden=pos!=="Video Editor"||$("progress").value!=="done";
}
function edit(next){
 mode=next;id=next==="finish"?state.open.id:crypto.randomUUID();
 $("editor").reset();buildFields();$("planning").hidden=next==="finish";$("manualTimes").hidden=next!=="manual";$("ending").hidden=next==="start";
 $("formTitle").textContent=next==="finish"?"Finish Session":next==="manual"?"Log Past Session":"New Session";
 $("save").textContent=next==="start"?"Start Now":next==="finish"?"Finish Now":"Save Work Log";
 if(next==="manual"){const stamp=local(Date.now());beginPicker.set(state.day+"T09:00");endPicker.set(state.day===stamp.slice(0,10)?stamp:state.day+"T17:00")}
 announce($("formTitle").textContent+" — အချက်အလက် ဖြည့်ပေးပါ။");availability();$("editor").hidden=false;$("editor").scrollIntoView({block:"nearest"});
}
const departments={"Animator":"Animation","Video Editor":"Video Editing","Script Writer":"Script Writing","Voice Actor":"Voice Actor","Character & Background Artist":"Character & Background Art","Team Manager":"Team Management","Founder":"Founder","Other":"Other"};
function hourSummary(box,from,until){
 const roster=state.roster??[];
 if(!roster.length)return;
 const totals=new Map();
 for(const w of state.periods){
   const t=totals.get(w.staff_id)??{ms:0,open:false};
   if(w.ended_at)t.ms+=Math.max(0,Math.min(+new Date(w.ended_at),until)-Math.max(+new Date(w.started_at),from));
   else t.open=true;
   totals.set(w.staff_id,t);
 }
 paragraph(box,"Daily Target · 7 Hours","h3");
 const hours=m=>number(Math.floor(m/60))+" hr "+number(m%60)+" min";
 for(const person of roster){
   const t=totals.get(person.id);
   const minutes=Math.floor((t?.ms??0)/60000);
   const remaining=Math.max(0,420-minutes);
   const item=document.createElement("div");item.className="entry";box.append(item);
   paragraph(item,person.display_name+" · "+(departments[person.position]||person.position||"Other"),"strong");
   const status=person.exempt==="leave"?"Approved Leave":person.exempt==="holiday"?"Day Off":!t?"No Work Log":remaining?"Below Target":"Target Met";
   paragraph(item,status+(t?.open?" · Open Session":""));
   paragraph(item,"Logged — "+hours(minutes)+(!person.exempt&&remaining?" · Remaining — "+hours(remaining):""));
 }
}
function report(){
 const box=$("report");box.replaceChildren();
 const team=state.admin && $("scope").value==="team";
 const groups=new Map();
 for(const w of state.periods){
   const key=team?JSON.stringify([w.position,w.staff_id]):w.staff_id;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(w);
 }
 const from=+new Date(state.day+"T00:00:00+06:30"),until=from+86400000;
 hourSummary(box,from,until);
 if(!groups.size){paragraph(box,"No work sessions for this date.");return}
 const lists=Array.from(groups.values());
 if(team)lists.sort((a,b)=>a[0].position.localeCompare(b[0].position));
 let department=null;
 for(const list of lists){
   if(team && department!==list[0].position){
     department=list[0].position;
     paragraph(box,"Department — "+(departments[department]||department),"h2");
   }
   paragraph(box,list[0].display_name,"h3");let total=0,produced=0;
   list.forEach((w,i)=>{
     const entry=document.createElement("div");entry.className="entry";box.append(entry);
     paragraph(entry,"Session "+number(i+1)+" · "+clock(w.started_at)+" – "+(w.ended_at?clock(w.ended_at):"In Progress"),"strong");
     paragraph(entry,w.project+" · "+w.activity);
     if(w.position==="Animator" && w.details.episode)paragraph(entry,"Episode / Title — "+w.details.episode);
     const labels=roles[w.position]??[];
     for(const f of labels){if(w.details[f.key])paragraph(entry,f.label+" — "+(f.choices?choiceLabels[w.details[f.key]]??w.details[f.key]:w.details[f.key]))}
     if(w.outcome)paragraph(entry,w.outcome+" · "+progressLabels[w.progress]);
     if(w.ended_at && tracksSeconds(w.position))paragraph(entry,"New Footage — "+duration(w.new_seconds));
     if(w.final_seconds!=null)paragraph(entry,"Final Video — "+duration(w.final_seconds));
     if(w.ended_at){total+=Math.max(0,Math.min(+new Date(w.ended_at),until)-Math.max(+new Date(w.started_at),from));
       if(+new Date(w.ended_at)>from && +new Date(w.ended_at)<=until)produced+=w.new_seconds;}
   });
   const minutes=Math.floor(total/60000);
   paragraph(box,"Total Hours — "+number(Math.floor(minutes/60))+" hr "+number(minutes%60)+" min");
   if(list.some(w=>tracksSeconds(w.position)))paragraph(box,"Total New Footage — "+duration(produced));
 }
}
async function load(note=""){
 const sequence=++revision;
 const finish=waiting(state?"Refreshing work log…":"Loading account and work log…");
 $("retry").disabled=true;
 let received=false;
 try{
 const query={action:"view",day:$("day").value||undefined,team:$("scope").value==="team"};
 let data;
 try{data=await call(query)}catch(e){
  if(!["network","timeout","retry"].includes(e.message)||navigator.onLine===false||sequence!==revision)throw e;
  finish.update("မှတ်တမ်းဖတ်မရသေးလို့ တစ်ကြိမ် ပြန်ချိတ်နေပါတယ်။ ခဏစောင့်ပေးပါ…");
  await new Promise(resolve=>setTimeout(resolve,750));
  if(sequence!==revision){finish();return}
  data=await call(query);
 }
 received=true;
 if(sequence!==revision){finish();return}
 state=data;
 minimize.hidden=!(data.admin&&/Windows/i.test(navigator.userAgent)&&app?.platform==="tdesktop");
 const tasksReady=await taskUI.enable(data.admin,data.today);if(sequence!==revision){finish();return}$("day").value=data.day;$("day").max=data.today;$("scopeWrap").hidden=!data.admin;
 $("live").textContent=data.open?"Finish Session":"Start Session";
 $("current").textContent=data.open?"In Progress — "+data.open.project+" · "+clock(data.open.started_at)+" မှ စတင်သည်။":"All times are in Myanmar Time.";
 $("workspace").hidden=false;$("retry").hidden=tasksReady;$("message").textContent=note;report();finish([note,tasksReady?"Ready. Choose an action.":"တာဝန်စာရင်း ဖတ်မရသေးပါ။ Refresh နှိပ်ပါ။"].filter(Boolean).join(" "),tasksReady?"ready":"error");
 }catch(e){if(sequence===revision){const reason=navigator.onLine===false?"အင်တာနက်လိုင်း ပြန်ချိတ်ပြီး «Refresh» ကို နှိပ်ပါ။":received?"မှတ်တမ်း ပြသရာမှာ အခက်အခဲရှိပါတယ်။ Mini App ကို ပိတ်ပြီး ပြန်ဖွင့်ပါ။":({timeout:"server မှ အဖြေစောင့်ချိန် ကျော်သွားပါတယ်။ «Refresh» ကို နှိပ်ပါ။",network:"app မှ server ဆီ ချိတ်မရသေးပါ။ လိုင်းစစ်ပြီး «Refresh» ကို နှိပ်ပါ။",retry:"server က မှတ်တမ်း ပြန်မပေးနိုင်သေးပါ။ ခဏနေ «Refresh» ကို နှိပ်ပါ။"})[e.message]||errors[e.message]||"မှတ်တမ်း ဖတ်မရသေးပါ။ Mini App ကို ပိတ်ပြီး ပြန်ဖွင့်ပါ။";
 $("message").textContent="";$("retry").hidden=false;finish([note,reason].filter(Boolean).join(" "),"error")}else finish()}finally{if(sequence===revision)$("retry").disabled=false}
}
$("previous").onchange=()=>{$("workTask").value="";const v=state.recent[$("previous").value];if(!v)return;$("project").value=v.project;$("activity").value=v.activity;for(const f of workFields())$("field-"+f.key).value=v.details[f.key]||"";availability()};
$("specific").onchange=availability;$("progress").onchange=availability;
for(const [k,v] of Object.entries(progressLabels))option($("progress"),k,v);
$("live").onclick=()=>{if(!saving)edit(state.open?"finish":"start")};$("manual").onclick=()=>{if(!saving)edit("manual")};$("cancel").onclick=()=>{$("editor").hidden=true;announce("form ပိတ်ပြီးပါပြီ။")};
$("scope").onchange=$("day").onchange=()=>{if(!saving){$("editor").hidden=true;load()}};
$("retry").onclick=()=>load();
$("editor").onsubmit=async e=>{
 e.preventDefault();if(saving)return;
 let finish;
 const body={action:mode,id},fail=()=>{throw Error("form")};
 try{
 if(mode!=="finish"){
   body.taskId=$("workTask").value||null;
   body.project=$("project").value.trim();body.activity=$("activity").value.trim();if(!body.project||!body.activity)fail();body.details={};
   for(const f of workFields()){const v=$("field-"+f.key).value.trim();if(!v&&!f.optional)fail();if(v)body.details[f.key]=v;}
 }
 if(mode==="manual"){body.start=$("begin").value;body.end=$("end").value;if(!body.start||!body.end||body.end<=body.start)throw Error("times")}
 if(mode!=="start"){
   body.outcome=$("outcome").value.trim();if(!body.outcome)fail();body.progress=$("progress").value;
   body.newSeconds=$("production").hidden?0:Number($("minutes").value)*60+Number($("seconds").value);
   if(!$("finalDuration").hidden){if(!$("fm").value&&!$("fs").value)fail();body.finalSeconds=Number($("fm").value)*60+Number($("fs").value);}
 }
 finish=waiting("Saving work log…");saving=true;$("fields").disabled=true;$("day").disabled=$("scope").disabled=true;
 await call(body);$("editor").hidden=true;if(body.start)$("day").value=body.start.slice(0,10);else $("day").value="";
 finish("Work log saved.");await load("Work log saved.");
 }catch(e){$("message").textContent=errors[e.message]||"သိမ်းပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ မှတ်တမ်းကို ပြန်စစ်ပေးပါ။";(finish||announce)($("message").textContent,"error");$("message").scrollIntoView({block:"nearest"})}
 finally{saving=false;$("fields").disabled=false;$("day").disabled=$("scope").disabled=false;}
};
if(app?.initData){
 $("launch").hidden=true;app.ready();app.expand();
 if(app.isVersionAtLeast?.("8.0") && typeof app.requestFullscreen==="function"){
   const screen=$("screen");
   function updateScreen(){
     screen.title=app.isFullscreen?"Exit Full Screen":"Full Screen";
     screen.setAttribute("aria-label",screen.title);
     screen.setAttribute("aria-pressed",String(!!app.isFullscreen));
   }
   function unavailable(){announce("မျက်နှာပြင်အပြည့် ဖွင့်၍မရပါ။","error");screen.hidden=true;$("message").textContent="ဤဝင်းဒိုးတွင် မျက်နှာပြင်အပြည့် ဖွင့်၍မရပါ။"}
   screen.hidden=false;updateScreen();
   screen.onclick=()=>{try{if(app.isFullscreen)app.exitFullscreen();else app.requestFullscreen()}catch{unavailable()}};
   app.onEvent("fullscreenChanged",()=>{updateScreen();announce("မျက်နှာပြင်အရွယ် ပြောင်းပြီးပါပြီ။")});app.onEvent("fullscreenFailed",unavailable);
 }
 load();
}else{$("launch").hidden=false;announce("Telegram မှာ ဖွင့်ရန် အောက်က link ကို နှိပ်ပါ။")}
