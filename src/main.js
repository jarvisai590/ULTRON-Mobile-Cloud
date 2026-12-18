import "./style.css";
import { SpeechRecognition } from "@capgo/capacitor-speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

const app = document.querySelector("#app");

const API_URL = "https://ultron-mobile-cloud.onrender.com/api/chat";
const SESSION_ID = "ultron-mobile";

let isListening = false;
let isSpeaking = false;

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

      <div class="core">
        <div class="core-inner">
          <span>U</span>
        </div>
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

function setStatus(text) {
  $("coreStatus").textContent = text;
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

    const language = /[\u0980-\u09FF]/.test(text)
      ? "bn-BD"
      : /[\u0900-\u097F]/.test(text)
        ? "hi-IN"
        : "en-US";

    await TextToSpeech.speak({
      text,
      lang: language,
      rate: 0.95,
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
  if (isListening) return;

  try {
    setStatus("VOICE ACTIVATING...");
    $("voiceStatus").textContent = "STARTING";

    const permission =
      await SpeechRecognition.requestPermissions();

    if (permission.speechRecognition !== "granted") {
      throw new Error("Speech permission not granted");
    }

    isListening = true;
    $("voiceStatus").textContent = "LISTENING";
    setStatus("LISTENING...");

    const result = await SpeechRecognition.start({
      language: "bn-BD",
      maxResults: 1,
      popup: true,
      partialResults: false
    });

    const transcript = result.matches?.[0];

    if (transcript) {
      $("messageInput").value = transcript;
      await sendMessage();
    }

  } catch (error) {
    console.error("Voice error:", error);
    addMessage(
      "Voice input could not start. Please check microphone permission.",
      "ai"
    );
    setStatus("VOICE ERROR");

  } finally {
    isListening = false;
    $("voiceStatus").textContent = "READY";
  }
}

async function stopVoice() {
  try {
    await TextToSpeech.stop();
    isSpeaking = false;
    setStatus("SYSTEM READY");
  } catch (error) {
    console.log(error);
  }
}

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
  $("extraText").textContent =
    "Memory interface selected. Persistent database memory is not configured yet.";
  $("extraPanel").scrollIntoView({ behavior: "smooth" });
});

$("settingsShortcut").addEventListener("click", () => {
  $("extraText").textContent =
    "Settings interface selected. More controls will be added in a future upgrade.";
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
      $("extraText").textContent =
        page.toUpperCase() + " interface selected. Feature implementation is pending.";
      $("extraPanel").scrollIntoView({ behavior: "smooth" });
    }
  });
});
