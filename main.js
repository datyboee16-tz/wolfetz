const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestWaWebVersion
} = require("@whiskeysockets/baileys");

const P = require("pino");
const https = require("https");
const qrcode = require("qrcode-terminal");
const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");

const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}



async function askOpenRouter(prompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseUrl = process.env.DEEPSEEK_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.DEEPSEEK_MODEL || "openrouter/free";

  if (!apiKey) throw new Error("OPENROUTER_API_KEY missing");

  const endpoint = new URL("/chat/completions", baseUrl);
  const payload = JSON.stringify({
    model,
    messages: [
      {
        role: "system",
        content: "You are WOLFE AI, a helpful WhatsApp assistant. Reply clearly and concisely. Use Swahili when the user writes Swahili."
      },
      { role: "user", content: prompt }
    ],
    temperature: 0.7
  });

  return new Promise((resolve, reject) => {
    const req = https.request(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
        "X-Title": "WOLFE TZ"
      },
      timeout: 30000
    }, res => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(parsed.error?.message || `API HTTP ${res.statusCode}`));
          }
          const answer = parsed.choices?.[0]?.message?.content;
          if (!answer) return reject(new Error("Empty AI response"));
          resolve(answer.trim());
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on("timeout", () => req.destroy(new Error("AI request timed out")));
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

const AUTH_DIR = "./auth_info";
const PREFIX = "!";

