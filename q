[1mdiff --git a/main.js b/main.js[m
[1mindex f7b3129a..82fab002 100755[m
[1m--- a/main.js[m
[1m+++ b/main.js[m
[36m@@ -74,10 +74,9 @@[m [mconst CLIENT_MENU = `[m
 ┃[m
 ┃  ◈ 𝐁𝐎𝐓 𝐒𝐘𝐒𝐓𝐄𝐌[m
 ┃[m
[31m-┃  🛡️ Anti-Delete   • ACTIVE[m
 ┃  👁️ Status View   • ACTIVE[m
 ┃  💜 Status React  • ACTIVE[m
[31m-┃  🤖 Auto Reply    • ACTIVE[m
[32m+[m[32m┃  🤖 Auto Reply    • INACTIVE[m
 ┃[m
 ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫[m
 ┃[m
[36m@@ -114,10 +113,9 @@[m [mconst OWNER_MENU = `[m
 ┃[m
 ┃  ◈ 𝐒𝐘𝐒𝐓𝐄𝐌 𝐒𝐓𝐀𝐓𝐔𝐒[m
 ┃[m
[31m-┃  🛡️ Anti-Delete   • ACTIVE[m
 ┃  👁️ Status View   • ACTIVE[m
 ┃  💜 Status React  • ACTIVE[m
[31m-┃  🤖 Auto Reply    • ACTIVE[m
[32m+[m[32m┃  🤖 Auto Reply    • INACTIVE[m
 ┃[m
 ┣━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┫[m
 ┃[m
[36m@@ -278,11 +276,12 @@[m [masync function startBot([m
     }[m
 [m
     sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {[m
[31m-      if (qr) {[m
[32m+[m[32m      if (qr && !runtime.qrPrinted) {[m
         // Owner uses pairing code when explicitly enabled.[m
         // Client QR handling remains unchanged.[m
         if (sessionId !== "owner" || process.env.PAIRING_CODE !== "true") {[m
[31m-          console.log("📱 Scan QR:");[m
[32m+[m[32m          runtime.qrPrinted = true;[m
[32m+[m[32m          console.log("📱 Scan QR (once):");[m
           qrcode.generate(qr, { small: true });[m
         }[m
       }[m
[36m@@ -339,8 +338,33 @@[m [masync function startBot([m
 [m
         if (code === DisconnectReason.loggedOut && sessionId === "owner") {[m
           console.log("❌ OWNER SESSION LOGGED OUT (401).");[m
[31m-          console.log("🛡️ Preserving owner auth files; manual session recovery may be required.");[m
[31m-          runtime.reconnectTimer = null;[m
[32m+[m[32m          console.log("🧹 Clearing rejected owner session for fresh pairing...");[m
[32m+[m
[32m+[m[32m          try {[m
[32m+[m[32m            if (fs.existsSync(authDir)) {[m
[32m+[m[32m              for (const file of fs.readdirSync(authDir)) {[m
[32m+[m[32m                const fullPath = path.join(authDir, file);[m
[32m+[m[32m                try {[m
[32m+[m[32m                  if (fs.lstatSync(fullPath).isFile()) {[m
[32m+[m[32m                    fs.unlinkSync(fullPath);[m
[32m+[m[32m                  }[m
[32m+[m[32m                } catch (e) {[m
[32m+[m[32m                  console.log("⚠️ Could not remove owner auth file:", file, e.message);[m
[32m+[m[32m                }[m
[32m+[m[32m              }[m
[32m+[m[32m            }[m
[32m+[m[32m          } catch (e) {[m
[32m+[m[32m            console.error("❌ Owner recovery failed:", e.message);[m
[32m+[m[32m            runtime.reconnectTimer = null;[m
[32m+[m[32m            return;[m
[32m+[m[32m          }[m
[32m+[m
[32m+[m[32m          runtime.pairingRequested = false;[m
[32m+[m[32m          runtime.qrPrinted = false;[m
[32m+[m[32m          runtime.reconnectTimer = setTimeout(() => {[m
[32m+[m[32m            runtime.reconnectTimer = null;[m
[32m+[m[32m            if (!runtime.stopping) startBot(sessionId, authDir, sessionJid);[m
[32m+[m[32m          }, 3000);[m
           return;[m
         }[m
 [m
[36m@@ -524,32 +548,28 @@[m [masync function startBot([m
           msg.message.videoMessage?.caption ||[m
           "";[m
 [m
[31m-        // ⌨️ START TYPING IMMEDIATELY FOR ANY INCOMING TEXT[m
[31m-        try {[m
[31m-          await sock.sendPresenceUpdate("composing", jid);[m
[31m-[m
[31m-          setTimeout(async () => {[m
[31m-            try {[m
[31m-              await sock.sendPresenceUpdate("paused", jid);[m
[31m-            } catch (e) {}[m
[31m-          }, 60000);[m
[31m-        } catch (e) {}[m
[31m-[m
[31m-        if (text && !text.startsWith(PREFIX) && !msg.key?.fromMe) {[m
[32m+[m[32m        // ⌨️ TYPE ONLY AFTER AN INCOMING TEXT MESSAGE[m
[32m+[m[32m        if (text && !msg.key?.fromMe && jid !== "status@broadcast") {[m
           try {[m
[31m-            const pausedUntil = aiHumanPause.get(jid) || 0;[m
[31m-            if (pausedUntil > Date.now()) {[m
[31m-              console.log("⏸️ AI SKIPPED — OWNER HUMAN MODE:", jid);[m
[31m-            } else {[m
[31m-              if (pausedUntil) aiHumanPause.delete(jid);[m
[31m-              const aiReply = getReply(text);[m
[31m-              if (aiReply) {[m
[31m-                await sock.sendMessage(jid, { text: aiReply });[m
[31m-                console.log("🤖 AI REPLY:", aiReply);[m
[31m-              }[m
[32m+[m[32m            await sock.sendPresenceUpdate("composing", jid);[m
[32m+[m
[32m+[m[32m            if (!globalThis.wolfeTypingTimers) {[m
[32m+[m[32m              globalThis.wolfeTypingTimers = new Map();[m
             }[m
[32m+[m
[32m+[m[32m            const typingKey = `${sessionId}:${jid}`;[m
[32m+[m[32m            clearTimeout(globalThis.wolfeTypingTimers.get(typingKey));[m
[32m+[m
[32m+[m[32m            const typingTimer = setTimeout(async () => {[m
[32m+[m[32m              try {[m
[32m+[m[32m                await sock.sendPresenceUpdate("paused", jid);[m
[32m+[m[32m              } catch (e) {}[m
[32m+[m[32m              globalThis.wolfeTypingTimers.delete(typingKey);[m
[32m+[m[32m            }, 60000);[m
[32m+[m
[32m+[m[32m            globalThis.wolfeTypingTimers.set(typingKey, typingTimer);[m
           } catch (e) {[m
[31m-            console.log("⚠️ AI REPLY ERROR:", e.message);[m
[32m+[m[32m            console.log("⚠️ TYPING ERROR:", e.message);[m
           }[m
         }[m
 [m
[36m@@ -561,16 +581,8 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
 [m
         console.log("📩 COMMAND:", command);[m
 [m
[31m-        // ❤️ Auto react disabled for incoming chat messages\n\n        // ⌨️ Typing - START NOW, STOP AFTER 60 SECONDS[m
[31m-        try {[m
[31m-          await sock.sendPresenceUpdate("composing", jid);[m
[31m-[m
[31m-          setTimeout(async () => {[m
[31m-            try {[m
[31m-              await sock.sendPresenceUpdate("paused", jid);[m
[31m-            } catch (e) {}[m
[31m-          }, 60000);[m
[31m-        } catch (e) {}[m
[32m+[m[32m        // ❤️ Auto react disabled for incoming chat messages[m
[32m+[m[32m        // Typing indicator will be handled separately.[m
 [m
         let reply = null;[m
 [m
[36m@@ -622,16 +634,16 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
             const ownerPhone = OWNER_JID.replace("@s.whatsapp.net", "");[m
 [m
             if (!phone || phone.length < 10) {[m
[31m-              reply = "❌ Tumia: !removeclient 2557XXXXXXXX";[m
[32m+[m[32m              reply = "❌ Usage: !removeclient 2557XXXXXXXX";[m
             } else if (phone === ownerPhone) {[m
[31m-              reply = "❌ Owner account haiwezi kuondolewa.";[m
[32m+[m[32m              reply = "❌ The owner account cannot be removed.";[m
             } else {[m
               const config = loadClientConfig();[m
               const clientJid = `${phone}@s.whatsapp.net`;[m
               const clientSessionId = `client:${phone}`;[m
 [m
               if (!config.clients?.[clientJid]) {[m
[31m-                reply = `⚠️ Client ${phone} hayupo kwenye list.`;[m
[32m+[m[32m                reply = `⚠️ Client ${phone} is not on the list.`;[m
               } else {[m
                 const runtime = sessionRuntime.get(clientSessionId);[m
 [m
[36m@@ -664,7 +676,7 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
                   `✅ CLIENT REMOVED\n\n📱 Number: ${phone}\n` +[m
                   `🔴 Session stopped\n` +[m
                   `🔒 Automatic reconnect blocked\n` +[m
[31m-                  `ℹ️ Authentication files zimeachwa bila kufutwa.`;[m
[32m+[m[32m                  `ℹ️ Authentication files were preserved.`;[m
               }[m
             }[m
           }[m
[36m@@ -677,9 +689,9 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
             const ownerPhone = OWNER_JID.replace("@s.whatsapp.net", "");[m
 [m
             if (!phone || phone.length < 10) {[m
[31m-              reply = "❌ Tumia: !addclient 2557XXXXXXXX";[m
[32m+[m[32m              reply = "❌ Usage: !addclient 2557XXXXXXXX";[m
             } else if (phone === ownerPhone) {[m
[31m-              reply = "❌ Owner account tayari ni WOLFE TZ owner.";[m
[32m+[m[32m              reply = "❌ This number is already the WOLFE TZ owner.";[m
             } else {[m
               const config = loadClientConfig();[m
               const clients = config.clients || {};[m
[36m@@ -706,8 +718,8 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
                   void startBot(clientSessionId, clientDir, clientJid);[m
 [m
                   reply =[m
[31m-                    `⚠️ Client ${phone} tayari yupo kwenye list.\\n` +[m
[31m-                    `🔄 Session haikuwa active; nimeanzisha connection upya.`;[m
[32m+[m[32m                    `⚠️ Client ${phone} is already on the list.\\n` +[m
[32m+[m[32m                    `🔄 The session was inactive; the connection has been restarted.`;[m
                 } else {[m
                   const activeSocket = sessionSockets.get(clientSessionId);[m
                   if (activeSocket && !runtime?.starting && !runtime?.stopping) {[m
[36m@@ -741,17 +753,17 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
                       }[m
                     }, 2000);[m
                     reply =[m
[31m-                      `🔄 Client ${phone}: pairing inaanza upya.\\n` +[m
[31m-                      `💾 Credentials za zamani zimehifadhiwa kama backup.\\n` +[m
[31m-                      `📱 Pairing code itategemea mafanikio ya connection.`;[m
[32m+[m[32m                      `🔄 Client ${phone}: pairing is restarting.\\n` +[m
[32m+[m[32m                      `💾 Previous credentials have been saved as a backup.\\n` +[m
[32m+[m[32m                      `📱 The pairing code depends on a successful connection.`;[m
                   } else {[m
                     reply =[m
[31m-                      `⚠️ Client ${phone} tayari anaanzishwa.\\n` +[m
[31m-                      `📡 Subiri connection ikamilike kisha jaribu tena.`;[m
[32m+[m[32m                      `⚠️ Client ${phone} is already starting.\\n` +[m
[32m+[m[32m                      `📡 Wait for the connection to complete, then try again.`;[m
                   }[m
                 }[m
               } else if (Object.keys(clients).length >= CLIENT_LIMIT) {[m
[31m-                reply = `❌ Client limit imefika: ${CLIENT_LIMIT}.`;[m
[32m+[m[32m                reply = `❌ Client limit reached: ${CLIENT_LIMIT}.`;[m
               } else {[m
                 config.clients[clientJid] = {[m
                   approved: true,[m
[36m@@ -779,8 +791,8 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
                   `🐺 WOLFE TZ CLIENT\\n\\n` +[m
                   `📱 Number: ${phone}\\n` +[m
                   `🟡 Session: STARTING\\n\\n` +[m
[31m-                  `🔐 Pairing code itatumwa kwa Owner.\\n` +[m
[31m-                  `👑 Mpe client code hiyo ili a-link WhatsApp yake.`;[m
[32m+[m[32m                  `🔐 The pairing code will be sent to the owner.\\n` +[m
[32m+[m[32m                  `👑 Give the client this code to link their WhatsApp.`;[m
               }[m
             }[m
           }[m
[36m@@ -821,7 +833,7 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
               "┃ ⚙️ Voice engine: Production\n" +[m
               "╰━━━━━━━━━━━━━━━━━━╯"[m
             : "╭━━〔 🔊 𝐓𝐓𝐒 〕━━╮\n" +[m
[31m-              "┃ Tumia: !tts <text>\n" +[m
[32m+[m[32m              "┃ Usage: !tts <text>\n" +[m
               "╰━━━━━━━━━━━━━━╯";[m
         }[m
 [m
[36m@@ -859,6 +871,122 @@[m [mif (!text.startsWith(PREFIX)) continue;[m
 [m
     // 🛡️ ANTI-DELETE — BAILEYS REVOKE[m
 [m
[32m+[m
[32m+[m[32m    // 🛡️ WOLFE ANTI-DELETE — TEXT + MEDIA RECOVERY[m
[32m+[m[32m    sock.ev.on("messages.update", async (updates) => {[m
[32m+[m[32m      for (const item of updates) {[m
[32m+[m[32m        const key = item.key;[m
[32m+[m[32m        const update = item.update || {};[m
[32m+[m
[32m+[m[32m        if (!key?.id || key.remoteJid === "status@broadcast") continue;[m
[32m+[m[32m        if (update.messageStubType !== 1) continue;[m
[32m+[m
[32m+[m[32m        const deletedKey = update.key || key;[m
[32m+[m[32m        const chatJid = deletedKey.remoteJid || key.remoteJid || "";[m
[32m+[m
[32m+[m[32m        const saved =[m
[32m+[m[32m          messageStore.get(`${chatJid}:${deletedKey.id}`) ||[m
[32m+[m[32m          messageStore.get(`${chatJid}:${key.id}`) ||[m
[32m+[m[32m          [...messageStore.values()].find(entry =>[m
[32m+[m[32m            entry.key?.id === deletedKey.id &&[m
[32m+[m[32m            (entry.key?.remoteJid === chatJid || entry.jid === chatJid)[m
[32m+[m[32m          );[m
[32m+[m
[32m+[m[32m        if (!saved) {[m
[32m+[m[32m          console.log("⚠️ WOLFE ANTI-DELETE: Original message not cached");[m
[32m+[m[32m          continue;[m
[32m+[m[32m        }[m
[32m+[m
[32m+[m[32m        const recipientJid = String([m
[32m+[m[32m          sessionId === "owner"[m
[32m+[m[32m            ? OWNER_JID[m
[32m+[m[32m            : (sessionJid || sock.user?.id || "")[m
[32m+[m[32m        ).replace(/:\d+(?=@s\.whatsapp\.net$)/, "");[m
[32m+[m
[32m+[m[32m        if (!recipientJid) {[m
[32m+[m[32m          console.log("⚠️ WOLFE ANTI-DELETE: Recipient missing");[m
[32m+[m[32m          continue;[m
[32m+[m[32m        }[m
[32m+[m
[32m+[m[32m        const senderJid = String([m
[32m+[m[32m          saved.senderPn ||[m
[32m+[m[32m          saved.participantPn ||[m
[32m+[m[32m          saved.key?.participant ||[m
[32m+[m[32m          saved.key?.remoteJid ||[m
[32m+[m[32m          ""[m
[32m+[m[32m        ).replace(/:\d+(?=@s\.whatsapp\.net$)/, "");[m
[32m+[m
[32m+[m[32m        const phone = senderJid[m
[32m+[m[32m          .replace("@s.whatsapp.net", "")[m
[32m+[m[32m          .replace(/\D/g, "");[m
[32m+[m
[32m+[m[32m        const senderName = String([m
[32m+[m[32m          saved.senderName || saved.pushName || "Unknown"[m
[32m+[m[32m        ).replace(/^@+/, "").trim();[m
[32m+[m
[32m+[m[32m        const message =[m
[32m+[m[32m          saved.message?.conversation ||[m
[32m+[m[32m          saved.message?.extendedTextMessage?.text ||[m
[32m+[m[32m          saved.message?.imageMessage?.caption ||[m
[32m+[m[32m          saved.message?.videoMessage?.caption ||[m
[32m+[m[32m          saved.message?.documentMessage?.caption ||[m
[32m+[m[32m          saved.text ||[m
[32m+[m[32m          "[Media/maandishi hayakupatikana]";[m
[32m+[m
[32m+[m[32m        const notice =[m
[32m+[m[32m          "🛡️ WOLFE ANTI-DELETE\n" +[m
[32m+[m[32m          "👤 Sender: " + senderName + "\n" +[m
[32m+[m[32m          (phone ? "📱 Namba: +" + phone + "\n" : "") +[m
[32m+[m[32m          "💬 Chat: " + chatJid + "\n" +[m
[32m+[m[32m          "🗑️ Ujumbe uliofutwa:\n" + message;[m
[32m+[m
[32m+[m[32m        try {[m
[32m+[m[32m          const media = saved.mediaBuffer;[m
[32m+[m[32m          const type = saved.mediaType;[m
[32m+[m[32m          const meta = saved.mediaMessage || {};[m
[32m+[m
[32m+[m[32m          if (Buffer.isBuffer(media) && media.length > 0) {[m
[32m+[m[32m            if (type === "imageMessage") {[m
[32m+[m[32m              await sock.sendMessage(recipientJid, {[m
[32m+[m[32m                image: media, caption: notice[m
[32m+[m[32m              });[m
[32m+[m[32m            } else if (type === "videoMessage") {[m
[32m+[m[32m              await sock.sendMessage(recipientJid, {[m
[32m+[m[32m                video: media, caption: notice[m
[32m+[m[32m              });[m
[32m+[m[32m            } else {[m
[32m+[m[32m              await sock.sendMessage(recipientJid, { text: notice });[m
[32m+[m
[32m+[m[32m              if (type === "audioMessage") {[m
[32m+[m[32m                await sock.sendMessage(recipientJid, {[m
[32m+[m[32m                  audio: media,[m
[32m+[m[32m                  mimetype: meta.mimetype || "audio/mpeg",[m
[32m+[m[32m                  ptt: Boolean(meta.ptt)[m
[32m+[m[32m                });[m
[32m+[m[32m              } else if (type === "documentMessage") {[m
[32m+[m[32m                await sock.sendMessage(recipientJid, {[m
[32m+[m[32m                  document: media,[m
[32m+[m[32m                  mimetype: meta.mimetype || "application/octet-stream",[m
[32m+[m[32m                  fileName: meta.fileName || "recovered-file"[m
[32m+[m[32m                });[m
[32m+[m[32m              } else if (type === "stickerMessage") {[m
[32m+[m[32m                await sock.sendMessage(recipientJid, { sticker: media });[m
[32m+[m[32m              }[m
[32m+[m[32m            }[m
[32m+[m[32m          } else {[m
[32m+[m[32m            await sock.sendMessage(recipientJid, { text: notice });[m
[32m+[m[32m            if (type) {[m
[32m+[m[32m              console.log("⚠️ WOLFE ANTI-DELETE: Media buffer unavailable:", type);[m
[32m+[m[32m            }[m
[32m+[m[32m          }[m
[32m+[m
[32m+[m[32m          console.log("✅ WOLFE ANTI-DELETE RECOVERY SENT:", deletedKey.id, type || "text");[m
[32m+[m[32m        } catch (err) {[m
[32m+[m[32m          console.log("❌ WOLFE ANTI-DELETE ERROR:", err.message);[m
[32m+[m[32m        }[m
[32m+[m[32m      }[m
[32m+[m[32m    });[m
[32m+[m
     // 👀 INSTANT STATUS VIEW + 💜 REACTION[m
     const processedStatuses = new Set();[m
 const notifiedStatusOwners = new Set();[m
[36m@@ -957,203 +1085,7 @@[m [mconst notifiedStatusOwners = new Set();[m
       }[m
     });[m
 [m
[31m-    sock.ev.on("messages.update", async (updates) => {[m
[31m-      for (const item of updates) {[m
[31m-        const key = item.key;[m
[31m-        const update = item.update || {};[m
[31m-[m
[31m-        // Ignore WhatsApp Status updates — they are NOT deleted messages[m
[31m-        if (key?.remoteJid === "status@broadcast") continue;[m
[31m-[m
[31m-        if (!key?.id) continue;[m
[31m-[m
[31m-        // WhatsApp/Baileys delete event observed on this connection[m
[31m-        if (update.messageStubType !== 1) continue;[m
[31m-[m
[31m-        const deletedKey = update.key || key;[m
[31m-[m
[31m-        console.log("🛡️ DELETE DETECTED:", deletedKey.id);[m
[31m-[m
[31m-        // Try original key first, then delete-event key[m
[31m-        const deletedChatJid = deletedKey.remoteJid || key.remoteJid || "";[m
[31m-        const saved =[m
[31m-          messageStore.get(`${deletedChatJid}:${deletedKey.id}`) ||[m
[31m-          messageStore.get(`${deletedChatJid}:${key.id}`) ||[m
[31m-          [...messageStore.values()].find([m
[31m-            entry =>[m
[31m-              entry.key?.id === deletedKey.id &&[m
[31m-              entry.jid === deletedChatJid[m
[31m-          );[m
[31m-[m
[31m-        if (!saved) {[m
[31m-          console.log("⚠️ Original message not found:", deletedKey.id);[m
[31m-          continue;[m
[31m-        }[m
[31m-[m
[31m-        const recipientJid = String([m
[31m-          sessionId === "owner"[m
[31m-            ? OWNER_JID[m
[31m-            : (sessionJid || sock.user?.id || "")[m
[31m-        ).replace(/:\d+(?=@s\.whatsapp\.net$)/, "");[m
[31m-[m
[31m-        const original =[m
[31m-          saved.message?.conversation ||[m
[31m-          saved.message?.extendedTextMessage?.text ||[m
[31m-          saved.message?.imageMessage?.caption ||[m
[31m-          saved.message?.videoMessage?.caption ||[m
[31m-          saved.message?.documentMessage?.caption ||[m
[31m-          "";[m
[31m-[m
[31m-        const senderJid =[m
[31m-          saved.senderPn ||[m
[31m-          saved.participantPn ||[m
[31m-          saved.key?.senderPn ||[m
[31m-          saved.key?.participantPn ||[m
[31m-          saved.key?.participant ||[m
[31m-          deletedKey.senderPn ||[m
[31m-          key.senderPn ||[m
[31m-          deletedKey.participant ||[m
[31m-          key.participant ||[m
[31m-          "";[m
[31m-[m
[31m-        const cleanJid = String(senderJid)[m
[31m-          .replace(/:\\d+(?=@s\\.whatsapp\\.net$)/, "");[m
[31m-[m
[31m-        const phone = cleanJid[m
[31m-          .replace("@s.whatsapp.net", "")[m
[31m-          .replace(/\\D/g, "");[m
[31m-[m
[31m-        const displayName =[m
[31m-          String(saved.senderName || saved.pushName || "User")[m
[31m-            .replace(/^@+/, "")[m
[31m-            .replace(/\\s+/g, " ")[m
[31m-            .trim() || "User";[m
[31m-[m
[31m-        const mentionJid =[m
[31m-          phone ? phone + "@s.whatsapp.net" : cleanJid;[m
[31m-[m
[31m-        try {[m
[31m-          if (!recipientJid) {[m
[31m-            console.log("⚠️ ANTI-DELETE: recipient JID missing");[m
[31m-            continue;[m
[31m-          }[m
[31m-[m
[31m-          let mediaBuffer = saved.mediaBuffer;[m
[31m-          let mediaType = saved.mediaType;[m
[31m-          let mediaContent = saved.message;[m
[31m-[m
[31m-          while (mediaContent && typeof mediaContent === "object") {[m
[31m-            mediaType = [[m
[31m-              "imageMessage",[m
[31m-              "videoMessage",[m
[31m-              "audioMessage",[m
[31m-              "documentMessage",[m
[31m-              "stickerMessage"[m
[31m-            ].find(type => mediaContent[type]) || null;[m
[31m-[m
[31m-            if (mediaType) {[m
[31m-              saved.mediaMessage = mediaContent[mediaType];[m
[31m-              break;[m
[31m-            }[m
[31m-[m
[31m-            mediaContent =[m
[31m-              mediaContent.ephemeralMessage?.message ||[m
[31m-              mediaContent.viewOnceMessage?.message ||[m
[31m-              mediaContent.viewOnceMessageV2?.message ||[m
[31m-              mediaContent.viewOnceMessageV2Extension?.message ||[m
[31m-              mediaContent.documentWithCaptionMessage?.message;[m
[31m-          }[m
[31m-[m
[31m-          if (!Buffer.isBuffer(mediaBuffer) && mediaType) {[m
[31m-            try {[m
[31m-              console.log("🔄 ANTI-DELETE: retrying media download:", mediaType);[m
[31m-[m
[31m-              const recovered = await downloadMediaMessage([m
[31m-                { key: saved.key, message: saved.message },[m
[31m-                "buffer",[m
[31m-                {},[m
[31m-                {[m
[31m-                  logger: P({ level: "silent" }),[m
[31m-                  reuploadRequest: sock.updateMediaMessage[m
[31m-                }[m
[31m-              );[m
[31m-[m
[31m-              if (Buffer.isBuffer(recovered)) {[m
[31m-                mediaBuffer = recovered;[m
[31m-                saved.mediaBuffer = recovered;[m
[31m-                saved.mediaType = mediaType;[m
[31m-                console.log("✅ ANTI-DELETE: media recovered:", mediaType, recovered.length);[m
[31m-              }[m
[31m-            } catch (err) {[m
[31m-              console.log("❌ ANTI-DELETE MEDIA RETRY FAILED:", err.message);[m
[31m-            }[m
[31m-          }[m
[31m-          const mentionText =[m
[31m-            "🗑️ @" + phone +[m
[31m-            " (" + displayName + ") deleted message\n" +[m
[31m-            "💬 " + (original || (mediaType ? "[Deleted media]" : "[MEDIA NOT CACHED]"));[m
[31m-[m
[31m-          const mentionOptions = {[m
[31m-            text: mentionText,[m
[31m-            mentions: mentionJid ? [mentionJid] : [][m
[31m-          };[m
[31m-[m
[31m-          if (!Buffer.isBuffer(mediaBuffer) || !mediaType) {[m
[31m-            await sock.sendMessage(recipientJid, mentionOptions);[m
[31m-          } else if (mediaType === "imageMessage") {[m
[31m-            await sock.sendMessage(recipientJid, {[m
[31m-              image: mediaBuffer,[m
[31m-              caption: mentionText,[m
[31m-              mentions: mentionJid ? [mentionJid] : [][m
[31m-            });[m
[31m-          } else if (mediaType === "videoMessage") {[m
[31m-            await sock.sendMessage(recipientJid, {[m
[31m-              video: mediaBuffer,[m
[31m-              caption: mentionText,[m
[31m-              mentions: mentionJid ? [mentionJid] : [][m
[31m-            });[m
[31m-          } else if (mediaType === "audioMessage") {[m
[31m-            await sock.sendMessage(recipientJid, mentionOptions);[m
[31m-            await sock.sendMessage(recipientJid, {[m
[31m-              audio: mediaBuffer,[m
[31m-              mimetype: saved.mediaMessage?.mimetype || "audio/ogg; codecs=opus",[m
[31m-              ptt: Boolean(saved.mediaMessage?.ptt)[m
[31m-            });[m
[31m-          } else if (mediaType === "documentMessage") {[m
[31m-            await sock.sendMessage(recipientJid, {[m
[31m-              document: mediaBuffer,[m
[31m-              mimetype: saved.mediaMessage?.mimetype || "application/octet-stream",[m
[31m-              fileName: saved.mediaMessage?.fileName || "restored-file",[m
[31m-              caption: mentionText[m
[31m-            });[m
[31m-          } else if (mediaType === "stickerMessage") {[m
[31m-            await sock.sendMessage(recipientJid, mentionOptions);[m
[31m-            await sock.sendMessage(recipientJid, { sticker: mediaBuffer });[m
[31m-          } else {[m
[31m-            await sock.sendMessage(recipientJid, mentionOptions);[m
[31m-          }[m
[31m-[m
[31m-          console.log("✅ ANTI-DELETE NOTICE SENT");[m
[31m-          console.log("👤 NAME:", displayName);[m
[31m-          console.log("📌 SESSION:", sessionId);[m
[31m-        } catch (e) {[m
[31m-          console.log("❌ ANTI-DELETE ERROR:", e.message);[m
[31m-        }[m
[31m-[m
[31m-        const savedCacheKey = `${saved.jid}:${saved.key.id}`;[m
[31m-[m
[31m-        if (saved.mediaBuffer) {[m
[31m-          mediaCacheBytes = Math.max([m
[31m-            0,[m
[31m-            mediaCacheBytes - saved.mediaBuffer.length[m
[31m-          );[m
[31m-        }[m
[31m-[m
[31m-        messageStore.delete(savedCacheKey);[m
[31m-      }[m
[31m-    });[m
 [m
[31m-    // 🛡️ ANTI-DELETE — TEXT + SENDER ID[m
 [m
 [m
   } catch (err) {[m
