import "./style.css";
import { SpeechRecognition } from "@capgo/capacitor-speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

const app = document.querySelector("#app");

const API_URL = "https://ultron-mobile-cloud.onrender.com/api/chat";
function createSessionId() {
  let id = localStorage.getItem("ultronSessionId");
  if (!id) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    id = "ultron-" + Array.from(bytes,
      b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem("ultronSessionId", id);
  }
  return id;
}
const SESSION_ID = createSessionId();

let isListening = false;
let isSpeaking = false;
let voiceLoopEnabled = false;
let reminderTimers = [];

const defaultSettings = {
  language: "auto",
  voiceEnabled: true,
  voiceSpeed: 0.95,
  theme: "dark"
};

let settings = Object.assign({}, defaultSettings);

try {
  const savedSettings = JSON.parse(localStorage.getItem("ultronSettings") || "null");
  if (savedSettings) settings = Object.assign({}, defaultSettings, savedSettings);
} catch (error) {
  console.log("Settings load error:", error);
}


app.innerHTML = `
<div class="ultron-app">

  <header class="topbar">
    <button class="menu-btn" id="menuBtn">☰</button>
    <div class="brand">
      <h1>ULTRON</h1>
      <p><span class="online-dot"></span> CLOUD SYSTEM ONLINE</p>
    </div>
    <div class="system-icon">U</div>
  </header>

  <main class="dashboard">

    <section class="hud-section">
      <div class="hud-ring ring-one"></div>
      <div class="hud-ring ring-two"></div>
      <div class="hud-ring ring-three"></div>

      <div class="avatar-stage" id="avatarStage" data-state="ready"
           role="img" aria-label="ULTRON animated AI avatar">
        <div class="avatar-orbit"></div>
        <div class="avatar-face">
          <div class="avatar-eyes"><i></i><i></i></div>
          <div class="avatar-mouth"></div>
        </div>
        <span class="avatar-caption">ULTRON AI</span>
      </div>

      <div class="core-status" id="coreStatus">
        SYSTEM READY
      </div>

      <div class="hud-label label-top">NEURAL CORE</div>
      <div class="hud-label label-left">AI ACTIVE</div>
      <div class="hud-label label-right">CLOUD LINK</div>
    </section>

    <section class="system-panel">
      <div class="panel-heading">
        <span>SYSTEM STATUS</span>
        <span class="status-online">● ONLINE</span>
      </div>

      <div class="status-grid">
        <div class="status-card">
          <small>AI ENGINE</small>
          <strong>ACTIVE</strong>
        </div>
        <div class="status-card">
          <small>NETWORK</small>
          <strong>CONNECTED</strong>
        </div>
        <div class="status-card">
          <small>VOICE</small>
          <strong id="voiceStatus">READY</strong>
        </div>
        <div class="status-card">
          <small>SECURITY</small>
          <strong>PROTECTED</strong>
        </div>
      </div>
    </section>

    <section class="quick-actions">
      <button class="action-card" id="chatShortcut">
        <span>◈</span>
        <strong>AI CHAT</strong>
      </button>

      <button class="action-card" id="voiceShortcut">
        <span>◎</span>
        <strong>VOICE</strong>
      </button>

      <button class="action-card" id="memoryShortcut">
        <span>◉</span>
        <strong>MEMORY</strong>
      </button>

      <button class="action-card" id="settingsShortcut">
        <span>⚙</span>
        <strong>SETTINGS</strong>
      </button>

      <button class="action-card" id="tasksShortcut">
        <span>◷</span>
        <strong>TASKS & ACTIONS</strong>
      </button>
    </section>

    <section class="chat-section" id="chatSection">
      <div class="chat-heading">
        <div>
          <h2>ULTRON AI</h2>
          <p>Cloud Intelligence Interface</p>
        </div>
        <span class="chat-indicator">● LIVE</span>
      </div>

      <div class="chat-messages" id="chatMessages">
        <div class="message ai-message">
          <div class="message-tag">ULTRON</div>
          Hello! I am ULTRON. আপনার কী সাহায্য প্রয়োজন?
        </div>
      </div>

      <div class="chat-input-area">
        <input
          id="messageInput"
          type="text"
          placeholder="Ask ULTRON anything..."
          autocomplete="off"
        />

        <button id="voiceBtn" class="voice-btn">🎙</button>
        <button id="sendBtn" class="send-btn">➤</button>
      </div>

      <button id="stopVoiceBtn" class="stop-voice">
        STOP SPEAKING
      </button>
    </section>

    <section class="extra-panel" id="extraPanel">
      <h3>ULTRON CONTROL CENTER</h3>
      <p id="extraText">Select a feature to continue.</p>

      <div id="settingsPanel" class="settings-panel" hidden>
        <label class="setting-row">
          <span>Language</span>
          <select id="languageSetting">
            <option value="auto">Auto detect</option>
            <option value="bn-BD">বাংলা</option>
            <option value="en-US">English</option>
            <option value="hi-IN">हिन्दी</option>
          </select>
        </label>

        <label class="setting-row">
          <span>Voice response</span>
          <input id="voiceEnabledSetting" type="checkbox">
        </label>

        <label class="setting-row">
          <span>Voice speed: <output id="voiceSpeedValue">0.95</output></span>
          <input id="voiceSpeedSetting" type="range" min="0.7" max="1.3" step="0.05">
        </label>

        <label class="setting-row">
          <span>Theme</span>
          <select id="themeSetting">
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>

        <p id="settingsSaved">Settings are saved on this device.</p>
      </div>

      <div id="memoryPanel" class="memory-panel" hidden>
        <div class="memory-actions">
          <button id="refreshMemoryBtn" type="button">↻ REFRESH</button>
          <button id="clearMemoryBtn" type="button">CLEAR MEMORY</button>
          <button id="backupMemoryBtn" type="button">BACKUP</button>
          <button id="restoreMemoryBtn" type="button">RESTORE</button>
          <input id="restoreMemoryFile" type="file" accept="application/json" hidden>
        </div>
        <p id="memoryStatus">Loading cloud memory...</p>
        <div id="memoryList" class="memory-list"></div>
      </div>
    </section>


    <section class="extra-panel" id="taskPanel">
      <h3>SCHEDULED REMINDERS</h3>
      <p>Reminders run while ULTRON remains open.</p>
      <div class="task-form">
        <input id="reminderText" type="text" maxlength="120"
               placeholder="Reminder title">
        <input id="reminderTime" type="datetime-local">
        <button id="addReminderBtn" type="button">ADD REMINDER</button>
      </div>
      <div id="reminderList" class="reminder-list"></div>
      <hr>

      <div class="coding-panel" id="codingPanel">
        <h3>TERMUX AI CODING ASSISTANT</h3>
        <textarea id="codingTask" rows="3" maxlength="4000"
          placeholder="কী কোড তৈরি বা ঠিক করতে হবে?"></textarea>
        <textarea id="codingSource" rows="5" maxlength="12000"
          placeholder="প্রয়োজনে বর্তমান কোড এখানে পেস্ট করো"></textarea>
        <button id="codingAskBtn" type="button">ASK CODING ASSISTANT</button>
        <pre id="codingReply" aria-live="polite"></pre>
        <p>কোড নিজে থেকে চালানো বা ফাইলে বসানো হবে না। আগে দেখে নেবে।</p>
      </div>
      <div class="permission-panel">
        <h3>PHONE PERMISSIONS</h3>
        <button id="permissionBtn" type="button">REQUEST PERMISSIONS</button>
        <p id="permissionStatus" aria-live="polite"></p>
      </div>

      <h3>QUICK NAVIGATION</h3>
      <p>Choose a screen to open. ULTRON asks before navigating.</p>
      <div class="verified-actions">
        <button type="button" data-safe-action="chat">OPEN CHAT</button>
        <button type="button" data-safe-action="memory">OPEN MEMORY</button>
        <button type="button" data-safe-action="settings">OPEN SETTINGS</button>
      </div>
      <p id="actionStatus" aria-live="polite"></p>
    </section>

  </main>

  <nav class="bottom-nav">
    <button class="nav-item active" data-page="home">⌂<small>HOME</small></button>
    <button class="nav-item" data-page="dashboard">◫<small>DASHBOARD</small></button>
    <button class="nav-item" data-page="memory">◉<small>MEMORY</small></button>
    <button class="nav-item" data-page="settings">⚙<small>SETTINGS</small></button>
  </nav>

</div>
`;

