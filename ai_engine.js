const english = require("./ai_data/english.js");
const swahili = require("./ai_data/swahili.js");

const REPLIES = {
  en: {
    greeting: [
      "Hey! I'm good 😎 How are you?",
      "Hello bro, doing great. How about you?",
      "Hey 👋 I'm doing good, what about you?",
      "I'm good, thanks for asking 😄 How are you doing?"
    ],
    feeling: [
      "Glad to hear that 😎",
      "That's good to hear! 🙌",
      "Nice bro, keep that energy 🔥",
      "Good stuff 😎"
    ],
    thanks: [
      "You're welcome bro 🙌",
      "Anytime 😎",
      "No problem at all!",
      "Always happy to help 🤝"
    ],
    help: [
      "Sure, tell me what you need.",
      "Of course 😎 What can I help you with?",
      "I'm here. Tell me what's going on."
    ],
    casual: [
      "Just chilling 😎 What about you?",
      "I'm here bro 😂 What's up?",
      "Nothing much, just around. You?",
      "I'm good, let's talk 😎"
    ],
    bot: [
      "I'm WOLFE TZ 🐺 — your smart chat assistant.",
      "I'm WOLFE 🐺. I'm here to chat and help.",
      "WOLFE TZ at your service 😎🐺"
    ],
    goodbye: [
      "Alright bro, take care 👋",
      "See you later 😎",
      "Take care and stay safe 🤝",
      "Catch you later 👋"
    ]
  },

  sw: {
    greeting: [
      "Poa sana 😎 mzima wewe?",
      "Nipo poa kabisa bro, vipi wewe?",
      "Fresh kabisa 🔥 wewe je?",
      "Mambo safi 😎 hali yako iko poa?"
    ],
    feeling: [
      "Poa sana kusikia hivyo 😎",
      "Fresh bro 🔥 endelea hivyo.",
      "Vizuri sana mkuu 🙌",
      "Hiyo ndio habari nzuri 😎"
    ],
    thanks: [
      "Karibu sana bro 🙌",
      "Hakuna shida kabisa 😎",
      "Wakati wowote mkuu 🤝",
      "Usijali bro, tupo pamoja."
    ],
    help: [
      "Sawa bro, niambie unahitaji msaada gani.",
      "Nipo hapa 😎 sema kinachokusumbua.",
      "Sawa mkuu, nieleze nikusaidie."
    ],
    casual: [
      "Nipo hapa tu 😎 wewe unaendeleaje?",
      "Nipo poa bro, vipi kwako?",
      "Hakuna mengi, tupo tunasonga 😂",
      "Nipo fresh kabisa, sema wewe?"
    ],
    bot: [
      "Mimi ni WOLFE TZ 🐺, smart chat assistant wako.",
      "Naitwa WOLFE 🐺, niko hapa kuongea na kusaidia.",
      "WOLFE TZ hapa mkuu 😎🐺"
    ],
    goodbye: [
      "Sawa bro, uwe salama 👋",
      "Tutaonana mkuu 😎",
      "Baadaye bro, stay safe 🤝",
      "Lala salama kama ni usiku 👋"
    ]
  },

  mixed: {
    greeting: [
      "Poa bro 😎 I'm good, wewe je?",
      "Nipo fresh kabisa 🔥 how about you?",
      "Mambo safi mkuu, I'm doing good 😎",
      "I'm good bro, vipi wewe?"
    ],
    feeling: [
      "Poa sana bro 😎 keep it up.",
      "That's good mkuu 🔥",
      "Fresh kabisa, glad you're good 🙌"
    ],
    thanks: [
      "You're welcome bro 🙌 karibu sana.",
      "No problem mkuu 😎",
      "Anytime bro, tupo pamoja 🤝"
    ],
    help: [
      "Sure bro 😎 niambie unahitaji nini.",
      "Nipo hapa mkuu, tell me what's up.",
      "Yeah bro, sema nikusaidie."
    ],
    casual: [
      "Just chilling bro 😎 wewe uko wapi?",
      "Nipo hapa mkuu 😂 what's up?",
      "I'm around bro, vipi kwako?"
    ],
    bot: [
      "I'm WOLFE TZ 🐺 bro, smart assistant yako.",
      "WOLFE TZ hapa 😎 niko ready kuongea na wewe."
    ],
    goodbye: [
      "Sawa bro, see you later 👋",
      "Baadaye mkuu 😎 uwe safe.",
      "Take care bro, tutaongea."
    ]
  }
};

const STOP = new Set([
  "the","a","an","is","are","am","i","you","me","my","to","of","and",
  "na","ni","wa","ya","la","mimi","wewe","hii","hiyo","bro","broo"
]);

function normalize(s) {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function language(text) {
  const s = normalize(text);
  const swWords = /\b(mambo|vipi|habari|poa|poah|niaje|shwari|ukoje|niko|nipo|mzima|asante|msaada|nisaidie|upo|uko|unafanya|unaendeleaje|tuzungumze|baadaye|kwaheri|tutaonana|bro|mkuu|mzee)\b/gi;
  const enWords = /\b(hello|hi|hey|how|are|you|good|fine|great|thanks|thank|help|what|doing|where|who|name|bye|goodbye|later|please|can|could|tell|talk)\b/gi;

  const sw = (s.match(swWords) || []).length;
  const en = (s.match(enWords) || []).length;

  if (sw > 0 && en > 0) return "mixed";
  if (sw > 0) return "sw";
  return "en";
}

function scorePhrase(input, phrase) {
  const a = normalize(input).split(/\s+/).filter(x => x && !STOP.has(x));
  const b = normalize(phrase).split(/\s+/).filter(x => x && !STOP.has(x));
  if (!a.length || !b.length) return 0;

  let score = 0;
  for (const word of a) {
    if (b.includes(word)) score += 1;
  }

  if (normalize(input) === normalize(phrase)) score += 5;
  if (normalize(input).includes(normalize(phrase))) score += 4;

  return score / Math.max(a.length, b.length);
}

function detectIntent(text, data) {
  let best = { intent: "casual", score: 0 };

  for (const item of data) {
    const score = scorePhrase(text, item.phrase);
    if (score > best.score) {
      best = { intent: item.intent, score };
    }
  }

  return best;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getReply(text) {
  const lang = language(text);

  const dataset =
    lang === "sw" ? swahili :
    lang === "mixed" ? [...swahili, ...english] :
    english;

  const detected = detectIntent(text, dataset);

  if (detected.score < 0.18) return null;

  const pool =
    REPLIES[lang][detected.intent] ||
    REPLIES.en[detected.intent] ||
    REPLIES.sw[detected.intent];

  return pool ? pick(pool) : null;
}

module.exports = { getReply };
