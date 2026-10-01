const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const P = require("pino");
const https = require("https");
const qrcode = require("qrcode-terminal");
const fs = require("fs");
const path = require("path");

const AUTH_DIR = "./auth_info";
const PREFIX = "!";

let reconnectTimer = null;
let starting = false;
const messageStore = new Map();

const CLIENTS_DIR = path.join(__dirname, "clients");
const CLIENT_CONFIG = path.join(CLIENTS_DIR, "config.json");

function loadClientConfig() {
  try {
    return JSON.parse(fs.readFileSync(CLIENT_CONFIG, "utf8"));
  } catch {
    return {
      owner: "255658178812@s.whatsapp.net",
      requireApproval: true,
      clients: {}
    };
  }
}

function isClientApproved(jid) {
  const config = loadClientConfig();
  return jid === config.owner || config.clients?.[jid]?.approved === true;
}

const CLIENT_MENU = `
╭━━━〔 💜 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 〕━━━╮
┃
┃       ✦ 𝐒𝐌𝐀𝐑𝐓 𝐀𝐒𝐒𝐈𝐒𝐓𝐀𝐍𝐓 ✦
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  💎 𝐌𝐀𝐈𝐍 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒
┃
┃  💜 !menu
┃  ⚡ !ping
┃  🟢 !alive
┃  👤 !info
┃  🔊 !tts <text>
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  🛡️ 𝐒𝐘𝐒𝐓𝐄𝐌
┃
┃  🗑️ Anti-Delete  • 𝐀𝐂𝐓𝐈𝐕𝐄
┃  👀 Status View  • 𝐀𝐂𝐓𝐈𝐕𝐄
┃  💜 Status React • 𝐀𝐂𝐓𝐈𝐕𝐄
┃  🤖 Auto Reply   • 𝐀𝐂𝐓𝐈𝐕𝐄
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃        💜 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 💜
┃       𝐁𝐮𝐢𝐥𝐭 𝐟𝐫𝐨𝐦 𝐙𝐞𝐫𝐨.
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯
`;

const OWNER_MENU = `
╭━━━〔 👑 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 👑 〕━━━╮
┃
┃       ✦ 𝐅𝐔𝐋𝐋 𝐂𝐎𝐍𝐓𝐑𝐎𝐋 ✦
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  💎 𝐌𝐀𝐈𝐍 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒
┃
┃  💜 !menu
┃  ⚡ !ping
┃  🟢 !alive
┃  👤 !info
┃  🔊 !tts <text>
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  👑 𝐎𝐖𝐍𝐄𝐑 / 𝐀𝐃𝐌𝐈𝐍
┃
┃  👥 !clients
┃  ➕ Add / Approve Clients
┃  🟡 Pending Clients
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  🛡️ 𝐒𝐘𝐒𝐓𝐄𝐌
┃
┃  🗑️ Anti-Delete  • 𝐀𝐂𝐓𝐈𝐕𝐄
┃  👀 Status View  • 𝐀𝐂𝐓𝐈𝐕𝐄
┃  💜 Status React • 𝐀𝐂𝐓𝐈𝐕𝐄
┃  🤖 Auto Reply   • 𝐀𝐂𝐓𝐈𝐕𝐄
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃        👑 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 👑
┃       𝐅𝐔𝐋𝐋 𝐂𝐎𝐍𝐓𝐑𝐎𝐋
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯
`;

