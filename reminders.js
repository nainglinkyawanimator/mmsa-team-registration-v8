const defaultText="အလုပ်ပြီးစီးမှု အခြေအနေနဲ့ ပြီးမယ့်အချိန်ကို ပြန်ပြောပေးပါဦး။ ကျေးဇူးပါ။";
const audience='<option value="private">Private</option><option value="group">Group</option><option value="both">Both</option>';
const stamp=value=>new Date(value).toLocaleString("en-GB",{timeZone:"Asia/Yangon",dateStyle:"medium",timeStyle:"short"});
export function reminderControl(card,t,call){
 const button=document.createElement("button");
 button.type="button";
 button.textContent=["approved","cancelled","submitted"].includes(t.status)?"Reminder History":t.position==="Animator"?"Remind Animator":"Remind Member";
 card.append(button);
 button.onclick=async()=>{
  const d=document.createElement("dialog");
  d.className="reminderDialog";d.setAttribute("aria-label","Task reminders");
  d.innerHTML=`<header><strong>Task reminders</strong><button type="button">Close</button></header>
  <p class="heading"></p><p role="status">Loading…</p>
  <section hidden>
   <label>Send to<select id="remTo">${audience}</select></label>
   <label>Custom Message<textarea maxlength="800" rows="3"></textarea></label>
   <small>Preview · <span></span></small><p class="preview"></p>
   <button type="button" id="remSend">Send Reminder</button>
   <details id="remAuto"><summary>Auto Reminder</summary>
    <small>Saving replaces the default overdue group alert for this task. Choose both times Off to stop automatic alerts.</small>
    <label>Send to<select id="autoTo">${audience}</select></label>
    <label>Before deadline<select id="pre"><option value="0">Off</option><option value="1">1 hour before</option></select></label>
    <label>After deadline<select id="hours"><option value="0">Off</option>${[1,3,6,12,24].map(h=>'<option value="'+h+'">'+h+' hour'+(h===1?'':'s')+' after</option>').join("")}</select></label>
    <label>Auto message<textarea maxlength="800" rows="3"></textarea></label>
    <small>Once per selected time and deadline. Sundays and holidays excluded. If already due, the next check can send immediately.</small>
    <button type="button" id="remSave">Save Auto Reminder</button>
   </details>
  </section>
  <details id="remHistory"><summary>Reminder History</summary><small>Myanmar Time · Latest 100 deliveries</small><div></div></details>`;
  document.body.append(d);
  const $=s=>d.querySelector(s),status=$("[role=status]"),manual=$("textarea"),auto=$("#remAuto textarea"),send=$("#remSend"),save=$("#remSave");
  const request=(mode,data={})=>call({action:"reminder",mode,id:t.id,...data});
  $("header button").onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();
  function history(items){
   $("#remHistory summary").textContent="Reminder History · "+(items[0]?.total||0);
   const list=$("#remHistory div");list.replaceChildren();
   for(const item of items){
    const line=document.createElement("p");
    line.textContent=stamp(item.created_at)+" · "+item.channel+" · "+item.state+"\n"+item.kind+" · "+item.actor+"\n"+item.message;
    list.append(line);
   }
  }
  function saved(cfg){
   $("#remAuto summary").textContent="Auto Reminder · "+(!cfg?"Default group alert":cfg.pre||cfg.hours?"On · "+cfg.audience:"Off");
  }
  try{
   const {settings:cfg,active,title,group,deadline,person,history:items}=await request("history");
   $(".heading").textContent=title;history(items);status.textContent="";
   if(!active){$("#remHistory").open=true;return}
   $("section").hidden=false;
   if(!group)for(const el of d.querySelectorAll("#remTo,#autoTo")){el.options[1].disabled=el.options[2].disabled=true}
   manual.value=defaultText;auto.value=cfg?.message||defaultText;
   $("#autoTo").value=group&&cfg?cfg.audience:"private";
   $("#pre").value=cfg?.pre?"1":"0";$("#hours").value=cfg?.hours||0;
   $("#hours").disabled=$("#pre").disabled=!deadline;
   saved(cfg);
   function preview(){
    $(".preview").textContent=title+"\n\n"+manual.value.trim();
    const channel=$("#remTo").value;
    $("span").textContent=channel==="both"?"Private + Group":channel;
    send.disabled=!manual.value.trim();save.disabled=!auto.value.trim();
   }
   preview();$("section").oninput=preview;
   let key=crypto.randomUUID();
   async function submit(isAuto){
    const data={title,person,message:(isAuto?auto:manual).value.trim(),audience:$(isAuto?"#autoTo":"#remTo").value};
    if(isAuto)Object.assign(data,{pre:$("#pre").value==="1",hours:Number($("#hours").value)});
    else data.key=key;
    const controls=d.querySelectorAll("section button,section select,section textarea");
    controls.forEach(el=>el.disabled=true);status.textContent=isAuto?"Saving…":"Sending…";
    try{
     const response=await request(isAuto?"save":"send",data);
     if(isAuto){saved(data);status.textContent="Auto Reminder saved."}
     else{
      key=crypto.randomUUID();
      status.textContent=response.results.map(r=>r.channel+" · "+r.state).join(" / ")||"Already requested. Check history.";
      $("#remHistory").open=true;
      try{history((await request("history")).history)}catch{status.textContent+=" Reopen to refresh history."}
     }
    }catch(e){status.textContent=e.message==="changed"?"Task changed. Reopen this task.":isAuto?"Could not confirm settings. Reopen to check.":"Delivery unconfirmed. Check history before retrying."}
    finally{
     controls.forEach(el=>el.disabled=false);$("#hours").disabled=$("#pre").disabled=!deadline;preview();
     status.scrollIntoView({block:"nearest"});
    }
   }
   send.onclick=()=>submit(false);save.onclick=()=>submit(true);
  }catch{status.textContent="Could not load reminders. Reopen the Mini App and try again."}
 };
}