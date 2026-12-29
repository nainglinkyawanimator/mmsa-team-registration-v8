import {announce,waiting} from "./feedback.js?v=upload-3";

const key=value=>String(value||"").trim().normalize().toLowerCase();
function previousFolders(tasks,project){
 const names=new Set();
 for(const task of tasks){
  if(task.status==="cancelled"||key(task.project)!==key(project))continue;
  for(const event of task.events||[]){
   if(event.status!=="assigned")continue;
   for(const file of event.assets||[]){
    if(file.kind==="Shared"||!file.name?.toLowerCase().endsWith(".zip"))continue;
    const stem=file.name.slice(0,-4);
    names.add(stem);
    if(/^P\d+(_P\d+)+$/i.test(stem))for(const part of stem.split("_"))names.add(part);
   }
  }
 }
 return [...names];
}

export function addFolders(form,individual,shared,context,call,tasks){
 if(!/Windows/i.test(navigator.userAgent))return;
 const button=document.createElement("button");
 button.type="button";button.textContent="＋ Add Folders";
 button.title="Select folders in MMSA Desktop Manager and upload as ZIP";
 const field=form.querySelector("#assignmentFiles fieldset");
 field.lastElementChild.before(button);
 button.onclick=async()=>{
  const project=form.elements.project.value.trim(),person=form.elements.person;
  if(!project||!person.value){
   announce("Enter Project and select the assignee first.","error");
   (project?person:form.elements.project).focus();return;
  }
  const slots=25-shared.count()-individual.count();
  if(slots<=0)return announce("Remove an attachment first. Maximum 25 files and links.","error");
  if(individual.uploading()||shared.uploading())return announce("Wait for the current upload to finish.","error");
  const panel=document.getElementById("taskPanel");
  const options={project,member:person.selectedOptions[0].textContent,slots,
   assigned:previousFolders(tasks(),project),current:individual.sharedAssets().map(a=>a.name)};
  panel.inert=true;
  const finish=waiting("Opening Add Folders in MMSA Desktop Manager…");
  let received=0;
  try{
   const {ticket}=await call({action:"desktop_ticket",...context()});
   const res=await fetch("http://127.0.0.1:18783/folders",{
    method:"POST",credentials:"omit",redirect:"error",
    headers:{"Content-Type":"application/json","X-MMSA-Ticket":ticket},body:JSON.stringify(options)
   });
   if(!res.ok)throw Error(String(res.status));
   const reader=res.body.pipeThrough(new TextDecoderStream()).getReader();
   let buffer="",final="";
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    buffer+=value;
    const lines=buffer.split("\n");buffer=lines.pop();
    for(const line of lines){
     if(!line.trim())continue;
     const e=JSON.parse(line);
     switch(e.stage){
      case "select":finish.update("Desktop Manager မှာ Folder ရွေးပြီး ZIP & Upload နှိပ်ပါ။");break;
      case "zip":case "upload":
       finish.update((e.stage==="zip"?"Creating ZIP":"Uploading")+" · "+e.index+" / "+e.count+" · "+e.name+" · "+e.percent+"%",
        e.percent,e.size?(e.size/1048576).toFixed(2)+" MB":e.name);break;
      case "file":
       if(received>=slots||!/^https:\/\/t\.me\/c\/3777809561\/[1-9]\d*$/.test(e.url)||!e.name?.endsWith(".zip"))throw Error("upload");
       individual.appendSaved([{name:e.name,size:e.size,url:e.url}]);received++;break;
      case "cancel":case "done":final=e.stage;break;
      case "error":throw Error(e.reason);
     }
    }
   }
   if(final==="cancel")finish("Folder selection cancelled.");
   else if(final==="done"&&received)finish(received+" ZIP file(s) attached · "+project);
   else throw Error("upload");
  }catch(error){
   const reason=({"403":"Sign in to Desktop Manager with the same admin account.",
    "409":"Finish the current folder selection in Desktop Manager.",
    limit:"ZIP exceeds the Telegram upload limit. Use smaller folders or Separate ZIP.",
    upload:"ZIP or upload failed. Check the source files and File Server before retrying."})[error.message];
   finish((received?received+" ZIP file(s) attached. ":"")+(reason||"Open the updated MMSA Desktop Manager and wait for Upload ready. Check the File Server before retrying."),"error");
  }finally{panel.inert=false}
 };
}