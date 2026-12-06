/**
 * Binq catering form → Telegram relay (Google Apps Script)
 * ─────────────────────────────────────────────────────────
 * The website's catering booking form sends each enquiry here, and this
 * script posts it into a Telegram group (Iqbal + Shiyun). The Telegram bot
 * key is stored privately in this script's settings — never in the website,
 * which anyone can read.
 *
 * ONE-TIME SETUP
 * 1. Telegram: message @BotFather → /newbot → follow the prompts.
 *    It replies with a bot TOKEN (looks like 123456789:ABC...). Keep it private.
 * 2. Telegram: create a group with Iqbal and Shiyun, add the new bot to it,
 *    then send any message in the group (e.g. "hello").
 * 3. Go to https://script.google.com → New project → delete what's there and
 *    paste this whole file. Name the project "Binq catering relay".
 * 4. Project Settings (gear icon) → Script Properties → Add property:
 *      TELEGRAM_BOT_TOKEN = <the token from step 1>
 *    Save.
 * 5. Back in the editor, pick "findChatId" in the function dropdown → Run
 *    (approve the permissions prompt). The log shows your group's chat id,
 *    a negative number like -1001234567890. Add another Script Property:
 *      TELEGRAM_CHAT_ID = <that number>
 * 6. Pick "sendTest" → Run. A test message should appear in the group.
 * 7. Deploy → New deployment → type "Web app".
 *      Execute as: Me      Who has access: Anyone
 *    Deploy → copy the "Web app URL" (ends in /exec).
 * 8. Paste that URL into TELEGRAM_RELAY_URL in
 *    src/components/catering-options.ts on the website.
 *
 * If you later edit this script, use Deploy → Manage deployments → edit →
 * Version: "New version", so the same URL keeps working.
 */

const PROPS = PropertiesService.getScriptProperties();

// Called by the website for every booking.
function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (data.botcheck) return ok_(); // spam bot filled the hidden field
    const message = String(data.message || "").slice(0, 3500); // Telegram limit is 4096
    if (!data.name || !message) return ok_();
    sendToTelegram_("🍧 New catering enquiry\n\n" + message);
  } catch (err) {
    console.error(err);
  }
  return ok_();
}

function sendToTelegram_(text) {
  const token = PROPS.getProperty("TELEGRAM_BOT_TOKEN");
  const chatId = PROPS.getProperty("TELEGRAM_CHAT_ID");
  if (!token || !chatId) throw new Error("Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Script Properties.");
  const res = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ chat_id: chatId, text: text }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) console.error("Telegram error: " + res.getContentText());
}

function ok_() {
  return ContentService.createTextOutput("ok");
}

// Setup helper (step 5): lists the chats the bot has seen, with their ids.
function findChatId() {
  const token = PROPS.getProperty("TELEGRAM_BOT_TOKEN");
  const res = UrlFetchApp.fetch("https://api.telegram.org/bot" + token + "/getUpdates");
  const updates = JSON.parse(res.getContentText()).result || [];
  if (!updates.length) console.log("No messages yet — send a message in the group, then run this again.");
  updates.forEach(function (u) {
    const chat = (u.message || u.my_chat_member || u.channel_post || {}).chat;
    if (chat) console.log((chat.title || chat.first_name) + "  →  chat id: " + chat.id);
  });
}

// Setup helper (step 6): sends a test message to the group.
function sendTest() {
  sendToTelegram_("✅ Binq catering form is connected. New enquiries will appear here.");
}
