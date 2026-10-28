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
    "Hey 😎🔥 I'm doing great! How are you?",
    "Hey 👋 I'm here. How are you?",
    "Hello! 🌺 Welcome to WOLFE TZ.",
    "Doing great 😎 What's up?",
    "Hello 👑 I'm online."
  ],

  feeling: [
    "I'm doing great 😎🔥",
    "I'm doing very well, thank you! 🙌",
    "All good 👑 How are you doing?",
    "I'm doing well. Thank you 🙏",
    "All good 😎🔥"
  ],

  thanks: [
    "You're very welcome 🙏❤️",
    "No problem 😎",
    "You are welcome 👑",
    "You're welcome anytime 🔥",
    "Happy to help."
  ],

  help: [
    "I'm here to help 😎. Tell me what you need.",
    "Sure 👑 Tell me what's wrong.",
    "No problem 🔥 Explain what you need.",
    "I'm ready to help."
  ],

  casual: [
    "I'm here 😎 Let's talk.",
    "I'm online 🔥 How are you doing?",
    "Haha 😄 tell me, what's up?",
    "I'm listening 👑 Go ahead.",
    "Let's talk 😎"
  ],

  bot: [
    "I'm WOLFE TZ 👑🔥",
    "I'm WOLFE TZ, your WhatsApp assistant 😎",
    "My name is WOLFE TZ 🌺",
    "I'm the WOLFE TZ AI assistant.",
    "WOLFE TZ is online 👑"
  ],

  goodbye: [
    "Alright, see you later 👋",
    "Goodbye 😎❤️",
    "See you later 🔥",
    "Take care 👑",
    "See you later, friend."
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
    "Got it 😎"
  ];

  return replies[Math.floor(Math.random() * replies.length)];
}

module.exports = {
  getAIReply,
  normalize,
  DATA
};
