const {
  default: makeWASocket,
  useMultiFileAuthState,
  downloadMediaMessage,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const P = require("pino");
const https = require("https");
const qrcode = require("qrcode-terminal");
const fs = require("fs");
const path = require("path");

const AUTH_DIR = "./auth_info";
const PREFIX = "!";

const OWNER_JID = "255658178812@s.whatsapp.net";
const CLIENT_LIMIT = Infinity;
const sessionRuntime = new Map();
const sessionSockets = new Map();
const aiHumanPause = new Map();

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

function saveClientConfig(config) {
  fs.mkdirSync(CLIENTS_DIR, { recursive: true });
  fs.writeFileSync(CLIENT_CONFIG, JSON.stringify(config, null, 2));
}

function normalizePhone(input) {
  let phone = (input || "").replace(/\D/g, "");

  if (phone.startsWith("0")) {
    phone = "255" + phone.slice(1);
  }

  return phone;
}

function isClientApproved(jid) {
  const config = loadClientConfig();
  return jid === config.owner || config.clients?.[jid]?.approved === true;
}

const CLIENT_MENU = `
╭━━━〔 🐺 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 〕━━━╮
┃
┃      ⚡ 𝐒𝐌𝐀𝐑𝐓 • 𝐅𝐀𝐒𝐓 • 𝐑𝐄𝐋𝐈𝐀𝐁𝐋𝐄
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ 𝐀𝐕𝐀𝐈𝐋𝐀𝐁𝐋𝐄 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒
┃
┃  💜 !menu
┃  🏓 !ping
┃  🟢 !alive
┃  👤 !info
┃  🔊 !tts <text>
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ 𝐁𝐎𝐓 𝐒𝐘𝐒𝐓𝐄𝐌
┃
┃  🛡️ Anti-Delete   • ACTIVE
┃  👁️ Status View   • ACTIVE
┃  💜 Status React  • ACTIVE
┃  🤖 Auto Reply    • ACTIVE
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  🐺 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙
┃  𝐁𝐔𝐈𝐋𝐓 𝐅𝐑𝐎𝐌 𝐙𝐄𝐑𝐎.
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯
`;

const OWNER_MENU = `
╭━━━〔 👑 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙 〕━━━╮
┃
┃      🔐 𝐎𝐖𝐍𝐄𝐑 𝐂𝐎𝐍𝐓𝐑𝐎𝐋
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ 𝐏𝐔𝐁𝐋𝐈𝐂 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒
┃
┃  💜 !menu
┃  🏓 !ping
┃  🟢 !alive
┃  👤 !info
┃  🔊 !tts <text>
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ 𝐂𝐋𝐈𝐄𝐍𝐓 𝐌𝐀𝐍𝐀𝐆𝐄𝐌𝐄𝐍𝐓
┃
┃  👥 !clients
┃  🟢 !activeclients
┃  👑 OWNER ACCESS ONLY
┃  👤 CLIENT LIMIT • 5
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ 𝐒𝐘𝐒𝐓𝐄𝐌 𝐒𝐓𝐀𝐓𝐔𝐒
┃
┃  🛡️ Anti-Delete   • ACTIVE
┃  👁️ Status View   • ACTIVE
┃  💜 Status React  • ACTIVE
┃  🤖 Auto Reply    • ACTIVE
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃      👑 𝐖𝐎𝐋𝐅𝐄 𝐓𝐙
┃   𝐁𝐔𝐈𝐋𝐃 • 𝐂𝐑𝐄𝐀𝐓𝐄 • 𝐃𝐎𝐌𝐈𝐍𝐀𝐓𝐄
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯
`;

async function startBot(
  sessionId = "owner",
  authDir = AUTH_DIR,
  sessionJid = OWNER_JID
) {
  let runtime = sessionRuntime.get(sessionId);

  if (!runtime) {
    runtime = {
      starting: false,
      reconnectTimer: null,
      stopping: false
    };
    sessionRuntime.set(sessionId, runtime);
  }

  if (runtime.stopping || runtime.starting) return;
  runtime.starting = true;

  const messageStore = new Map();
    let mediaCacheBytes = 0;
  runtime.pairingRequested ??= false;

  try {
    if (
      sessionId === "owner" &&
      process.env.PAIRING_RESET === "true" &&
      !globalThis.wolfePairingResetDone
    ) {
      globalThis.wolfePairingResetDone = true;
      console.log("🧹 Resetting owner auth files...");
      if (fs.existsSync(authDir)) {
        for (const file of fs.readdirSync(authDir)) {
          const fullPath = path.join(authDir, file);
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
      await useMultiFileAuthState(authDir);

    const agent = new https.Agent({
      keepAlive: true,
      family: 4
    });

    const sock = makeWASocket({
      auth: state,
      getMessage: async (key) => {
        const saved = messageStore.get(
          `${key.remoteJid || ""}:${key.id}`
        );
        return saved?.message || undefined;
      },
      agent,
      browser: ["Ubuntu", "Chrome", "120.0.0"],
      logger: P({ level: "silent" }),
      markOnlineOnConnect: true,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false
    });

    if (runtime.stopping) {
      try {
        sock.end(new Error("Client removed by owner"));
      } catch {}
      return;
    }

    sessionSockets.set(sessionId, sock);

    sock.ev.on("creds.update", saveCreds);

    if (
      sessionId === "owner" &&
      process.env.PAIRING_CODE === "true" &&
      !state.creds.registered &&
      !runtime.pairingRequested
    ) {
      runtime.pairingRequested = true;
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


    // CLIENT PAIRING FIX: request code independently of connection.update.
    if (sessionId !== "owner" && !state.creds.registered && !runtime.pairingRequested) {
      runtime.pairingRequested = true;
      const phone = sessionJid.replace("@s.whatsapp.net", "");

      setTimeout(async () => {
        for (let attempt = 1; attempt <= 4; attempt++) {
          try {
            if (state.creds.registered) return;

            console.log(`📱 CLIENT PAIRING REQUEST [${phone}], attempt ${attempt}`);
            const code = await sock.requestPairingCode(phone);
            console.log(`📱 CLIENT PAIRING CODE [${phone}]: ${code}`);

            let ownerSock = sessionSockets.get("owner");
            for (let wait = 0; !ownerSock && wait < 10; wait++) {
              await new Promise(resolve => setTimeout(resolve, 1000));
              ownerSock = sessionSockets.get("owner");
            }

            if (!ownerSock) {
              console.error("❌ PAIRING CODE GENERATED BUT OWNER SOCKET UNAVAILABLE");
              return;
            }

            await ownerSock.sendMessage(OWNER_JID, {
              text: `🐺 WOLFE TZ CLIENT SESSION\n\n📱 Number: ${phone}\n🔐 Pairing Code: ${code}\n\n👑 WhatsApp → Linked devices → Link with phone number`
            });

            console.log(`✅ CLIENT PAIRING CODE SENT TO OWNER: ${phone}`);
            return;
          } catch (err) {
            console.error(`❌ CLIENT PAIRING ATTEMPT ${attempt} [${phone}]:`, err?.message || err);
            if (attempt < 4) {
              await new Promise(resolve => setTimeout(resolve, 5000));
            }
          }
        }

        runtime.pairingRequested = false;
        console.error(`❌ CLIENT PAIRING FAILED AFTER 4 ATTEMPTS: ${phone}`);
      }, 5000);
    }

    sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        // Owner uses pairing code when explicitly enabled.
        // Client QR handling remains unchanged.
        if (sessionId !== "owner" || process.env.PAIRING_CODE !== "true") {
          console.log("📱 Scan QR:");
          qrcode.generate(qr, { small: true });
        }
      }

      if (connection === "open") {
        runtime.starting = false;

        if (sessionId === "owner") {
          console.log("🟢 WOLFE TZ OWNER ONLINE");
        } else {
          const config = loadClientConfig();

          if (config.clients?.[sessionJid]) {
            config.clients[sessionJid].status = "online";
            config.clients[sessionJid].approved = true;
            config.clients[sessionJid].lastOnline =
              new Date().toISOString();
            saveClientConfig(config);
          }

          console.log(`🟢 WOLFE CLIENT ONLINE: ${sessionJid}`);
        }
      }

      if (connection === "close") {
        runtime.starting = false;

        if (sessionSockets.get(sessionId) === sock) {
          sessionSockets.delete(sessionId);
        }

        if (runtime.stopping) {
          if (sessionSockets.get(sessionId) === sock) {
            sessionSockets.delete(sessionId);
          }
          return;
        }

        if (sessionId !== "owner") {
          const config = loadClientConfig();

          if (config.clients?.[sessionJid]) {
            config.clients[sessionJid].status = "offline";
            config.clients[sessionJid].lastOffline =
              new Date().toISOString();
            saveClientConfig(config);
          }
        }

        const code =
          lastDisconnect?.error?.output?.statusCode;

        console.log("🔴 Connection closed:", code || "unknown");

        if (code === DisconnectReason.loggedOut && sessionId === "owner") {
          console.log("❌ OWNER SESSION LOGGED OUT (401).");
          console.log("🧹 Clearing rejected owner auth files and restarting pairing...");

          try {
            if (fs.existsSync(authDir)) {
              for (const file of fs.readdirSync(authDir)) {
                const fullPath = path.join(authDir, file);
                try {
                  if (fs.lstatSync(fullPath).isFile()) {
                    fs.unlinkSync(fullPath);
                  }
                } catch (e) {
                  console.log("⚠️ Could not remove owner auth file:", file, e.message);
                }
              }
            }
          } catch (e) {
            console.error("❌ Owner auth recovery failed:", e.message);
            runtime.reconnectTimer = null;
            return;
          }

          runtime.pairingRequested = false;
          runtime.qrPrinted = false;
          runtime.reconnectTimer = setTimeout(() => {
            runtime.reconnectTimer = null;
            startBot(sessionId, authDir, sessionJid);
          }, 2000);
          return;
        }

        if (code === DisconnectReason.loggedOut) {
          console.log("❌ Client session logged out. Resetting client auth for recovery...");

          try {
            if (fs.existsSync(authDir)) {
              for (const file of fs.readdirSync(authDir)) {
                const fullPath = path.join(authDir, file);

                try {
                  if (fs.lstatSync(fullPath).isFile()) {
                    fs.unlinkSync(fullPath);
                  }
                } catch (e) {
                  console.log("⚠️ Could not remove auth file:", file, e.message);
                }
              }
            }

            console.log("🧹 Auth reset complete.");
            runtime.reconnectTimer = null;

            setTimeout(() => {
              if (!runtime.stopping) {
                startBot(sessionId, authDir, sessionJid);
              }
            }, 2000);

          } catch (e) {
            console.log("❌ AUTO-RECOVERY ERROR:", e.message);
          }

          return;
        }

        if (code === DisconnectReason.restartRequired) {
          console.log("♻️ WhatsApp requested socket restart...");
          runtime.reconnectTimer = null;
          startBot(sessionId, authDir, sessionJid);
          return;
        }

        if (!runtime.reconnectTimer) {
          console.log("🔄 Reconnecting in 5 seconds...");

          runtime.reconnectTimer = setTimeout(() => {
            runtime.reconnectTimer = null;
            startBot(sessionId, authDir, sessionJid);
          }, 5000);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;

      for (const msg of messages) {
        if (!msg.message) continue;

        const jid = msg.key?.remoteJid;
        if (sessionId === "owner") console.log("OWNER MESSAGE JID:", msg.key?.remoteJid, "ALT:", msg.key?.remoteJidAlt);
        if (!jid) continue;

        // 🛡️ SAVE MESSAGE FOR SESSION-ISOLATED ANTI-DELETE
        if (msg.key?.id) {
          const savedMessage = {
            jid,
            key: msg.key,
            message: msg.message,
            senderName: msg.pushName || "",
            senderPn: msg.key?.senderPn || msg.key?.participantPn || msg.key?.participant || "",
            participant: msg.key?.participant || "",
            participantPn: msg.key?.participantPn || msg.key?.senderPn || "",
            text:
              msg.message?.conversation ||
              msg.message?.extendedTextMessage?.text ||
              msg.message?.imageMessage?.caption ||
              msg.message?.videoMessage?.caption ||
              msg.message?.documentMessage?.caption ||
              "",
            mediaBuffer: null
          };

          const cacheKey = `${jid}:${msg.key.id}`;
          const previous = messageStore.get(cacheKey);

          if (previous?.mediaBuffer) {
            mediaCacheBytes -= previous.mediaBuffer.length;
          }

          messageStore.set(cacheKey, savedMessage);

          // Download supported media with per-session memory limits.
          const mediaTypes = [
            "imageMessage",
            "videoMessage",
            "audioMessage",
            "documentMessage",
            "stickerMessage"
          ];

          let mediaContent = msg.message;
          let mediaType = null;

          while (mediaContent && typeof mediaContent === "object") {
            mediaType = mediaTypes.find(type => mediaContent[type]) || null;
            if (mediaType) break;

            const wrapped =
              mediaContent.ephemeralMessage?.message ||
              mediaContent.viewOnceMessage?.message ||
              mediaContent.viewOnceMessageV2?.message ||
              mediaContent.viewOnceMessageV2Extension?.message ||
              mediaContent.documentWithCaptionMessage?.message;

            if (!wrapped) break;
            mediaContent = wrapped;
          }

          if (mediaType) {
            savedMessage.mediaDownloadPromise = (async () => {
              try {
                const buffer = await downloadMediaMessage(
                  msg,
                  "buffer",
                  {},
                  {
                    logger: P({ level: "silent" }),
                    reuploadRequest: sock.updateMediaMessage
                  }
                );

                if (
                  Buffer.isBuffer(buffer) &&
                  buffer.length <= 32 * 1024 * 1024 &&
                  mediaCacheBytes + buffer.length <= 64 * 1024 * 1024
                ) {
                  savedMessage.mediaBuffer = buffer;
                  savedMessage.mediaType = mediaType;
                  savedMessage.mediaMessage = mediaContent[mediaType];
                  mediaCacheBytes += buffer.length;
                  console.log("✅ MEDIA CACHED:", mediaType, buffer.length);
                } else {
                  console.log(
                    "⚠️ MEDIA CACHE SKIPPED:",
                    mediaType,
                    Buffer.isBuffer(buffer) ? buffer.length : "no buffer",
                    "cached bytes:",
                    mediaCacheBytes
                  );
                }

                return buffer;
              } catch (err) {
                console.log("⚠️ MEDIA CACHE FAILED:", mediaType, err.message);
                return null;
              }
            })();

            await savedMessage.mediaDownloadPromise;
          }

          while (messageStore.size > 500) {
            const firstKey = messageStore.keys().next().value;
            const removed = messageStore.get(firstKey);

            if (removed?.mediaBuffer) {
              mediaCacheBytes = Math.max(
                0,
                mediaCacheBytes - removed.mediaBuffer.length
              );
            }

            messageStore.delete(firstKey);
          }
        }

        if (msg.key?.fromMe && jid) {
          aiHumanPause.set(jid, Date.now() + 120000);
          console.log("⏸️ AI HUMAN PAUSE:", jid, "120s");
        }

        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          "";

        // ⌨️ Typing only for incoming text; stop after 60 seconds.
        if (text && !msg.key?.fromMe && jid !== "status@broadcast") {
          try {
            await sock.sendPresenceUpdate("composing", jid);

            if (!globalThis.wolfeTypingTimers) {
              globalThis.wolfeTypingTimers = new Map();
            }

            const typingKey = `${sessionId}:${jid}`;
            clearTimeout(globalThis.wolfeTypingTimers.get(typingKey));

            const typingTimer = setTimeout(async () => {
              try {
                await sock.sendPresenceUpdate("paused", jid);
              } catch (e) {}
              globalThis.wolfeTypingTimers.delete(typingKey);
            }, 60000);

            globalThis.wolfeTypingTimers.set(typingKey, typingTimer);
          } catch (e) {
            console.log("⚠️ TYPING ERROR:", e.message);
          }
        }

if (!text.startsWith(PREFIX)) continue;

        const parts = text.trim().split(/\s+/);
        const command = parts[0].toLowerCase();
        const args = parts.slice(1).join(" ");

        console.log("📩 COMMAND:", command);

        // ❤️ Auto react disabled for incoming chat messages\n\n        // Typing is managed by the incoming-text handler.

        let reply = null;

        // 👑 OWNER + CLIENT COMMAND ROUTING
        const isOwnerSession = sessionId === "owner" && (jid === OWNER_JID || msg.key?.remoteJidAlt === OWNER_JID);

        if (command === "!menu") {
          reply = isOwnerSession ? OWNER_MENU : CLIENT_MENU;

        } else if (command === "!clients") {
          if (!isOwnerSession) {
            reply = "🔐 OWNER ONLY\n\n👑 Only WOLFE TZ owner can manage clients.";
          } else {
            const config = loadClientConfig();
            const clients = Object.entries(config.clients || {});

            reply = clients.length
              ? "👑 WOLFE CLIENTS\\n\\n" +
                clients.map(([id, c], i) =>
                  `${i + 1}. ${id} — ${c.status === "online" ? "🟢 ONLINE" : c.status === "starting" ? "🟡 STARTING" : "🔴 OFFLINE"}`
                ).join("\\n")
              : "👑 WOLFE CLIENTS\\n\\n📭 No clients yet.";
          }

        } else if (command === "!activeclients") {
          if (!isOwnerSession) {
            reply = "🔐 OWNER ONLY\\n\\n👑 Only the owner can view active clients.";
          } else {
            const config = loadClientConfig();
            const active = Object.entries(config.clients || {}).filter(
              ([jid, client]) =>
                client.status === "online" ||
                sessionSockets.has(`client:${jid.replace("@s.whatsapp.net", "")}`)
            );

            reply = active.length
              ? "🟢 ACTIVE CLIENTS (" + active.length + ")\\n\\n" +
                active.map(([jid], i) =>
                  `${i + 1}. 📱 ${jid.replace("@s.whatsapp.net", "")}`
                ).join("\\n")
              : "🟢 ACTIVE CLIENTS\\n\\n📭 No clients are active right now.";
          }

        } else if (command === "!removeclient") {
          if (!isOwnerSession) {
            reply = "🔐 OWNER ONLY\n\n👑 Only WOLFE TZ owner can remove clients.";
          } else {
            const phone = normalizePhone(args);
            const ownerPhone = OWNER_JID.replace("@s.whatsapp.net", "");

            if (!phone || phone.length < 10) {
              reply = "❌ Tumia: !removeclient 2557XXXXXXXX";
            } else if (phone === ownerPhone) {
              reply = "❌ Owner account haiwezi kuondolewa.";
            } else {
              const config = loadClientConfig();
              const clientJid = `${phone}@s.whatsapp.net`;
              const clientSessionId = `client:${phone}`;

              if (!config.clients?.[clientJid]) {
                reply = `⚠️ Client ${phone} hayupo kwenye list.`;
              } else {
                const runtime = sessionRuntime.get(clientSessionId);

                if (runtime) {
                  runtime.stopping = true;
                  if (runtime.reconnectTimer) {
                    clearTimeout(runtime.reconnectTimer);
                    runtime.reconnectTimer = null;
                  }
                }

                delete config.clients[clientJid];
                saveClientConfig(config);

                const clientSock = sessionSockets.get(clientSessionId);
                if (clientSock) {
                  try {
                    clientSock.end(new Error("Client removed by owner"));
                  } catch {
                    try {
                      clientSock.ws?.close();
                    } catch {}
                  }
                }

                sessionSockets.delete(clientSessionId);
                sessionRuntime.delete(clientSessionId);

                reply =
                  `✅ CLIENT REMOVED\n\n📱 Number: ${phone}\n` +
                  `🔴 Session stopped\n` +
                  `🔒 Automatic reconnect blocked\n` +
                  `ℹ️ Authentication files zimeachwa bila kufutwa.`;
              }
            }
          }

        } else if (command === "!addclient") {
          if (!isOwnerSession) {
            reply = "🔐 OWNER ONLY\\n\\n👑 Only WOLFE TZ owner can add clients.";
          } else {
            const phone = normalizePhone(args);
            const ownerPhone = OWNER_JID.replace("@s.whatsapp.net", "");

            if (!phone || phone.length < 10) {
              reply = "❌ Tumia: !addclient 2557XXXXXXXX";
            } else if (phone === ownerPhone) {
              reply = "❌ Owner account tayari ni WOLFE TZ owner.";
            } else {
              const config = loadClientConfig();
              const clients = config.clients || {};
              const clientJid = `${phone}@s.whatsapp.net`;

              if (clients[clientJid]) {
                const clientSessionId = `client:${phone}`;
                const clientDir = path.join(AUTH_DIR, "clients", phone);
                const runtime = sessionRuntime.get(clientSessionId);

                if (
                  !sessionSockets.has(clientSessionId) &&
                  !runtime?.starting &&
                  !runtime?.stopping
                ) {
                  if (runtime?.reconnectTimer) {
                    clearTimeout(runtime.reconnectTimer);
                    runtime.reconnectTimer = null;
                  }

                  clients[clientJid].approved = true;
                  clients[clientJid].status = "starting";
                  saveClientConfig(config);
                  void startBot(clientSessionId, clientDir, clientJid);

                  reply =
                    `⚠️ Client ${phone} tayari yupo kwenye list.\\n` +
                    `🔄 Session haikuwa active; nimeanzisha connection upya.`;
                } else {
                  const activeSocket = sessionSockets.get(clientSessionId);
                  if (activeSocket && !runtime?.starting && !runtime?.stopping) {
                    try { activeSocket.end(new Error("Owner requested fresh pairing")); } catch {}
                    sessionSockets.delete(clientSessionId);
                    if (runtime?.reconnectTimer) {
                      clearTimeout(runtime.reconnectTimer);
                      runtime.reconnectTimer = null;
                    }
                    if (runtime) {
                      runtime.stopping = true;
                      runtime.pairingRequested = false;
                      runtime.starting = false;
                    }
                    clients[clientJid].status = "starting";
                    saveClientConfig(config);
                    setTimeout(() => {
                      try {
                        if (fs.existsSync(clientDir)) {
                          fs.renameSync(clientDir, `${clientDir}.backup-${Date.now()}`);
                        }
                        if (runtime) {
                          runtime.stopping = false;
                          runtime.starting = false;
                          runtime.pairingRequested = false;
                        }
                        void startBot(clientSessionId, clientDir, clientJid);
                      } catch (err) {
                        console.error("CLIENT PAIRING RESET ERROR:", err?.message || err);
                        if (runtime) runtime.stopping = false;
                      }
                    }, 2000);
                    reply =
                      `🔄 Client ${phone}: pairing inaanza upya.\\n` +
                      `💾 Credentials za zamani zimehifadhiwa kama backup.\\n` +
                      `📱 Pairing code itategemea mafanikio ya connection.`;
                  } else {
                    reply =
                      `⚠️ Client ${phone} tayari anaanzishwa.\\n` +
                      `📡 Subiri connection ikamilike kisha jaribu tena.`;
                  }
                }
              } else if (Object.keys(clients).length >= CLIENT_LIMIT) {
                reply = `❌ Client limit imefika: ${CLIENT_LIMIT}.`;
              } else {
                config.clients[clientJid] = {
                  approved: true,
                  status: "starting",
                  createdAt: new Date().toISOString()
                };

                saveClientConfig(config);

                const clientDir = path.join(
                  AUTH_DIR,
                  "clients",
                  phone
                );

                const clientSessionId = `client:${phone}`;

                void startBot(
                  clientSessionId,
                  clientDir,
                  clientJid
                );

                reply =
                  `🐺 WOLFE TZ CLIENT\\n\\n` +
                  `📱 Number: ${phone}\\n` +
                  `🟡 Session: STARTING\\n\\n` +
                  `🔐 Pairing code itatumwa kwa Owner.\\n` +
                  `👑 Mpe client code hiyo ili a-link WhatsApp yake.`;
              }
            }
          }

        } else if (sessionId === "owner" && !isOwnerSession && !isClientApproved(jid)) {
          reply = "🔐 WOLFE TZ\n\n⏳ Your account has not been approved yet.\n👑 Please wait for owner approval.";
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
            const replyJid =
              sessionId === "owner" &&
              jid?.endsWith("@lid") &&
              msg.key?.remoteJidAlt === OWNER_JID
                ? OWNER_JID
                : jid;
            await sock.sendMessage(replyJid, { text: reply });
            console.log("✅ REPLY SENT:", command, "TO:", replyJid);
          } catch (e) {
            console.log("❌ SEND ERROR:", e.message);
          }
        }

        // ⏹️ Stop typing
        try {
          await sock.sendPresenceUpdate("paused", jid);
        } catch (e) {}

        // 🗑️ Keep menu and utility commands after replying
        const keepCommands = new Set([
          "!menu",
          "!alive",
          "!addclient",
          "!ping"
        ]);
        if (!keepCommands.has(command)) {
          try {
            await sock.sendMessage(jid, {
              delete: msg.key
            });
            console.log("🗑️ COMMAND DELETED:", command);
          } catch (e) {
            console.log("⚠️ Auto-delete failed:", e.message);
          }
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
            ? jid.replace(/:\d+(?=@(?:s\.whatsapp\.net|lid)$)/, "")
            : null;

        // Support both WhatsApp phone-number JIDs and LIDs.
        const candidates = [
          key.participantPn,
          key.remoteJidAlt,
          key.senderPn,
          key.participantAlt,
          key.participant,
          status.participant
        ]
          .map(normalizeJid)
          .filter(jid =>
            jid &&
            (jid.endsWith("@s.whatsapp.net") || jid.endsWith("@lid"))
          );

        const myJids = new Set([
          normalizeJid(sock.user?.id),
          normalizeJid(sock.user?.lid)
        ].filter(Boolean));

        const statusOwner =
          candidates.find(jid => !myJids.has(jid)) || null;

        console.log("📱 STATUS:", statusId);
        console.log("📱 OWNER:", statusOwner || "UNKNOWN");

        try {
          await sock.readMessages([status.key]);
          console.log("👀 STATUS VIEWED INSTANTLY:", statusId);


        } catch (e) {
          console.log("⚠️ STATUS VIEW ERROR:", e.message);
        }

        try {
          const reactionKey = status.key;

          if (!statusOwner) {
            console.log("⚠️ STATUS LIKE SKIPPED: owner unknown");
          } else {
            await sock.sendMessage("status@broadcast", {
              react: {
                text: "💜",
                key: reactionKey
              }
            }, {
              statusJidList: [statusOwner]
            });

            console.log("💜 STATUS AUTO-LIKED:", statusId, "OWNER:", statusOwner);
          }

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

        if (!key?.id) continue;

        // WhatsApp/Baileys delete event observed on this connection
        if (update.messageStubType !== 1) continue;

        const deletedKey = update.key || key;

        console.log("🛡️ DELETE DETECTED:", deletedKey.id);

        // Try original key first, then delete-event key
        const deletedChatJid = deletedKey.remoteJid || key.remoteJid || "";
        const saved =
          messageStore.get(`${deletedChatJid}:${deletedKey.id}`) ||
          messageStore.get(`${deletedChatJid}:${key.id}`) ||
          [...messageStore.values()].find(
            entry =>
              entry.key?.id === deletedKey.id &&
              entry.jid === deletedChatJid
          );

        if (!saved) {
          console.log("⚠️ Original message not found:", deletedKey.id);
          continue;
        }

        const recipientJid = String(
          sessionId === "owner"
            ? OWNER_JID
            : (sessionJid || sock.user?.id || "")
        ).replace(/:\d+(?=@s\.whatsapp\.net$)/, "");

        const original =
          saved.message?.conversation ||
          saved.message?.extendedTextMessage?.text ||
          saved.message?.imageMessage?.caption ||
          saved.message?.videoMessage?.caption ||
          saved.message?.documentMessage?.caption ||
          "";

        const senderJid =
          saved.senderPn ||
          saved.participantPn ||
          saved.key?.senderPn ||
          saved.key?.participantPn ||
          saved.key?.participant ||
          deletedKey.senderPn ||
          key.senderPn ||
          deletedKey.participant ||
          key.participant ||
          "";

        const cleanJid = String(senderJid)
          .replace(/:\\d+(?=@s\\.whatsapp\\.net$)/, "");

        const phone = cleanJid
          .replace("@s.whatsapp.net", "")
          .replace(/\\D/g, "");

        const displayName =
          String(saved.senderName || saved.pushName || "User")
            .replace(/^@+/, "")
            .replace(/\\s+/g, " ")
            .trim() || "User";

        const mentionJid =
          phone ? phone + "@s.whatsapp.net" : cleanJid;

        try {
          if (!recipientJid) {
            console.log("⚠️ ANTI-DELETE: recipient JID missing");
            continue;
          }

          if (saved.mediaDownloadPromise) {
            await saved.mediaDownloadPromise;
          }

          let mediaBuffer = saved.mediaBuffer;
          let mediaType = saved.mediaType;
          let mediaContent = saved.message;

          while (mediaContent && typeof mediaContent === "object") {
            mediaType = [
              "imageMessage",
              "videoMessage",
              "audioMessage",
              "documentMessage",
              "stickerMessage"
            ].find(type => mediaContent[type]) || null;

            if (mediaType) {
              saved.mediaMessage = mediaContent[mediaType];
              break;
            }

            mediaContent =
              mediaContent.ephemeralMessage?.message ||
              mediaContent.viewOnceMessage?.message ||
              mediaContent.viewOnceMessageV2?.message ||
              mediaContent.viewOnceMessageV2Extension?.message ||
              mediaContent.documentWithCaptionMessage?.message;
          }

          if (!Buffer.isBuffer(mediaBuffer) && mediaType) {
            try {
              console.log("🔄 ANTI-DELETE: retrying media download:", mediaType);

              const recovered = await downloadMediaMessage(
                { key: saved.key, message: saved.message },
                "buffer",
                {},
                {
                  logger: P({ level: "silent" }),
                  reuploadRequest: sock.updateMediaMessage
                }
              );

              if (Buffer.isBuffer(recovered)) {
                mediaBuffer = recovered;
                saved.mediaBuffer = recovered;
                saved.mediaType = mediaType;
                console.log("✅ ANTI-DELETE: media recovered:", mediaType, recovered.length);
              }
            } catch (err) {
              console.log("❌ ANTI-DELETE MEDIA RETRY FAILED:", err.message);
            }
          }
          const mentionText =
            "🗑️ @" + phone +
            " (" + displayName + ") deleted message\n" +
            "💬 " + (original || (mediaType ? "[Deleted media]" : "[MEDIA NOT CACHED]"));

          const mentionOptions = {
            text: mentionText,
            mentions: mentionJid ? [mentionJid] : []
          };

          if (!Buffer.isBuffer(mediaBuffer) || !mediaType) {
            await sock.sendMessage(recipientJid, mentionOptions);
          } else if (mediaType === "imageMessage") {
            await sock.sendMessage(recipientJid, {
              image: mediaBuffer,
              caption: mentionText,
              mentions: mentionJid ? [mentionJid] : []
            });
          } else if (mediaType === "videoMessage") {
            await sock.sendMessage(recipientJid, {
              video: mediaBuffer,
              caption: mentionText,
              mentions: mentionJid ? [mentionJid] : []
            });
          } else if (mediaType === "audioMessage") {
            await sock.sendMessage(recipientJid, mentionOptions);
            await sock.sendMessage(recipientJid, {
              audio: mediaBuffer,
              mimetype: saved.mediaMessage?.mimetype || "audio/ogg; codecs=opus",
              ptt: Boolean(saved.mediaMessage?.ptt)
            });
          } else if (mediaType === "documentMessage") {
            await sock.sendMessage(recipientJid, {
              document: mediaBuffer,
              mimetype: saved.mediaMessage?.mimetype || "application/octet-stream",
              fileName: saved.mediaMessage?.fileName || "restored-file",
              caption: mentionText
            });
          } else if (mediaType === "stickerMessage") {
            await sock.sendMessage(recipientJid, mentionOptions);
            await sock.sendMessage(recipientJid, { sticker: mediaBuffer });
          } else {
            await sock.sendMessage(recipientJid, mentionOptions);
          }

          console.log("✅ ANTI-DELETE NOTICE SENT");
          console.log("👤 NAME:", displayName);
          console.log("📌 SESSION:", sessionId);
        } catch (e) {
          console.log("❌ ANTI-DELETE ERROR:", e.message);
        }

        const savedCacheKey = `${saved.jid}:${saved.key.id}`;

        if (saved.mediaBuffer) {
          mediaCacheBytes = Math.max(
            0,
            mediaCacheBytes - saved.mediaBuffer.length
          );
        }

        messageStore.delete(savedCacheKey);
      }
    });

    // 🛡️ ANTI-DELETE — TEXT + SENDER ID


  } catch (err) {
    runtime.starting = false;
    console.error("❌ BOT ERROR:", err.message);

    if (!runtime.reconnectTimer) {
      runtime.reconnectTimer = setTimeout(() => {
        runtime.reconnectTimer = null;
        startBot(sessionId, authDir, sessionJid);
      }, 5000);
    }
  }
}

startBot("owner", AUTH_DIR, OWNER_JID);

setTimeout(() => {
  const config = loadClientConfig();

  for (const [jid, client] of Object.entries(config.clients || {})) {
    if (client?.approved !== true || !jid.endsWith("@s.whatsapp.net")) {
      continue;
    }

    const phone = jid.replace(/@s\.whatsapp\.net$/, "");
    if (!/^\d{10,15}$/.test(phone)) continue;

    const sessionId = `client:${phone}`;
    if (sessionRuntime.has(sessionId) || sessionSockets.has(sessionId)) {
      continue;
    }

    console.log(`🔄 Starting saved client session: ${phone}`);
    void startBot(sessionId, path.join(AUTH_DIR, "clients", phone), jid);
  }
}, 3000);

// Render health endpoint
if (process.env.PORT) {
  require("http").createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("WOLFE TZ online");
  }).listen(process.env.PORT, "0.0.0.0", () => {
    console.log("WOLFE health server listening on port", process.env.PORT);
  });
}