async function startBot() {
  if (starting) return;
  starting = true;

  try {
    if (process.env.PAIRING_RESET === "true" && !globalThis.wolfePairingResetDone) {
      globalThis.wolfePairingResetDone = true;
      console.log("🧹 Resetting Railway auth files...");
      if (fs.existsSync(AUTH_DIR)) {
        for (const file of fs.readdirSync(AUTH_DIR)) {
          const fullPath = path.join(AUTH_DIR, file);
          try {
            if (fs.lstatSync(fullPath).isFile()) {
              fs.unlinkSync(fullPath);
            }
          } catch (e) {
            console.log("⚠️ Could not remove:", file, e.message);
          }
        }
      }
    }

    const { state, saveCreds } =
      await useMultiFileAuthState(AUTH_DIR);

    const agent = new https.Agent({
      keepAlive: true,
      family: 4
    });

    const sock = makeWASocket({
      auth: state,
      getMessage: async (key) => {
        const saved = messageStore.get(key.id);
        return saved?.message || undefined;
      },
      agent,
      browser: ["Ubuntu", "Chrome", "120.0.0"],
      logger: P({ level: "silent" }),
      markOnlineOnConnect: true,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false
    });

    sock.ev.on("creds.update", saveCreds);

    if (
      process.env.PAIRING_CODE === "true" &&
      !state.creds.registered
    ) {
      const phone = process.env.PAIRING_PHONE;

      if (!phone) {
        console.log("❌ PAIRING_PHONE is missing");
      } else {
        setTimeout(async () => {
          try {
            const code = await sock.requestPairingCode(phone);
            console.log("╔══════════════════════════════════╗");
            console.log("📱 WOLFE TZ PAIRING CODE:", code);
            console.log("📱 WhatsApp → Linked devices → Link with phone number");
            console.log("╚══════════════════════════════════╝");
          } catch (e) {
            console.log("❌ PAIRING CODE ERROR:", e.message);
          }
        }, 3000);
      }
    }

    sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        console.log("📱 Scan QR:");
        qrcode.generate(qr, { small: true });
      }

      if (connection === "open") {
        starting = false;
        console.log("🟢 WOLFE TZ ONLINE");
      }

      if (connection === "close") {
        starting = false;

        const code =
          lastDisconnect?.error?.output?.statusCode;

        console.log("🔴 Connection closed:", code || "unknown");

        if (code === DisconnectReason.loggedOut) {
          console.log("❌ Session logged out. Auth was NOT deleted.");
          return;
        }

        if (code === DisconnectReason.restartRequired) {
          console.log("♻️ WhatsApp requested socket restart...");
          reconnectTimer = null;
          startBot();
          return;
        }

        if (!reconnectTimer) {
          console.log("🔄 Reconnecting in 5 seconds...");

          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            startBot();
          }, 5000);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;

      for (const msg of messages) {
        if (!msg.message || msg.key?.fromMe) continue;

        const jid = msg.key?.remoteJid;
        if (!jid) continue;

        // 🛡️ SAVE MESSAGE FOR ANTI-DELETE
        if (!msg.key?.fromMe && msg.key?.id) {
          messageStore.set(msg.key.id, {
            jid,
            key: msg.key,
            message: msg.message,
            text:
              msg.message?.conversation ||
              msg.message?.extendedTextMessage?.text ||
              msg.message?.imageMessage?.caption ||
              msg.message?.videoMessage?.caption ||
              msg.message?.documentMessage?.caption ||
              msg.message?.audioMessage?.caption ||
              ""
          });

          if (messageStore.size > 500) {
            const firstKey = messageStore.keys().next().value;
            messageStore.delete(firstKey);
          }
        }

        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          "";

        // ⌨️ START TYPING IMMEDIATELY FOR ANY INCOMING TEXT
        try {
          await sock.sendPresenceUpdate("composing", jid);

          setTimeout(async () => {
            try {
              await sock.sendPresenceUpdate("paused", jid);
            } catch (e) {}
          }, 60000);
        } catch (e) {}

        if (!text.startsWith(PREFIX)) continue;

        const parts = text.trim().split(/\s+/);
        const command = parts[0].toLowerCase();
        const args = parts.slice(1).join(" ");

        console.log("📩 COMMAND:", command);

        // ❤️ Auto react
        try {
          await sock.sendMessage(jid, {
            react: {
              text: "💜",
              key: msg.key
            }
          });
        } catch (e) {
          console.log("⚠️ Auto-react failed:", e.message);
        }

        // ⌨️ Typing - START NOW, STOP AFTER 60 SECONDS
        try {
          await sock.sendPresenceUpdate("composing", jid);

          setTimeout(async () => {
            try {
              await sock.sendPresenceUpdate("paused", jid);
            } catch (e) {}
          }, 60000);
        } catch (e) {}

        let reply = null;

        // 📋 MENU IS AVAILABLE TO EVERYONE
        if (command === "!menu") {
          const config = loadClientConfig();
          reply = jid === config.owner ? OWNER_MENU : CLIENT_MENU;

        } else if (!isClientApproved(jid)) {
          reply = "🔐 WOLFE TZ\n\n⏳ Account haija-approveiwa na Admin.\n👑 Subiri owner approval.";
        } else if (jid === "255658178812@s.whatsapp.net" && command === "!clients") {
          const config = loadClientConfig();
          const clients = Object.entries(config.clients || {});
          reply = clients.length
            ? "👑 WOLFE CLIENTS\\n\\n" + clients.map(([id, c], i) =>
                `${i + 1}. ${id} — ${c.approved ? "🟢 APPROVED" : "🟡 PENDING"}`
              ).join("\\n")
            : "👑 WOLFE CLIENTS\\n\\n📭 No clients yet.";
        } else if (command === "!ping") {
          reply =
            "╭━━〔 💜 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 〕━━╮\n" +
            "┃ 🏓 𝐏𝐎𝐍𝐆!\n" +
            "┃ 🟢 System ONLINE\n" +
            "┃ ⚡ Response: FAST\n" +
            "╰━━━━━━━━━━━━━━━━╯";

        } else if (command === "!alive") {
          reply =
            "╭━━〔 🟢 𝐖𝐎𝐋𝐅𝐄 𝐀𝐋𝐈𝐕𝐄 〕━━╮\n" +
            "┃ 💜 Bot: ONLINE\n" +
            "┃ ⚡ System: ACTIVE\n" +
            "┃ 🛡️ Protection: ACTIVE\n" +
            "╰━━━━━━━━━━━━━━━━━━╯";

        } else if (command === "!info") {
          reply =
            "╭━━〔 👑 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 〕━━╮\n" +
            "┃ 🤖 Smart WhatsApp Bot\n" +
            "┃ ⚙️ Engine: Baileys\n" +
            "┃ 🟢 Status: ONLINE\n" +
            "┃ 🛡️ Security: ACTIVE\n" +
            "╰━━━━━━━━━━━━━━━━━━╯";

        } else if (command === "!tts") {
          reply = args
            ? "╭━━〔 🔊 𝐖𝐎𝐋𝐅𝐄 𝐓𝐓𝐒 〕━━╮\\n" +
              "┃ 🎙️ Text received:\\n" +
              "┃ " + args + "\\n" +
              "┃\\n" +
              "┃ ⚙️ Voice engine: Production\n" +
              "╰━━━━━━━━━━━━━━━━━━╯"
            : "╭━━〔 🔊 𝐓𝐓𝐒 〕━━╮\n" +
              "┃ Tumia: !tts <text>\n" +
              "╰━━━━━━━━━━━━━━╯";
        }

        if (reply) {
          try {
            await sock.sendMessage(jid, { text: reply });
            console.log("✅ REPLY SENT:", command);
          } catch (e) {
            console.log("❌ SEND ERROR:", e.message);
          }
        }

        // ⏹️ Stop typing
        try {
          await sock.sendPresenceUpdate("paused", jid);
        } catch (e) {}

        // 🗑️ Auto-delete command
        try {
          await sock.sendMessage(jid, {
            delete: msg.key
          });
          console.log("🗑️ COMMAND DELETED:", command);
        } catch (e) {
          console.log("⚠️ Auto-delete failed:", e.message);
        }
      }
    });

    // 🛡️ ANTI-DELETE — BAILEYS REVOKE

    // 👀 INSTANT STATUS VIEW + 💜 REACTION
    const processedStatuses = new Set();
