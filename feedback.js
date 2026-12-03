const bar=document.getElementById("appStatus");
const pending=new Map();
let last={kind:"ready",text:"အသုံးပြုရန် အသင့်ဖြစ်ပါပြီ။"};
function paint(){
 const current=Array.from(pending.values()).at(-1)||last;
 bar.dataset.state=current.kind;
 if(bar.textContent!==current.text)bar.textContent=current.text;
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
 finish.update=text=>{if(pending.has(key)){pending.set(key,{text,kind:"busy"});paint()}};
 return finish;
}