const $ = (id) => document.getElementById(id);

function applySettings() {
  $("languageSetting").value = settings.language;
  $("voiceEnabledSetting").checked = settings.voiceEnabled;
  $("voiceSpeedSetting").value = settings.voiceSpeed;
  $("voiceSpeedValue").textContent = Number(settings.voiceSpeed).toFixed(2);
  $("themeSetting").value = settings.theme;
  document.body.classList.toggle("light-theme", settings.theme === "light");
}

function saveSettings() {
  settings.language = $("languageSetting").value;
  settings.voiceEnabled = $("voiceEnabledSetting").checked;
  settings.voiceSpeed = Number($("voiceSpeedSetting").value);
  settings.theme = $("themeSetting").value;

  try {
    localStorage.setItem("ultronSettings", JSON.stringify(settings));
    $("settingsSaved").textContent = "✓ Settings saved on this device.";
  } catch (error) {
    $("settingsSaved").textContent = "Could not save settings.";
    console.log("Settings save error:", error);
  }

  applySettings();
}



function setStatus(text) {
  $("coreStatus").textContent = text;
  const avatar = $("avatarStage");
  if (avatar) {
    const state = /LISTEN/i.test(text) ? "listening"
      : /THINK/i.test(text) ? "thinking"
      : /VOICE RESPONSE/i.test(text) ? "speaking"
      : /ERROR/i.test(text) ? "error" : "ready";
    avatar.dataset.state = state;
  }
}

