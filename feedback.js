const bar=document.getElementById("appStatus");
const pending=new Map();
let last={kind:"ready",text:"Ready."};
function paint(){
 const current=Array.from(pending.values()).at(-1)||last;
 bar.dataset.state=current.kind;
 if(!bar.firstChild || bar.firstChild.nodeType!==3)bar.textContent=current.text;
 else if(bar.firstChild.data!==current.text)bar.firstChild.data=current.text;
 let meter=bar.querySelector("progress");
 if(current.percent==null){meter?.nextElementSibling?.remove();meter?.remove();return}
 if(!meter){
  meter=document.createElement("progress");meter.max=100;meter.className="uploadMeter";
  meter.setAttribute("aria-label","Overall upload progress");bar.append(meter,document.createElement("span"));
 }
 meter.value=current.percent;
 meter.nextElementSibling.textContent=current.detail||"";
}
export function announce(text,kind="ready"){
 last={text,kind};paint();
}
export function waiting(text){
 const key=Symbol();
 pending.set(key,{text,kind:"busy"});paint();
 const finish=(message,kind="ready")=>{
  if(!pending.delete(key))return;
  if(message)last={text:message,kind};
  paint();
 };
 finish.update=(text,percent,detail)=>{if(pending.has(key)){pending.set(key,{text,percent,detail,kind:"busy"});paint()}};
 return finish;
}
