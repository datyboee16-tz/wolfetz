const fs = require("fs");

const EN = [
  ["greeting", ["hi","hello","hey","hey there","hello there","good morning","good afternoon","good evening","how are you","how are you doing","how is it going","what's up","whats up","sup","hiya"]],
  ["feeling", ["i am fine","i'm fine","i am good","i'm good","i am okay","i'm okay","i am great","i'm great","i feel good","i feel happy","i am tired","i am sad","not bad","doing well"]],
  ["thanks", ["thanks","thank you","thank you so much","thanks a lot","many thanks","i appreciate it","much appreciated"]],
  ["help", ["can you help me","i need help","help me","please help","i need your help","can you assist me","i need assistance"]],
  ["casual", ["what are you doing","what are you up to","where are you","are you there","tell me something","talk to me","let's talk","are you busy","do you understand","do you know me"]],
  ["bot", ["who are you","what are you","what is your name","what can you do","are you a bot","are you ai","are you artificial intelligence","tell me about yourself","what is wolfe","who is wolfe"]],
  ["goodbye", ["bye","goodbye","see you","see you later","talk to you later","good night","take care","i have to go","see you soon"]]
];

const AR = [
  ["greeting",["مرحبا","أهلا","أهلاً","السلام عليكم","كيف حالك","كيف حالكم","صباح الخير","مساء الخير","كيفك","شو الأخبار","ما الأخبار","أهلا وسهلا","مرحبتين"]],
  ["feeling",["أنا بخير","أنا جيد","أنا تمام","بخير الحمد لله","الحمد لله بخير","أنا سعيد","أنا متعب","أنا حزين","تمام","كويس","جيد جدا"]],
  ["thanks",["شكرا","شكراً","شكرا جزيلا","أشكرك","ممتن لك","بارك الله فيك","يسلمو","مشكور","شكراً لك"]],
  ["help",["ساعدني","أحتاج مساعدة","هل يمكنك مساعدتي","ممكن تساعدني","أريد مساعدة","ساعدني من فضلك","أحتاج إلى مساعدتك"]],
  ["casual",["ماذا تفعل","أين أنت","هل أنت هنا","ماذا تفعل الآن","لنتحدث","تكلم معي","هل أنت مشغول","أخبرني شيئا","هل تفهمني","هل تعرفني"]],
  ["bot",["من أنت","ما اسمك","من تكون","هل أنت بوت","هل أنت ذكاء اصطناعي","ماذا تستطيع أن تفعل","ما هو وولف","من هو WOLFE"]],
  ["goodbye",["مع السلامة","إلى اللقاء","أراك لاحقا","تصبح على خير","اعتن بنفسك","سأذهب الآن","أراك قريبا"]]
];

const SW = [
  ["greeting", ["mambo","mambo vipi","vipi","habari","habari yako","habari za leo","habari za asubuhi","habari za mchana","habari za jioni","habari za usiku","hujambo","hamjambo","salama","poa","poah","niaje","shwari","ukoje","mkoje"]],
  ["feeling", ["niko poa","nipo poa","niko vizuri","nipo vizuri","niko salama","niko fresh","niko freshi","nimefurahi","nina furaha","nimechoka","nina huzuni","sijambo","siko vibaya","mimi ni mzima","tuko poa","hali ni nzuri","maisha yanaendelea"]],
  ["thanks", ["asante","asante sana","ahsante","ahsante sana","shukrani","nashukuru","nakushukuru","umenisaidia","nimekupata","poa kwa msaada"]],
  ["help", ["naomba msaada","nisaidie","naomba unisaidie","naweza kupata msaada","nahitaji msaada","tafadhali nisaidie","unaweza kunisaidia"]],
  ["casual", ["unafanya nini","upo wapi","uko wapi","upo","upo online","unaendeleaje","umeamkaje","umelalaje","umekuwaje","una muda","tuzungumze","ongea na mimi","naelewa","unaelewa","unajua","niambie kitu"]],
  ["bot", ["wewe ni nani","jina lako nani","unaitwa nani","wewe ni bot","wewe ni ai","unaweza kufanya nini","unajua nini","wolfe ni nani","huyu wolfe ni nani","bot wako anaitwaje"]],
  ["goodbye", ["bye","kwaheri","tutaonana","tuonane","baadaye","usiku mwema","lala salama","uwe salama","naondoka","tutaongea baadaye"]]
];

function build(source, target) {
  const out = [];
  let n = 0;

  while (out.length < target) {
    for (const [intent, phrases] of source) {
      for (const phrase of phrases) {
        if (out.length >= target) break;

        const variants = [
          phrase,
          `${phrase} please`,
          `${phrase} leo`,
          `${phrase} tafadhali`,
          `${phrase} sasa`,
          `hey ${phrase}`,
          `${phrase} bro`,
          `${phrase} rafiki`
        ];

        out.push({
          phrase: variants[n % variants.length],
          intent
        });

        n++;
      }
    }
  }

  return out;
}

const english = build(EN, 2000);
const swahili = build(SW, 3000);
const arabic = build(AR, 2000);

fs.writeFileSync(
  "ai_data/english.js",
  "module.exports = " + JSON.stringify(english, null, 2) + ";\n"
);

fs.writeFileSync(
  "ai_data/swahili.js",
  "module.exports = " + JSON.stringify(swahili, null, 2) + ";\n"
);

fs.writeFileSync(
  "ai_data/arabic.js",
  "module.exports = " + JSON.stringify(arabic, null, 2) + ";\n"
);

console.log("✅ English:", english.length);
console.log("✅ Swahili:", swahili.length);
console.log("✅ Arabic:", arabic.length);
console.log("✅ AI datasets created.");