function addMessage(text, type = "ai") {
  const message = document.createElement("div");
  message.className = `message ${type}-message`;

  const tag = document.createElement("div");
  tag.className = "message-tag";
  tag.textContent = type === "user" ? "YOU" : "ULTRON";

  const content = document.createElement("div");
  content.textContent = text;

  message.append(tag, content);
  $("chatMessages").appendChild(message);
  $("chatMessages").scrollTop = $("chatMessages").scrollHeight;
}

async function speakReply(text) {
  try {
    isSpeaking = true;
    setStatus("VOICE RESPONSE");

    if (!settings.voiceEnabled) {
      isSpeaking = false;
      setStatus("SYSTEM READY");
      return;
    }

    const detectedLanguage = /[\u0980-\u09FF]/.test(text)
      ? "bn-BD"
      : /[\u0900-\u097F]/.test(text)
        ? "hi-IN"
        : "en-US";

    const language = settings.language === "auto"
      ? detectedLanguage
      : settings.language;

    await TextToSpeech.speak({
      text,
      lang: language,
      rate: settings.voiceSpeed,
      pitch: 1.0,
      volume: 1.0
    });
  } catch (error) {
    console.log("TTS error:", error);
  } finally {
    isSpeaking = false;
    setStatus("SYSTEM READY");
  }
}

async function loadMemory() {
  $("settingsPanel").hidden = true;
  $("memoryPanel").hidden = false;
  $("extraText").textContent = "Your ULTRON cloud conversation history.";
  $("memoryStatus").textContent = "Loading cloud memory...";
  $("memoryList").replaceChildren();

  try {
    const response = await fetch(
      "https://ultron-mobile-cloud.onrender.com/api/memory/" +
      encodeURIComponent(SESSION_ID)
    );
    if (!response.ok) throw new Error("Memory request failed");

    const data = await response.json();
    const messages = Array.isArray(data.messages) ? data.messages : [];

    $("memoryList").replaceChildren();

    if (!messages.length) {
      $("memoryStatus").textContent = "No saved conversations yet.";
      return;
    }

    $("memoryStatus").textContent = messages.length + " saved messages";

    messages.forEach((item) => {
      const card = document.createElement("article");
      card.className = "memory-entry";

      const role = document.createElement("strong");
      role.textContent = item.role === "user" ? "YOU" : "ULTRON";

      const content = document.createElement("p");
      content.textContent = item.content || "";

      const time = document.createElement("small");
      if (item.created_at) {
        const date = new Date(item.created_at);
        time.textContent = isNaN(date.getTime())
          ? "" : date.toLocaleString();
      }

      card.append(role, content, time);
      $("memoryList").appendChild(card);
    });
  } catch (error) {
    console.error("Memory load error:", error);
    $("memoryStatus").textContent =
      "Could not load cloud memory. Please try again.";
  }
}