const OWNER_JID = "255658178812@s.whatsapp.net";
const CLIENT_LIMIT = Infinity;
const sessionRuntime = new Map();
const sessionSockets = new Map();
let ownerQrCode = null;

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
┃  👁️ Status View   • ACTIVE
┃  💜 Status React  • OFF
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
┃  ➕ !addclient 255XXXXXXXXX
┃  ➖ !removeclient 255XXXXXXXXX
┃  👥 !clients
┃  🟢 !activeclients
┃  👑 OWNER ACCESS ONLY
┃  ♾️ CLIENT LIMIT • UNLIMITED
┃
┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫
┃
┃  ◈ 𝐒𝐘𝐒𝐓𝐄𝐌 𝐒𝐓𝐀𝐓𝐔𝐒
┃
┃  👁️ Status View   • ACTIVE
┃  💜 Status React  • OFF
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
  if (sessionId === "owner") ownerQrCode = null;

  runtime.pairingRequested ??= false;

  try {
    if (
      sessionId === "owner" &&
      process.env.PAIRING_RESET === "true" &&
      !fs.existsSync(path.join(authDir, ".owner-pairing-reset-done"))
    ) {
      console.log("🧹 Resetting OWNER auth only...");
      fs.mkdirSync(authDir, { recursive: true });
      const backupDir = path.join(authDir, "owner-auth-backup-" + Date.now());
      fs.mkdirSync(backupDir, { recursive: true });

      for (const file of fs.readdirSync(authDir)) {
        const fullPath = path.join(authDir, file);
        try {
          if (file !== path.basename(backupDir) && fs.lstatSync(fullPath).isFile()) {
            fs.renameSync(fullPath, path.join(backupDir, file));
          }
        } catch (e) {
          console.log("⚠️ OWNER backup warning:", file, e.message);
        }
      }

      fs.writeFileSync(
        path.join(authDir, ".owner-pairing-reset-done"),
        new Date().toISOString()
      );
      console.log("✅ OWNER auth backed up; client folders untouched.");
    }

    const { state, saveCreds } =
      await useMultiFileAuthState(authDir);

    const agent = new https.Agent({
      keepAlive: true,
      family: 4
    });

    const { version } = await fetchLatestWaWebVersion();
    console.log("WhatsApp Web version:", version);

    const sock = makeWASocket({
      version,
      auth: state,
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

    sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
      // Ignore events from an outdated socket after a newer one replaces it.
      if (sessionSockets.get(sessionId) !== sock) return;
      if (qr) {
        if (sessionId === "owner") ownerQrCode = qr;
        if (

          sessionId !== "owner" &&
          process.env.PAIRING_CODE !== "false" &&
          !state.creds.registered &&
          !runtime.pairingRequested
        ) {
          runtime.pairingRequested = true;
          const phone = (sessionId === "owner" ? (process.env.PAIRING_PHONE || sessionJid.split("@")[0]) : sessionJid.split("@")[0]).replace(/\D/g, "");

          if (!phone) {
            runtime.pairingRequested = false;
            console.log("❌ Owner phone number is missing");
          } else {
            try {
              const code = await sock.requestPairingCode(phone);
              console.log("╔══════════════════════════════════╗");
              console.log("📱 WOLFE TZ PAIRING CODE:", code);
              console.log("📱 WhatsApp → Linked devices → Link with phone number");
              console.log("╚══════════════════════════════════╝");

              if (sessionId !== "owner") {
                const ownerSock = sessionSockets.get("owner");
                if (ownerSock && OWNER_JID) {
                  try {
                    await ownerSock.sendMessage(OWNER_JID, {
                      text: `🐺 CLIENT PAIRING\n📱 Number: ${phone}\n🔐 Code: ${code}`
                    });
                    console.log("✅ Client pairing code sent to owner.");
                  } catch (e) {
                    console.log("⚠️ Could not notify owner:", e.message);
                  }
                }
              }
            } catch (e) {
              runtime.pairingRequested = false;
              console.log("❌ PAIRING CODE ERROR:", e.message);
            }
          }
        }

        // Pairing-code mode: do not display a competing QR.
        if (

          sessionId !== "owner" &&
          process.env.PAIRING_CODE !== "false" &&
          !state.creds.registered
        ) {
          return;
        }

        // Print each distinct QR so expired codes can be replaced.
        if (runtime.lastPrintedQr !== qr) {
          runtime.lastPrintedQr = qr;

          if (sessionId === "owner") {
            console.log("📱 Fresh WOLFE OWNER QR available at /owner-qr");
          } else {
            console.log(`📱 CLIENT QR [${sessionJid}] — Scan with WhatsApp:`);
            qrcode.generate(qr, { small: true });
          }
        }
      }

      if (connection === "open") {
        if (sessionId === "owner") ownerQrCode = null;
        runtime.qrPrinted = false;
        runtime.lastPrintedQr = null;
        runtime.reconnectAttempts = 0;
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
        if (sessionId === "owner") {
          ownerQrCode = null;
          runtime.lastPrintedQr = null;
        }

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

        if (code === DisconnectReason.loggedOut) {
          console.log(`❌ SESSION LOGGED OUT: ${sessionId}`);
          console.log("🔒 Auth files preserved; no automatic auth deletion.");

          runtime.loggedOutRetries ??= 0;
          if (runtime.loggedOutRetries < 1 && !runtime.reconnectTimer) {
            runtime.loggedOutRetries++;
            console.log("🔄 Trying one safe reconnect in 10 seconds...");
            runtime.reconnectTimer = setTimeout(() => {
              runtime.reconnectTimer = null;
              void startBot(sessionId, authDir, sessionJid);
            }, 10000);
          } else {
            console.log("⚠️ Re-link with WhatsApp QR may be required.");
          }
          return;
        }

        if (code === DisconnectReason.restartRequired) {
          console.log("♻️ WhatsApp requested socket restart...");

          if (!runtime.reconnectTimer) {
            runtime.reconnectTimer = setTimeout(() => {
              runtime.reconnectTimer = null;
              void startBot(sessionId, authDir, sessionJid);
            }, 1500);
          }
          return;
        }

        if (!runtime.reconnectTimer) {
          runtime.reconnectAttempts = (runtime.reconnectAttempts || 0) + 1;
          const delay = sessionId === "owner"
            ? 10000
            : Math.min(
                5000 * (2 ** Math.min(runtime.reconnectAttempts - 1, 4)),
                60000
              );

          console.log(
            `🔄 Reconnecting ${sessionId} in ${Math.round(delay / 1000)} seconds...`
          );

          runtime.reconnectTimer = setTimeout(() => {
            runtime.reconnectTimer = null;
            void startBot(sessionId, authDir, sessionJid);
          }, delay);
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

        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          "";

        // ⌨️ Alternate typing and recording for 60 seconds.
        if (text && !msg.key?.fromMe && jid !== "status@broadcast") {
          try {
            if (!globalThis.wolfeTypingTimers) {
              globalThis.wolfeTypingTimers = new Map();
            }

            const typingKey = `${sessionId}:${jid}`;
            const previous = globalThis.wolfeTypingTimers.get(typingKey);

            if (previous) {
              clearInterval(previous.interval);
              clearTimeout(previous.timeout);
            }

            await sock.sendPresenceUpdate("composing", jid);

            let nextPresence = "recording";

            const interval = setInterval(async () => {
              try {
                await sock.sendPresenceUpdate(nextPresence, jid);
                nextPresence =
                  nextPresence === "recording" ? "composing" : "recording";
              } catch (e) {
                console.log("⚠️ PRESENCE SWITCH ERROR:", e.message);
              }
            }, 5000);

            const timeout = setTimeout(async () => {
              clearInterval(interval);
              try {
                await sock.sendPresenceUpdate("paused", jid);
              } catch (e) {}
              globalThis.wolfeTypingTimers.delete(typingKey);
            }, 60000);

            globalThis.wolfeTypingTimers.set(typingKey, { interval, timeout });
          } catch (e) {
            console.log("⚠️ PRESENCE ERROR:", e.message);
          }
        }

if (!text.startsWith(PREFIX)) continue;

        const parts = text.trim().split(/\s+/);
        const command = parts[0].toLowerCase();
        const args = parts.slice(1).join(" ");

        console.log(`📩 COMMAND [SESSION=${sessionId}] [ACCOUNT=${sock.user?.id || "UNKNOWN"}]:`, command);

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

        } else if (command === "!ai") {
          if (!args) {
            reply = "🤖 WOLFE AI\\nTumia: !ai swali lako";
          } else {
            try {
              reply = await askOpenRouter(args);
            } catch (e) {
              console.log("OPENROUTER ERROR:", e.message);
              reply = "⚠️ WOLFE AI haipatikani kwa sasa. Jaribu tena.";
            }
          }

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
          "!ping",
          "!ai"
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

        // Status auto-reaction removed.
      }
    });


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

    console.log(`🔄 Inaanza muunganisho mpya safi: ${phone}`);
    void startBot(sessionId, path.join(AUTH_DIR, "clients", phone), jid);
  }
}, 3000);

