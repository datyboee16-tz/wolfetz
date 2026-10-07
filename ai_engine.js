const english = require("./ai_data/english.js");
const swahili = require("./ai_data/swahili.js");
const arabic = require("./ai_data/arabic.js");

const REPLIES = {
  en: {
    greeting:["Hey! I'm good 😎 How are you?","Hello bro, doing great. How about you?","Hey 👋 I'm doing good, what about you?","I'm good, thanks! How are you doing?"],
    feeling:["Glad to hear that 😎","That's good to hear! 🙌","Nice bro, keep that energy 🔥","Good stuff 😎"],
    thanks:["You're welcome bro 🙌","Anytime 😎","No problem at all!","Always happy to help 🤝"],
    help:["Sure, tell me what you need.","Of course 😎 What can I help you with?","I'm here. Tell me what's going on."],
    casual:["Just chilling 😎 What about you?","I'm here bro 😂 What's up?","Nothing much, just around. You?","I'm good, let's talk 😎"],
    bot:["I'm WOLFE TZ 🐺 — your smart chat assistant.","I'm WOLFE 🐺. I'm here to chat and help.","WOLFE TZ at your service 😎🐺"],
    goodbye:["Alright bro, take care 👋","See you later 😎","Take care and stay safe 🤝","Catch you later 👋"]
  },
  sw: {
    greeting:["Poa sana 😎 mzima wewe?","Nipo poa kabisa bro, vipi wewe?","Fresh kabisa 🔥 wewe je?","Mambo safi 😎 hali yako iko poa?"],
    feeling:["Poa sana kusikia hivyo 😎","Fresh bro 🔥 endelea hivyo.","Vizuri sana mkuu 🙌","Hiyo ndio habari nzuri 😎"],
    thanks:["Karibu sana bro 🙌","Hakuna shida kabisa 😎","Wakati wowote mkuu 🤝","Usijali bro, tupo pamoja."],
    help:["Sawa bro, niambie unahitaji msaada gani.","Nipo hapa 😎 sema kinachokusumbua.","Sawa mkuu, nieleze nikusaidie."],
    casual:["Nipo hapa tu 😎 wewe unaendeleaje?","Nipo poa bro, vipi kwako?","Hakuna mengi, tupo tunasonga 😂","Nipo fresh kabisa, sema wewe?"],
    bot:["Mimi ni WOLFE TZ 🐺, smart chat assistant wako.","Naitwa WOLFE 🐺, niko hapa kuongea na kusaidia.","WOLFE TZ hapa mkuu 😎🐺"],
    goodbye:["Sawa bro, uwe salama 👋","Tutaonana mkuu 😎","Baadaye bro, stay safe 🤝","Lala salama kama ni usiku 👋"]
  },
  ar: {
    greeting:["أنا بخير 😎 كيف حالك؟","أهلاً يا صديقي، أنا بخير! وأنت؟","الحمد لله بخير 🙌 كيف حالك؟","أهلاً وسهلاً 👋 كيف أمورك؟"],
    feeling:["جميل جداً 😎","الحمد لله، سعيد لسماع ذلك 🙌","ممتاز يا صديقي 🔥","رائع، استمر هكذا 😎"],
    thanks:["العفو يا صديقي 🙌","على الرحب والسعة 😎","لا شكر على واجب 🤝","في أي وقت يا أخي."],
    help:["أكيد، أخبرني كيف أساعدك.","بكل سرور 😎 ماذا تحتاج؟","أنا هنا، قل لي ما الأمر."],
    casual:["أنا هنا 😎 ماذا عنك؟","لا شيء كثير، فقط أسترخي 😂","أنا بخير، دعنا نتحدث.","موجود يا صديقي، ماذا هناك؟"],
    bot:["أنا WOLFE TZ 🐺، مساعد دردشة ذكي.","اسمي WOLFE 🐺 وأنا هنا للمساعدة والدردشة.","WOLFE TZ هنا 😎🐺"],
    goodbye:["حسناً يا صديقي، اعتنِ بنفسك 👋","إلى اللقاء 😎","أراك لاحقاً، كن بخير 🤝","مع السلامة 👋"]
  },
  mixed: {
    greeting:["Poa bro 😎 I'm good, wewe je?","Nipo fresh kabisa 🔥 how about you?","Mambo safi mkuu, I'm doing good 😎","I'm good bro, vipi wewe?"],
    feeling:["Poa sana bro 😎 keep it up.","That's good mkuu 🔥","Fresh kabisa, glad you're good 🙌"],
    thanks:["You're welcome bro 🙌 karibu sana.","No problem mkuu 😎","Anytime bro, tupo pamoja 🤝"],
    help:["Sure bro 😎 niambie unahitaji nini.","Nipo hapa mkuu, tell me what's up.","Yeah bro, sema nikusaidie."],
    casual:["Just chilling bro 😎 wewe uko wapi?","Nipo hapa mkuu 😂 what's up?","I'm around bro, vipi kwako?"],
    bot:["I'm WOLFE TZ 🐺 bro, smart assistant yako.","WOLFE TZ hapa 😎 niko ready kuongea na wewe."],
    goodbye:["Sawa bro, see you later 👋","Baadaye mkuu 😎 uwe safe.","Take care bro, tutaongea."]
  }
};