async function clearMemory() {
  if (!window.confirm("Clear all saved ULTRON conversations for this session?")) {
    return;
  }

  $("clearMemoryBtn").disabled = true;
  $("memoryStatus").textContent = "Clearing cloud memory...";

  try {
    const response = await fetch(
      "https://ultron-mobile-cloud.onrender.com/api/memory/" +
      encodeURIComponent(SESSION_ID),
      { method: "DELETE" }
    );
    if (!response.ok) throw new Error("Clear memory request failed");

    $("memoryList").replaceChildren();
    $("memoryStatus").textContent = "Cloud memory cleared.";
  } catch (error) {
    console.error("Memory clear error:", error);
    $("memoryStatus").textContent = "Could not clear memory.";
  } finally {
    $("clearMemoryBtn").disabled = false;
  }
}

async function sendMessage() {
  const input = $("messageInput");
  const message = input.value.trim();

  if (!message) return;

  addMessage(message, "user");
  input.value = "";

  setStatus("THINKING...");
  $("sendBtn").disabled = true;

  const loading = document.createElement("div");
  loading.className = "message ai-message";
  loading.textContent = "ULTRON is thinking...";
  $("chatMessages").appendChild(loading);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message,
        session_id: SESSION_ID
      })
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();
    loading.remove();

    const reply = data.reply || "I could not generate a response.";
    addMessage(reply, "ai");

    setStatus("SYSTEM READY");
    await speakReply(reply);

  } catch (error) {
    loading.remove();

    addMessage(
      "Cloud connection failed. Please check your internet or try again.",
      "ai"
    );

    console.error(error);
    setStatus("CONNECTION ERROR");

  } finally {
    $("sendBtn").disabled = false;
  }
}

async function startVoice() {
  if (voiceLoopEnabled) {
    voiceLoopEnabled = false;
    setStatus("VOICE STOPPING");
    return;
  }

  try {
    const permission = await SpeechRecognition.requestPermissions();
    if (permission.speechRecognition !== "granted") {
      throw new Error("Speech permission not granted");
    }

    voiceLoopEnabled = true;
    isListening = true;
    $("voiceStatus").textContent = "VOICE LOOP";
    setStatus("LISTENING...");

    while (voiceLoopEnabled) {
      try {
        const result = await SpeechRecognition.start({
          language: settings.language === "auto"
            ? (navigator.language || "bn-BD")
            : settings.language,
          maxResults: 1,
          popup: true,
          partialResults: false
        });

        if (!voiceLoopEnabled) break;

        const transcript = result.matches?.[0];
        if (transcript) {
          $("messageInput").value = transcript;
          await sendMessage();
        }
      } catch (recognitionError) {
        console.log("Recognition cycle:", recognitionError);
        if (voiceLoopEnabled) await new Promise(resolve => setTimeout(resolve, 900));
      }
    }
  } catch (error) {
    console.error("Voice error:", error);
    addMessage("Voice input could not start. Check microphone permission.", "ai");
    setStatus("VOICE ERROR");
  } finally {
    voiceLoopEnabled = false;
    isListening = false;
    $("voiceStatus").textContent = "READY";
    if (!$("coreStatus").textContent.includes("ERROR")) {
      setStatus("SYSTEM READY");
    }
  }
}

async function stopVoice() {
  voiceLoopEnabled = false;
  isListening = false;
  try {
    await SpeechRecognition.stop();
  } catch (error) {
    console.log("Speech stop:", error);
  }
  try {
    await TextToSpeech.stop();
    isSpeaking = false;
    setStatus("SYSTEM READY");
  } catch (error) {
    console.log(error);
  }
}



