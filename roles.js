const field=(key,label,choices,optional=false)=>({key,label,choices,optional});
export const roles={
  "Animator":[field("episode","အပိုင်း / ခေါင်းစဉ်"),field("scene","ဇာတ်ဝင်ခန်းအမှတ်"),field("kind","လုပ်ဆောင်မှု",["အသစ်ဖန်တီးခြင်း","ဆက်လုပ်ခြင်း","ပြန်ပြင်ခြင်း"])],
  "Video Editor":[field("videoType","ဗီဒီယိုအမျိုးအစား"),field("lengthType","ဗီဒီယိုအတို / အရှည်",["အတို","အရှည်"]),field("estimate","ခန့်မှန်းကြာချိန် (မိနစ်၊ စက္ကန့်)",null,true),field("kind","လုပ်ဆောင်မှု",["အသစ်တည်းဖြတ်ခြင်း","ဆက်လုပ်ခြင်း","ပြန်ပြင်ခြင်း"])],
  "Character & Background Artist":[field("genre","ဇာတ်လမ်းအမျိုးအစား (ကိုယ်တိုင်ရေးရန်)"),field("artType","ပုံအမျိုးအစား",["ဇာတ်ကောင်ပုံ","နောက်ခံပုံ","အသုံးအဆောင်ပုံ","အခြား"]),field("picture","ဘာပုံဆွဲမလဲ။"),field("stage","ပုံဆွဲမည့်အဆင့်",["ပုံကြမ်းဆွဲခြင်း","မျဉ်းသတ်ခြင်း","အရောင်ခြယ်ခြင်း","ပြန်ပြင်ခြင်း","အခြား"])],
  "Script Writer":[field("episode","အပိုင်း / ရေးမည့် ဇာတ်ဝင်ခန်း")],
  "Voice Actor":[field("character","အသံသွင်းမည့် ဇာတ်ကောင်"),field("scene","အပိုင်း / ဇာတ်ဝင်ခန်း")],
  "Team Manager":[field("area","စီမံမည့် အလုပ် / အဖွဲ့")],
  "Founder":[], "Other":[]
};
export const progressLabels={ongoing:"ဆက်လုပ်ရန်",review:"စစ်ဆေးရန် အသင့်",done:"အပြီးသတ်ပြီး",help:"အကူအညီလိုသည်"};
export const tracksSeconds=position=>position==="Animator"||position==="Video Editor";

