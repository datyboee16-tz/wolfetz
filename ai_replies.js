const english = require("./ai_data/english.js");
const swahili = require("./ai_data/swahili.js");

const DATA = [...english, ...swahili];

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text) {
  return new Set(normalize(text).split(" ").filter(Boolean));
}

function score(input, phrase) {
  const a = tokenize(input);
  const b = tokenize(phrase);

  if (!a.size || !b.size) return 0;

  let matches = 0;

  for (const word of b) {
    if (a.has(word)) matches++;
  }

  return matches / Math.max(a.size, b.size);
}

const RESPONSES = {
  greeting: [
    "Mambo 😎🔥 Niko poa! Wewe je?",
    "Hey 👋 Niko hapa. Ukoje?",
    "Habari! 🌺 Karibu WOLFE TZ.",
    "Poa sana 😎 Kuna nini?",
    "Hello 👑 Niko online."
  ],

  feeling: [
    "Niko poa kabisa 😎🔥",
    "Niko vizuri sana, asante! 🙌",
    "Fresh kabisa 👑 Wewe unaendeleaje?",
    "Niko salama. Shukrani 🙏",
    "All good 😎🔥"
  ],

  thanks: [
    "Karibu sana 🙏❤️",
    "Hakuna shida 😎",
    "You are welcome 👑",
    "Karibu anytime 🔥",
    "Ni furaha kusaidia."
  ],

  help: [
    "Nipo hapa kukusaidia 😎. Niambie unahitaji nini.",
    "Sure 👑 Niambie tatizo lako.",
    "Hakuna shida 🔥 Eleza unachohitaji.",
    "Niko tayari kusaidia."
  ],

  casual: [
    "Nipo hapa 😎 Tunazungumza.",
    "Niko online 🔥 Wewe unaendeleaje?",
    "Haha 😄 niambie, kuna nini?",
    "Nisikilize 👑 Nipo.",
    "Tuzungumze 😎"
  ],

  bot: [
    "Mimi ni WOLFE TZ 👑🔥",
    "I'm WOLFE TZ, your WhatsApp assistant 😎",
    "Naitwa WOLFE TZ 🌺",
    "Mimi ni AI assistant wa WOLFE TZ.",
    "WOLFE TZ iko online 👑"
  ],

  goodbye: [
    "Sawa, tutaonana 👋",
    "Kwaheri 😎❤️",
    "See you later 🔥",
    "Uwe salama 👑",
    "Baadaye rafiki."
  ]
};

function getAIReply(message) {
  const input = normalize(message);

  if (!input || input.startsWith("!")) return null;

  let best = null;
  let bestScore = 0;

  for (const item of DATA) {
    const s = score(input, item.phrase);

    if (s > bestScore) {
      bestScore = s;
      best = item;
    }
  }

  if (!best || bestScore < 0.5) return null;

  const replies = RESPONSES[best.intent] || [
    "Nimekupata 😎"
  ];

  return replies[Math.floor(Math.random() * replies.length)];
}

module.exports = {
  getAIReply,
  normalize,
  DATA
};