// ULTRON_SAFE_UPGRADE_V1
async function backupMemory() {
  const status = $("memoryStatus");
  try {
    status.textContent = "Creating backup...";
    const url = "https://ultron-mobile-cloud.onrender.com/api/memory/" +
      encodeURIComponent(SESSION_ID) + "/backup";
    const response = await fetch(url);
    if (!response.ok) throw new Error("Backup request failed");
    const data = await response.json();
    const blob = new Blob([JSON.stringify(data, null, 2)],
      { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = "ultron-memory-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
    status.textContent = "Backup file created.";
  } catch (error) {
    console.error(error);
    status.textContent = "Backup failed. Check connection.";
  }
}

function chooseMemoryRestore() {
  $("restoreMemoryFile").click();
}

async function restoreMemoryFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!window.confirm("এই Backup-এর কথোপকথন বর্তমান Memory-তে যোগ করবে?")) {
    event.target.value = "";
    return;
  }
  try {
    const backup = JSON.parse(await file.text());
    if (!Array.isArray(backup.messages) || backup.messages.length < 1 ||
        backup.messages.length > 100) {
      throw new Error("Invalid backup format");
    }
    $("memoryStatus").textContent = "Restoring backup...";
    const url = "https://ultron-mobile-cloud.onrender.com/api/memory/" +
      encodeURIComponent(SESSION_ID) + "/restore";
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: backup.messages })
    });
    if (!response.ok) throw new Error("Restore request failed");
    const result = await response.json();
    $("memoryStatus").textContent =
      "Restored " + result.count + " messages (added to existing memory).";
    await loadMemory();
  } catch (error) {
    console.error(error);
    $("memoryStatus").textContent = "Restore failed: invalid file or connection.";
  } finally {
    event.target.value = "";
  }
}

async function askCodingAssistant() {
  const task = $("codingTask").value.trim();
  const code = $("codingSource").value;
  if (task.length < 3) {
    $("codingReply").textContent = "আগে কাজের বিবরণ লেখো।";
    return;
  }
  const button = $("codingAskBtn");
  button.disabled = true;
  $("codingReply").textContent = "ULTRON is preparing a coding answer...";
  try {
    const response = await fetch(
      "https://ultron-mobile-cloud.onrender.com/api/coding",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, code })
      }
    );
    if (!response.ok) throw new Error("Coding request failed: " + response.status);
    const result = await response.json();
    $("codingReply").textContent = result.reply || "No coding response.";
  } catch (error) {
    console.error(error);
    $("codingReply").textContent =
      "Coding assistant connection failed. Check the cloud backend.";
  } finally {
    button.disabled = false;
  }
}

async function requestPhonePermissions() {
  const messages = [];
  try {
    const mic = await SpeechRecognition.requestPermissions();
    messages.push("Microphone/Speech: " +
      (mic.speechRecognition || "permission response received"));
  } catch (error) {
    messages.push("Microphone permission unavailable: " + error.message);
  }
  try {
    if ("Notification" in window) {
      const result = await Notification.requestPermission();
      messages.push("Notifications: " + result);
    } else {
      messages.push("Notifications are not supported in this WebView.");
    }
  } catch (error) {
    messages.push("Notification permission unavailable: " + error.message);
  }
  $("permissionStatus").textContent = messages.join(" | ");
}

// REMINDERS: local-device reminders while this app is running.
const REMINDER_KEY = "ultronReminders";

function getReminders() {
  try {
    const value = JSON.parse(localStorage.getItem(REMINDER_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveReminders(items) {
  localStorage.setItem(REMINDER_KEY, JSON.stringify(items));
}

function showReminder(item) {
  if (Notification.permission === "granted") {
    new Notification("ULTRON Reminder", { body: item.title });
  } else {
    window.alert("ULTRON Reminder: " + item.title);
  }
}

function scheduleReminders() {
  reminderTimers.forEach(clearTimeout);
  reminderTimers = [];

  const items = getReminders();
  const now = Date.now();

  items.forEach(item => {
    if (item.done) return;
    const delay = new Date(item.when).getTime() - now;
    if (delay <= 0) return;

    const targetTime = new Date(item.when).getTime();
    const timer = setTimeout(() => {
      if (Date.now() < targetTime) {
        scheduleReminders();
        return;
      }
      showReminder(item);
      item.done = true;
      saveReminders(getReminders().map(x => x.id === item.id ? item : x));
      renderReminders();
    }, Math.min(delay, 2147480000));

    reminderTimers.push(timer);
  });
}

function renderReminders() {
  const list = $("reminderList");
  if (!list) return;
  list.replaceChildren();

  getReminders().forEach(item => {
    const row = document.createElement("div");
    row.className = "reminder-item";

    const label = document.createElement("span");
    label.textContent = item.title + " — " +
      new Date(item.when).toLocaleString() +
      (item.done ? " (DONE)" : "");

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "DELETE";
    remove.addEventListener("click", () => {
      saveReminders(getReminders().filter(x => x.id !== item.id));
      renderReminders();
      scheduleReminders();
    });

    row.append(label, remove);
    list.appendChild(row);
  });
}

$("addReminderBtn").addEventListener("click", async () => {
  const title = $("reminderText").value.trim();
  const when = $("reminderTime").value;

  if (!title || !when || new Date(when).getTime() <= Date.now()) {
    $("actionStatus").textContent = "Enter a title and a future date/time.";
    return;
  }

  if ("Notification" in window && Notification.permission === "default") {
    try { await Notification.requestPermission(); } catch {}
  }

  const items = getReminders();
  items.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    title,
    when: new Date(when).toISOString(),
    done: false
  });

  saveReminders(items);
  $("reminderText").value = "";
  $("reminderTime").value = "";
  renderReminders();
  scheduleReminders();
  $("actionStatus").textContent = "Reminder saved on this device.";
});

document.querySelectorAll("[data-safe-action]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.safeAction;
    const labels = {
      chat: "Open the ULTRON chat?",
      memory: "Open saved ULTRON memory?",
      settings: "Open ULTRON settings?"
    };

    if (!labels[action] || !window.confirm(labels[action])) return;

    if (action === "chat") {
      $("chatSection").scrollIntoView({ behavior: "smooth" });
    } else if (action === "memory") {
      loadMemory();
      $("extraPanel").scrollIntoView({ behavior: "smooth" });
    } else if (action === "settings") {
      $("memoryPanel").hidden = true;
      $("settingsPanel").hidden = false;
      $("extraPanel").scrollIntoView({ behavior: "smooth" });
    }

    $("actionStatus").textContent = "Confirmed action completed.";
  });
});

