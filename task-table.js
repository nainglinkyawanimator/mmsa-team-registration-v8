const wide=window.matchMedia("(min-width: 900px)");
function node(tag,value="",cls=""){
 const el=document.createElement(tag);
 if(value)el.textContent=value;
 if(cls)el.className=cls;
 return el;
}
function assignedAssets(t){
 return (t.events||[]).filter(e=>e.status==="assigned").flatMap(e=>e.assets||[]);
}
export function fileNames(t){
 return assignedAssets(t).map((a,i)=>{
  if(a.name?.trim())return a.name;
  try{return new URL(a.url).hostname}catch{return "File "+(i+1)}
 });
}
export function assignmentParts(t){
 const parts=new Set();
 for(const file of assignedAssets(t)){
  if(file.kind==="Shared")continue;
  const name=(file.name||"").trim();
  for(const match of name.matchAll(/(?:^|[\s_.,&+()-])(P\d+)(?=$|[\s_.,&+()-])/gi)){
   parts.add(match[1].toUpperCase());
  }
 }
 return parts;
}
export function taskLayout(box,labels,date,folderActions=()=>null){
 const records=new WeakMap();
 function placeFolders(card,folders){
  const files=card.querySelector(".taskHistoryFiles");
  (files||card).firstElementChild.after(folders);
 }
 function remember(card,task,review=false,open=false){
  const folders=folderActions(task);
  records.set(card,{task,review,open,folders});
  if(folders)placeFolders(card,folders);
 }
 function pair(card){
  const state=records.get(card),{task:t,review}=state;
  const top=node("tr","","taskSummary"),details=node("tr","","taskDetail");
  const project=node("td"),person=node("td"),files=node("td"),status=node("td"),deadline=node("td"),action=node("td");
  project.append(node("strong",t.project||t.title));
  if(t.project)project.append(node("small",t.title));
  if(state.folders)project.append(state.folders);
  person.append(node("span",t.person),node("small",t.position));
  const names=fileNames(t);
  const list=node("div",names.length?"":"—","filePreview");
  for(const name of names)list.append(node("span",name));
  files.append(list);
  const badge=node("span",labels[t.status]||t.status,"taskBadge");
  badge.dataset.status=t.status;status.append(badge);
  const due=date(t);
  deadline.append(node("span",due.slice(0,10)||"—"));
  if(due.length>10)deadline.append(node("small",due.slice(11).replace(" (Myanmar Time)","")));
  if(t.deadline&&Date.parse(t.deadline)<Date.now()&&!["approved","cancelled"].includes(t.status))deadline.append(node("small","Overdue","late"));
  const button=node("button");button.type="button";
  const content=node("td");content.colSpan=6;content.append(card);details.append(content);
  details.id="detail-"+t.id;button.setAttribute("aria-controls",details.id);
  function toggle(open){
   state.open=open;details.hidden=!open;button.setAttribute("aria-expanded",String(open));
   button.textContent=open?"Close":review?"Review":"View";
   top.classList.toggle("expanded",open);
  }
  toggle(state.open);
  button.onclick=()=>{
   toggle(!state.open);
   if(state.open&&card.classList.contains("teamDetail")){
    const bounds=details.getBoundingClientRect();
    if(bounds.bottom>window.innerHeight&&top.getBoundingClientRect().top>100){
     top.scrollIntoView({block:"start"});
    }
   }
  };
  action.append(button);top.append(project,person,files,status,deadline,action);
  return [top,details];
 }
 function layout(cards){
  if(!cards.length)return;
  if(!wide.matches){
   for(const card of cards){
    const folders=records.get(card).folders;
    if(folders)placeFolders(card,folders);
   }
   box.replaceChildren(...cards);return
  }
  const table=node("table","","taskTable"),head=table.createTHead().insertRow(),body=table.createTBody();
  table.setAttribute("aria-label","Tasks · Myanmar Time");
  for(const title of ["Project","Member","Files","Status","Deadline","Action"]){
   const th=node("th",title);th.scope="col";head.append(th);
  }
  head.cells[4].append(node("small","Myanmar Time"));
  for(const card of cards)body.append(...pair(card));
  box.replaceChildren(table);
 }
 wide.addEventListener("change",()=>{
  const cards=[...box.querySelectorAll("article.entry")];
  for(const card of cards)if(card.contains(document.activeElement))records.get(card).open=true;
  layout(cards);
 });
 function replace(card,newCard,t,review){
  const detail=card.closest("tr.taskDetail");
  remember(newCard,t,review,records.get(card).open);
  if(!detail){card.replaceWith(newCard);return}
  detail.previousElementSibling.remove();detail.replaceWith(...pair(newCard));
 }
 return {remember,layout,replace};
}
