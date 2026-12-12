const field=(key,label,choices,optional=false)=>({key,label,choices,optional});
export const roles={
  "Animator":[field("scene","Scene Number"),field("kind","Activity",["အသစ်ဖန်တီးခြင်း","ဆက်လုပ်ခြင်း","ပြန်ပြင်ခြင်း"])],
  "Video Editor":[field("videoType","Video Type"),field("lengthType","Video Format",["အတို","အရှည်"]),field("estimate","Estimated Duration (min, sec)",null,true),field("kind","Activity",["အသစ်တည်းဖြတ်ခြင်း","ဆက်လုပ်ခြင်း","ပြန်ပြင်ခြင်း"])],
  "Character & Background Artist":[field("genre","Story Genre"),field("artType","Artwork Type",["ဇာတ်ကောင်ပုံ","နောက်ခံပုံ","အသုံးအဆောင်ပုံ","အခြား"]),field("picture","Artwork · ဘာပုံဆွဲမလဲ။"),field("stage","Drawing Stage",["ပုံကြမ်းဆွဲခြင်း","မျဉ်းသတ်ခြင်း","အရောင်ခြယ်ခြင်း","ပြန်ပြင်ခြင်း","အခြား"])],
  "Script Writer":[field("episode","Episode / Scene")],
  "Voice Actor":[field("character","Character Name"),field("scene","Episode / Scene")],
  "Team Manager":[field("area","Task / Team")],
  "Founder":[], "Other":[]
};
export const progressLabels={ongoing:"In Progress",review:"Ready for Review",done:"Completed",help:"Needs Help"};
export const tracksSeconds=position=>position==="Animator"||position==="Video Editor";