renderReminders();
scheduleReminders();

$("languageSetting").addEventListener("change", saveSettings);
$("voiceEnabledSetting").addEventListener("change", saveSettings);
$("voiceSpeedSetting").addEventListener("input", () => {
  $("voiceSpeedValue").textContent = Number($("voiceSpeedSetting").value).toFixed(2);
  saveSettings();
});
$("themeSetting").addEventListener("change", saveSettings);
applySettings();

$("sendBtn").addEventListener("click", sendMessage);

$("messageInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") sendMessage();
});

$("voiceBtn").addEventListener("click", startVoice);
$("voiceShortcut").addEventListener("click", startVoice);
$("stopVoiceBtn").addEventListener("click", stopVoice);

$("chatShortcut").addEventListener("click", () => {
  $("chatSection").scrollIntoView({ behavior: "smooth" });
  $("messageInput").focus();
});

$("memoryShortcut").addEventListener("click", () => {
  loadMemory();
  $("extraPanel").scrollIntoView({ behavior: "smooth" });
});

$("refreshMemoryBtn").addEventListener("click", loadMemory);

$("backupMemoryBtn").addEventListener("click", backupMemory);
$("restoreMemoryBtn").addEventListener("click", chooseMemoryRestore);
$("restoreMemoryFile").addEventListener("change", restoreMemoryFile);
$("codingAskBtn").addEventListener("click", askCodingAssistant);
$("permissionBtn").addEventListener("click", requestPhonePermissions);

$("clearMemoryBtn").addEventListener("click", clearMemory);

$("tasksShortcut").addEventListener("click", () => {
  $("taskPanel").scrollIntoView({ behavior: "smooth" });
});

$("settingsShortcut").addEventListener("click", () => {
  $("extraText").textContent = "Configure your ULTRON experience.";
  $("memoryPanel").hidden = true;
  $("settingsPanel").hidden = false;
  $("extraPanel").scrollIntoView({ behavior: "smooth" });
});

$("menuBtn").addEventListener("click", () => {
  $("extraPanel").scrollIntoView({ behavior: "smooth" });
});

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    const page = button.dataset.page;

    if (page === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (page === "dashboard") {
      $("chatSection").scrollIntoView({ behavior: "smooth" });
    } else {
      if (page === "settings") {
        $("memoryPanel").hidden = true;
        $("extraText").textContent = "Configure your ULTRON experience.";
        $("settingsPanel").hidden = false;
      } else if (page === "memory") {
        loadMemory();
      } else {
        $("settingsPanel").hidden = true;
        $("memoryPanel").hidden = true;
        $("extraText").textContent = page.toUpperCase() + " interface selected.";
      }
      $("extraPanel").scrollIntoView({ behavior: "smooth" });
    }
  });
});