const STOP=new Set(["the","a","an","is","are","am","i","you","me","my","to","of","and","na","ni","wa","ya","la","mimi","wewe","hii","hiyo","bro","mkuu"]);

function norm(s){
 return String(s||"").toLowerCase()
  .normalize("NFKC")
  .replace(/(.)\1{2,}/g,"$1$1")
  .replace(/[^\p{L}\p{N}\s']/gu," ")
  .replace(/\s+/g," ").trim();
}

function lang(text){
 const s=norm(text);
 const sw=(s.match(/\b(mambo|vipi|habari|poa|poah|niaje|shwari|ukoje|niko|nipo|mzima|asante|msaada|nisaidie|upo|uko|unafanya|unaendeleaje|tuzungumze|baadaye|kwaheri|tutaonana|bro|mkuu|mzee)\b/gu)||[]).length;
 const en=(s.match(/\b(hello|hi|hey|how|are|you|good|fine|great|thanks|thank|help|what|doing|where|who|name|bye|goodbye|later|please|can|could|tell|talk)\b/gu)||[]).length;
 const ar=(s.match(/[\u0600-\u06ff]/g)||[]).length;
 if(ar>0 && (sw||en)) return "ar";
 if(ar>0) return "ar";
 if(sw&&en) return "mixed";
 if(sw) return "sw";
 return "en";
}

function score(input,phrase){
 const a=norm(input).split(/\s+/).filter(x=>x&&!STOP.has(x));
 const b=norm(phrase).split(/\s+/).filter(x=>x&&!STOP.has(x));
 if(!a.length||!b.length)return 0;
 let n=0;
 for(const w of a)if(b.includes(w))n++;
 if(norm(input)===norm(phrase))n+=5;
 if(norm(input).includes(norm(phrase)))n+=4;
 return n/Math.max(a.length,b.length);
}

function intent(text,data){
 let best={intent:"casual",score:0};
 for(const x of data){
  const z=score(text,x.phrase);
  if(z>best.score)best={intent:x.intent,score:z};
 }
 return best;
}

function pick(a){return a[Math.floor(Math.random()*a.length)]}

function getReply(text){
 const l=lang(text);
 const data=l==="sw"?swahili:l==="ar"?arabic:l==="mixed"?[...swahili,...english]:english;
 const hit=intent(text,data);
 if(hit.score<0.18)return null;
 const pool=REPLIES[l][hit.intent]||REPLIES.en[hit.intent]||REPLIES.sw[hit.intent];
 return pool?pick(pool):null;
}

module.exports={getReply};
