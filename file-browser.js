const endpoint="http://127.0.0.1:18783/files";
const dates=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Yangon"});
function size(n){
 if(n>=1e9)return (n/1e9).toFixed(2)+" GB";
 if(n>=1e6)return (n/1e6).toFixed(1)+" MB";
 return n>=1000?(n/1000).toFixed(1)+" KB":n+" B";
}
const lower=value=>value.trim().normalize().toLowerCase();

export function fileBrowser({field,call,context,project,capacity,existing,insert}){
 const trigger=document.createElement("button");
 trigger.type="button";trigger.textContent="Browse File Server";
 field.lastElementChild.before(trigger);
 trigger.onclick=()=>{
  const current=project();
  if(!current)return;
  const modal=document.createElement("dialog");
  modal.className="serverFiles";
  modal.setAttribute("aria-labelledby","serverTitle");
  modal.innerHTML='<h2 id="serverTitle">Browse File Server</h2><p class="serverProject"></p>'+
   '<input type="search" placeholder="Search files, e.g. Effect.zip" aria-label="Search files" autofocus>'+
   '<div class="serverList"></div><div class="serverInfo"><span role="status"></span><button type="button">Load older files</button></div>'+
   '<footer><button type="button">Cancel</button><button type="button" disabled>Add Selected Files</button></footer>';
  document.body.append(modal);
  modal.querySelector(".serverProject").textContent=current+" · Newest first · Myanmar time";
  const search=modal.querySelector("input"),list=modal.querySelector(".serverList"),status=modal.querySelector("[role=status]");
  const [older,cancel,accept]=modal.querySelectorAll("button");
  const all=new Map(),selected=new Map(),controller=new AbortController();
  const attached=existing(),names=new Set(attached.map(a=>lower(a.name))),urls=new Set(attached.map(a=>a.url));
  let before=0,busy=false,failed="",ticket="",expiry=0;
  function selection(){
   const used=new Set([...selected.values()].map(f=>lower(f.name)));
   for(const check of list.querySelectorAll("input")){
    const item=all.get(check.value);
    const duplicate=urls.has(item.url)||names.has(lower(item.name));
    check.disabled=duplicate||(!check.checked&&(used.has(lower(item.name))||selected.size>=capacity()));
    check.parentNode.querySelector("small").textContent=duplicate?"Already added":size(item.size)+" · "+dates.format(new Date(item.date));
   }
   accept.disabled=!selected.size||selected.size>capacity();
   accept.textContent="Add Selected Files"+(selected.size?" ("+selected.size+")":"");
  }
  function draw(){
   const q=lower(search.value),rows=document.createDocumentFragment();
   for(const item of all.values()){
    if(!lower(item.name).includes(q))continue;
    const row=document.createElement("label"),check=document.createElement("input"),title=document.createElement("span"),details=document.createElement("small");
    check.type="checkbox";check.value=item.url;check.checked=selected.has(item.url);
    check.onchange=()=>{if(check.checked)selected.set(item.url,item);else selected.delete(item.url);selection()};
    const view=document.createElement("a");
    view.textContent="View";view.href=item.url;view.target="_blank";view.rel="noopener noreferrer";
    view.setAttribute("aria-label","View "+item.name+" in Telegram");
    title.textContent=item.name;row.append(check,title,details,view);rows.append(row);
   }
   list.replaceChildren(rows);selection();
   const count=list.childElementCount;
   status.textContent=failed||(busy?"Loading files…":count?count+" files · "+capacity()+" slots available":"No matching files.");
   older.hidden=busy||(!failed&&before===null);
   older.textContent=failed?"Retry":"Load older files";
  }
  async function load(){
   if(busy||before===null||!modal.open)return;
   busy=true;failed="";draw();
   try{
    if(!ticket||Date.now()>expiry){
     const data=await call({action:"desktop_ticket",...context()});
     ticket=data.ticket;expiry=Date.now()+180000;
    }
    const res=await fetch(endpoint+"?before="+before,{method:"POST",credentials:"omit",headers:{"X-MMSA-Ticket":ticket},signal:controller.signal});
    if(res.status===403){ticket="";throw Error("denied")}
    if(!res.ok)throw Error("manager");
    const page=await res.json();
    for(const item of page.files){
     if(!/^https:\/\/t\.me\/c\/3777809561\/[1-9]\d*$/.test(item.url)||!item.name||!Number.isFinite(Date.parse(item.date)))continue;
     all.set(item.url,item);
    }
    before=page.before;
   }catch(err){
    failed=err.message==="denied"?"Use the admin account signed in to Desktop Manager.":"Open the updated MMSA Desktop Manager on this computer, then retry.";
   }finally{
    busy=false;
    if(modal.open){
     draw();
     if(!failed&&before&&(!list.childElementCount||lower(search.value)))setTimeout(load,180);
    }
   }
  }
  search.oninput=()=>{list.scrollTop=0;draw();if(lower(search.value)&&!failed)load()};
  older.onclick=load;
  cancel.onclick=()=>modal.close();
  accept.onclick=()=>{
   if(current!==project()||selected.size>capacity()||!selected.size)return;
   insert([...selected.values()].map(({name,url,size})=>({name,url,size})));
   modal.close();
  };
  modal.onclose=()=>{controller.abort();modal.remove()};
  modal.showModal();load();
 };
}
