export function localStamp(iso){
 const h=Number(iso.slice(11,13));
 return iso.slice(0,10)+" "+(h%12||12)+iso.slice(13,16)+(h<12?" AM":" PM");
}

// Keep the existing local ISO payload while showing a 12-hour clock on every device.
export function timePicker(input){
 const wrapper=input.parentElement;
 const label=wrapper.firstChild.textContent.trim();
 const withDate=input.type==="datetime-local",required=input.required;
 const group=document.createElement("div");
 group.setAttribute("role","group");group.setAttribute("aria-label",label);
 group.className="timeGroup";group.textContent=label;
 const date=document.createElement("input");
 date.type="date";date.required=required;date.setAttribute("aria-label",label+" date");
 if(withDate)group.append(date);
 const row=document.createElement("div");row.className="timeParts";
 function part(name,values){
  const el=document.createElement("select");
  el.required=required;el.setAttribute("aria-label",label+" "+name);
  el.add(new Option(name==="hour"?"HH":name==="minute"?"MM":"AM/PM",""));
  for(const v of values)el.add(new Option(v,v));
  row.append(el);return el;
 }
 const hour=part("hour",Array.from({length:12},(_,i)=>String(i+1)));
 const minute=part("minute",Array.from({length:60},(_,i)=>String(i).padStart(2,"0")));
 const period=part("period",["AM","PM"]);
 input.type="hidden";input.required=false;
 group.append(row,input);wrapper.replaceWith(group);
 function sync(){
  const valid=hour.value&&minute.value&&period.value&&(!withDate||date.value);
  const h=Number(hour.value)%12+(period.value==="PM"?12:0);
  input.value=valid?(withDate?date.value+"T":"")+String(h).padStart(2,"0")+":"+minute.value:"";
 }
 group.addEventListener("input",sync);
 group.addEventListener("change",sync);
 input.form?.addEventListener("reset",()=>queueMicrotask(sync));
 return {focus:()=> (withDate?date:hour).focus(),set(value){
  date.value=value.slice(0,10);
  const h=Number(value.slice(11,13));
  hour.value=String(h%12||12);minute.value=value.slice(14,16);period.value=h<12?"AM":"PM";sync();
 }};
}
