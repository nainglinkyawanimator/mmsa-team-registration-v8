export function sceneGuard(box,entries,call,changed,schedule){
 const form=box.closest("form"),story=form.elements.project,role=form.querySelector("#assigneePosition");
 const panel=document.createElement("div");
 panel.setAttribute("role","status");box.before(panel);
 let generation=0,timer;
 function show(matches){
  panel.replaceChildren();
  for(const m of matches){
   const row=document.createElement("p");
   row.style.overflowWrap="anywhere";
   const status=({submitted:"Pending Review",revision:"Changes Requested",in_progress:"In Progress"})[m.status]||m.status;
   row.textContent=m.id?"⚠ Already Assigned · "+m.name+" — "+m.person+" · "+status+" · "+story.value:"⚠ Duplicate file · "+m.name;
   if(m.id){
    const view=document.createElement("a");
    view.textContent="View Task";view.href="https://t.me/MMSA_Team_Manager_Bot?startapp=task_"+m.id;
    view.target="_blank";view.rel="noopener";
    row.append(" · ",view);
   }
   const remove=document.createElement("button");
   remove.type="button";remove.textContent="Remove File";
   const entry=entries[m.index];remove.onclick=()=>entry?.del.click();
   row.append(remove);panel.append(row);
  }
  if(matches.length)panel.scrollIntoView({block:"nearest"});
  changed();
 }
 function check(){
  const seq=++generation;
  clearTimeout(timer);panel.replaceChildren();
  const scenes=entries.filter(e=>e.scene||e.link&&/\.ctproject$/i.test(e.name.value.trim()));
  if(!scenes.length){changed();return}
  const project=story.value.trim();
  const animator=role.value.trim().toLowerCase()==="animator";
  if(!role.value||animator&&!project){
   panel.textContent="Select Assignee Role and enter Project to check .ctProject files before upload.";
   changed();return;
  }
  function release(matches){
   if(seq!==generation)return;
   show(matches);
   for(const e of scenes){
    if(!e.scene||!e.waiting||matches.some(m=>entries[m.index]===e))continue;
    e.waiting=false;schedule(e,e.scene);
   }
  }
  if(!animator){release([]);return}
  panel.textContent="Checking project files…";changed();
  timer=setTimeout(async()=>{
   try{
    const result=await call({action:"check_scenes",project,names:scenes.map(e=>e.link?e.name.value.trim():e.scene.name)});
    if(!Array.isArray(result.conflicts))throw Error();
    release(result.conflicts.map(m=>({...m,index:entries.indexOf(scenes[m.index])})));
   }catch{
    if(seq!==generation)return;
    panel.textContent="Could not check project files. ";
    const retry=document.createElement("button");retry.type="button";retry.textContent="Retry Check";retry.onclick=check;panel.append(retry);changed();
   }
  },350);
 }
 story.addEventListener("input",check);role.addEventListener("change",check);
 return {check,show,blocked:()=>!!panel.childNodes.length};
}