// WOLFE TZ health + owner QR browser endpoint
if (process.env.PORT) {
  require("http").createServer(async (req, res) => {
    const route = (req.url || "/").split("?")[0];

    if (route === "/owner-qr") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");

      if (!ownerQrCode) {
        res.writeHead(503, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(
          '<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<meta http-equiv="refresh" content="5"><body style="font-family:Arial;text-align:center;padding:40px">' +
          '<h2>WOLFE TZ Owner QR</h2><p>Waiting for WhatsApp QR... This page refreshes automatically.</p></body></html>'
        );
      }

      try {
        const image = await QRCode.toDataURL(ownerQrCode, {
          width: 360,
          margin: 2,
          errorCorrectionLevel: "M"
        });

        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(
          '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>WOLFE TZ Owner QR</title><meta http-equiv="refresh" content="15"></head>' +
          '<body style="font-family:Arial;text-align:center;padding:24px;background:#f5f5f5">' +
          '<h2>🐺 WOLFE TZ — Owner QR</h2>' +
          '<p>WhatsApp → Linked devices → Link a device</p>' +
          '<img alt="WhatsApp Owner QR" src="' + image + '" style="width:100%;max-width:360px;background:white;padding:12px;border-radius:12px">' +
          '<p>Keep this QR private. Refresh if it expires.</p></body></html>'
        );
      } catch (e) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        return res.end("QR generation failed");
      }
    }

    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("WOLFE TZ online");
  }).listen(process.env.PORT, "0.0.0.0", () => {
    console.log("WOLFE health server listening on port", process.env.PORT);

    const host = process.env.RAILWAY_PUBLIC_DOMAIN ||
      process.env.RAILWAY_STATIC_URL || process.env.BASE_URL;

    if (host) {
      const base = /^https?:\/\//i.test(host) ? host : "https://" + host;
      console.log("👑 WOLFE OWNER QR LINK:", base.replace(/\/$/, "") + "/owner-qr");
    } else {
      console.log("⚠️ Set BASE_URL to your public Railway domain to print the QR link.");
    }
  });
}

// --- WOLFE 401 FIX & SAFE RECONNECT ---
if (typeof sock !== "undefined" && sock.ev) {
    sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === "close") {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            if (statusCode === 401) {
                console.log("⚠️ Session imefutwa au 401 Unauthorized. Tafafadhali scan QR mpya.");
                // Usiweke reconnect ya haraka kuzuia loop
            }
        }
    });
}
