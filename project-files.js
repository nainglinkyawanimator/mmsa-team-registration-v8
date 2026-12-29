import {fileBrowser} from "./file-browser.js?v=server-1";
import {assetPicker} from "./task-files.js?v=server-1";
import {announce} from "./feedback.js?v=upload-3";

const normalize=value=>String(value||"").trim().normalize("NFC");
function valid(item){
 try{
  const url=new URL(item.url);
  return typeof item.name==="string"&&item.name.trim()&&item.name.length<=180&&
   !/\.ctproject$/i.test(item.name)&&url.protocol==="https:"&&!url.username&&!url.password;
 }catch{return false}
}

export function projectFiles(form,call,context,getData,individual){
 const project=form.elements.project,host=form.querySelector("#sharedFiles");
 const picker=assetPicker(host,call,context,true,{shared:true,remaining:()=>25-individual.count()});
 const field=host.querySelector("fieldset"),tip=field.querySelector("small");
 field.querySelector("legend").textContent="Shared Project Files";
 field.disabled=true;
 let key="",base="",loading=false,last="",warning=false;
 const memory=new Map();
 const currentKey=()=>{
  const name=normalize(project.value),user=getData().self;
  return name&&user?"mmsa.shared.v1."+user+"."+encodeURIComponent(name):"";
 };
 fileBrowser({field,call,context,project:()=>getData().admin?normalize(project.value):"",
  capacity:()=>Math.max(0,25-individual.count()-picker.count()),existing:picker.sharedAssets,
  insert:items=>picker.appendSaved(items.filter(valid))});
 function save(){
  if(loading||!key)return;
  const record={base,items:picker.sharedAssets()};
  const json=JSON.stringify(record);
  if(last===json)return;
  last=json;memory.set(key,record);
  try{localStorage.setItem(key,json)}
  catch{if(!warning){warning=true;announce("Shared files will only persist here until the app closes or the task is saved.","error")}}
 }
 function load(){
  const next=currentKey();
  if(next===key)return;
  loading=true;key=next;last="";base="";
  let items=[];
  if(key){
   const {self,tasks}=getData();
   const latest=tasks.filter(t=>t.assigned_by===self&&normalize(t.project)===normalize(project.value))
    .sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))[0];
   base=latest?.id||"";
   let draft=memory.get(key);
   try{draft=JSON.parse(localStorage.getItem(key))||draft}catch{}
   // A newer assignment on another device supersedes an older cached selection.
   if(Array.isArray(draft?.items)&&(!latest||draft.base===base))items=draft.items;
   else items=(latest?.events?.find(e=>e.status==="assigned")?.assets||[]).filter(a=>a.kind==="Shared");
  }
  field.disabled=!key;
  tip.textContent=key?"Shared with each assignee on this project · Kept after Assign & Next":"Enter a project name to load shared files.";
  try{picker.restore(items.filter(valid).slice(0,25))}
  finally{loading=false}
 }
 host.addEventListener("attachmentschange",()=>{
  project.readOnly=picker.uploading();
  save();
 });
 project.addEventListener("input",load);
 project.addEventListener("change",load);
 return {
  load,count:picker.count,uploading:picker.uploading,ready:()=>key===currentKey()&&picker.ready(),
  committed(id){base=id;save()},
  forTask(name){
   if(!picker.count())return [];
   const items=picker.sharedAssets();
   if(!key||key!==currentKey()||normalize(name)!==normalize(project.value)||
      items.length!==picker.count()||!items.every(valid))throw Error("attachmentIncomplete");
   return items.map(({name,url})=>({name,url,kind:"Shared"}));
  }
 };
}