const notifiedStatusOwners = new Set();

    sock.ev.on("messages.upsert", async ({ messages }) => {
      for (const status of messages) {
        if (status.key?.remoteJid !== "status@broadcast") continue;

        const statusId = status.key?.id;
        if (!statusId) continue;

        if (status.key?.fromMe === true) {
          console.log("⏭️ OWN STATUS SKIPPED:", statusId);
          continue;
        }

        if (processedStatuses.has(statusId)) {
          console.log("⏭️ STATUS ALREADY PROCESSED:", statusId);
          continue;
        }

        processedStatuses.add(statusId);

        if (processedStatuses.size > 1000) {
          const first = processedStatuses.values().next().value;
          processedStatuses.delete(first);
        }

        const key = status.key || {};

        const normalizeJid = (jid) =>
          typeof jid === "string"
            ? jid.replace(/:\d+(?=@s\\.whatsapp\\.net$)/, "")
            : null;

        const candidates = [
          key.remoteJidAlt,
          key.participantAlt,
          key.senderPn,
          key.participant,
          status.participant
        ].filter(Boolean);

        const myJid = normalizeJid(sock.user?.id);

        const statusOwner =
          normalizeJid(key.participantPn) ||
          normalizeJid(key.remoteJidAlt) ||
          normalizeJid(key.senderPn) ||
          candidates
            .map(normalizeJid)
            .find(jid =>
              jid &&
              jid.endsWith("@s.whatsapp.net") &&
              jid !== myJid
            ) || null;

        console.log("📱 STATUS:", statusId);
        console.log("📱 OWNER:", statusOwner || "UNKNOWN");

        try {
          await sock.readMessages([status.key]);
          console.log("👀 STATUS VIEWED INSTANTLY:", statusId);


        } catch (e) {
          console.log("⚠️ STATUS VIEW ERROR:", e.message);
        }

        try {
          const reactionKey = {
            remoteJid: "status@broadcast",
            id: statusId,
            fromMe: false,
            participant:
              status.key?.participantPn ||
              status.key?.senderPn ||
              status.key?.participant
          };

          await sock.sendMessage("status@broadcast", {
            react: {
              text: "💜",
              key: reactionKey
            }
          });

          console.log("💜 STATUS REACTION SENT:", statusId);
          console.log("💜 REACTION PARTICIPANT:", reactionKey.participant);
        } catch (e) {
          console.log("⚠️ STATUS REACTION ERROR:", e.message);
        }

        // 💜 Native WhatsApp status reaction only — NO CHAT MESSAGE
        console.log("💜 WOLFE STATUS REACTION DONE:", statusId);
      }
    });

    sock.ev.on("messages.update", async (updates) => {
      for (const item of updates) {
        const key = item.key;
        const update = item.update || {};

        // Ignore WhatsApp Status updates — they are NOT deleted messages
        if (key?.remoteJid === "status@broadcast") continue;

        if (!key?.id || update.message !== null) continue;

        // WhatsApp/Baileys delete event observed on this connection
        if (update.messageStubType !== 1) continue;

        const deletedKey = update.key || key;

        console.log("🛡️ DELETE DETECTED:", deletedKey.id);

        // Try original key first, then delete-event key
        const saved =
          messageStore.get(key.id) ||
          messageStore.get(deletedKey.id);

        if (!saved) {
          console.log("⚠️ Original message not found:", deletedKey.id);
          continue;
        }

        const ownerJid = "255658178812@s.whatsapp.net";

        const original =
          saved.message?.conversation ||
          saved.message?.extendedTextMessage?.text ||
          saved.message?.imageMessage?.caption ||
          saved.message?.videoMessage?.caption ||
          saved.message?.documentMessage?.caption ||
          "";

        const senderId =
          deletedKey.senderPn ||
          key.senderPn ||
          saved.key?.senderPn ||
          deletedKey.participant ||
          key.participant ||
          saved.jid ||
          "UNKNOWN";

        try {
          await sock.sendMessage(ownerJid, {
            text:
              "🛡️ ANTI-DELETE\n\n" +
              "🗑️ Message imefutwa.\n\n" +
              "👤 Sender ID:\n" +
              senderId +
              "\n\n" +
              (original
                ? "📩 Deleted message:\n" + original
                : "⚠️ Original ilikuwa media/non-text.")
          });

          console.log("✅ ANTI-DELETE SENT TO OWNER");
          console.log("👤 SENDER:", senderId);
        } catch (e) {
          console.log("❌ ANTI-DELETE ERROR:", e.message);
        }

        messageStore.delete(key.id);
        messageStore.delete(deletedKey.id);
      }
    });

    // 🛡️ ANTI-DELETE — TEXT + SENDER ID


  } catch (err) {
    starting = false;
    console.error("❌ BOT ERROR:", err.message);

    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        startBot();
      }, 5000);
    }
  }
}

startBot();
