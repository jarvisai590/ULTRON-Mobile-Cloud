import "./style.css";
import { SpeechRecognition } from "@capgo/capacitor-speech-recognition";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

const app = document.querySelector("#app");

app.innerHTML = `
<div class="app-shell">
  <header class="topbar">
    <button class="menu-btn" id="menuBtn">☰</button>
    <div class="brand">
      <h1>ULTRON</h1>
      <p>AI Assistant <span class="online-dot"></span></p>
    </div>
    <div class="cloud-status">☁ Cloud Online</div>
  </header>

  <section class="hero">
    <div class="ai-core"><span>U</span></div>
    <h2>HELLO, I'M <span>ULTRON</span></h2>
    <p>Your intelligent AI companion 💜</p>
  </section>

  <section class="quick-actions">
    <button class="action-card chat-card" data-page="chat">
      <span>●</span><b>Chat</b><small>Talk with AI</small>
    </button>
    <button class="action-card voice-card" id="voiceBtn">
      <span>🎙</span><b>Voice</b><small>Speak & Ask</small>
    </button>
    <button class="action-card memory-card" data-page="memories">
      <span>▧</span><b>Memories</b><small>Your Moments</small>
    </button>
    <button class="action-card settings-card" data-page="settings">
      <span>⚙</span><b>Settings</b><small>Customize</small>
    </button>
  </section>

  <section class="system-panel">
    <div class="pulse-line">〰</div>
    <div>
      <h3>System Status: <span>Online</span></h3>
      <p>ULTRON AI is ready to help you!</p>
    </div>
    <div class="robot">🤖</div>
  </section>

  <section class="chat-panel" id="chatPanel">
    <div class="chat-heading">
      💬 Chat with ULTRON
      <button type="button" id="stopVoiceBtn">■ Stop Voice</button>
    </div>
    <div class="chat-messages" id="chatMessages">
      <div class="message bot-message">
        <div class="avatar">U</div>
        <div class="bubble">Hello! 👋<br>How can I help you today?</div>
      </div>
    </div>
  </section>

  <form class="input-area" id="chatForm">
    <span class="sparkle">✦</span>
    <input id="messageInput" placeholder="Ask ULTRON anything..." autocomplete="off">
    <button type="submit" id="sendBtn">➤</button>
  </form>

  <div class="page-content" id="pageContent"></div>

  <footer>POWERED BY ULTRON CLOUD AI</footer>

  <nav class="bottom-nav">
    <button class="nav-item active" data-page="home"><span>⌂</span>Home</button>
    <button class="nav-item" data-page="dashboard"><span>▥</span>Dashboard</button>
    <button class="nav-item" data-page="mood"><span>♡</span>Mood</button>
    <button class="nav-item" data-page="journal"><span>▤</span>Journal</button>
    <button class="nav-item" data-page="profile"><span>♙</span>Profile</button>
  </nav>
</div>
`;

const chatMessages = document.querySelector("#chatMessages");
const chatForm = document.querySelector("#chatForm");
const messageInput = document.querySelector("#messageInput");
const pageContent = document.querySelector("#pageContent");
const chatPanel = document.querySelector("#chatPanel");
const inputArea = document.querySelector(".input-area");

let voiceBusy = false;
let voiceEnabled = true;
let requestBusy = false;

function addMessage(text, type) {
  const item = document.createElement("div");
  item.className = `message ${type}-message`;

  if (type === "bot") {
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "U";
    item.appendChild(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  item.appendChild(bubble);

  chatMessages.appendChild(item);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  return bubble;
}

// Native Android Text-to-Speech
async function speakReply(text) {
  if (!voiceEnabled || !text) return;

  try {
    await TextToSpeech.stop();

    const language = /[\u0980-\u09FF]/.test(text)
      ? "bn-BD"
      : "en-US";

    await TextToSpeech.speak({
      text: String(text),
      lang: language,
      rate: 0.9,
      pitch: 1.0,
      volume: 1.0
    });
  } catch (error) {
    console.error("TTS error:", error);
    addMessage(
      "Voice চালানো যায়নি। ফোনের Text-to-Speech language settings পরীক্ষা করুন।",
      "bot"
    );
  }
}

// Stop Voice
document.querySelector("#stopVoiceBtn").addEventListener("click", async () => {
  try {
    await TextToSpeech.stop();
  } catch (error) {
    console.error("Stop voice error:", error);
  }
});

// Cloud AI Chat
chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = messageInput.value.trim();

  if (!message || requestBusy) return;

  requestBusy = true;
  addMessage(message, "user");
  messageInput.value = "";

  const loading = addMessage("ULTRON is thinking...", "bot");

  try {
    await TextToSpeech.stop();

    const response = await fetch(
      "https://ultron-mobile-cloud.onrender.com/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          session_id: "ultron-mobile"
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "AI service error");
    }

    loading.textContent = data.reply;
    speakReply(data.reply);

  } catch (error) {
    console.error(error);
    loading.textContent =
      "Connection error. Please check your internet or cloud server.";
  } finally {
    requestBusy = false;
  }
});

// Native Android Voice Input
document.querySelector("#voiceBtn").addEventListener("click", async () => {
  if (voiceBusy) return;

  voiceBusy = true;

  try {
    const available = await SpeechRecognition.available();

    if (!available.available) {
      addMessage("এই ডিভাইসে Speech Recognition পাওয়া যাচ্ছে না।", "bot");
      return;
    }

    const permission = await SpeechRecognition.requestPermissions();

    if (permission.speechRecognition !== "granted") {
      addMessage("Voice ব্যবহারের জন্য Microphone permission প্রয়োজন।", "bot");
      return;
    }

    addMessage("🎙 শুনছি... এখন কথা বলুন।", "bot");

    const result = await SpeechRecognition.start({
      language: "bn-BD",
      maxResults: 1,
      popup: true
    });

    const transcript = result.matches?.[0];

    if (transcript) {
      messageInput.value = transcript;
      messageInput.focus();
    } else {
      addMessage("কথা শনাক্ত করা যায়নি। আবার চেষ্টা করুন।", "bot");
    }

  } catch (error) {
    console.error("Voice error:", error);
    addMessage("Voice চালু হয়নি। Microphone permission পরীক্ষা করুন।", "bot");
  } finally {
    voiceBusy = false;
  }
});

// Page Navigation
function showPage(page) {
  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  document.querySelectorAll(".quick-actions button").forEach(button => {
    button.classList.toggle("selected", button.dataset.page === page);
  });

  pageContent.innerHTML = "";

  if (page === "home" || page === "chat") {
    pageContent.style.display = "none";
    chatPanel.style.display = "block";
    inputArea.style.display = "flex";
    return;
  }

  chatPanel.style.display = "none";
  inputArea.style.display = "none";
  pageContent.style.display = "block";

  const pages = {
    dashboard: ["Dashboard", "Your ULTRON activity dashboard is coming soon."],
    mood: ["Mood Tracker", "Your mood space is ready."],
    journal: ["My Journal", "Your personal journal space."],
    profile: ["My Profile", "Welcome to your ULTRON profile."],
    memories: ["My Memories", "Your saved memories will appear here."],
    settings: ["Settings", "Customize your ULTRON experience."]
  };

  const info = pages[page] || pages.dashboard;

  const card = document.createElement("div");
  card.className = "page-card";

  const heading = document.createElement("h2");
  heading.textContent = info[0];

  const description = document.createElement("p");
  description.textContent = info[1];

  const backButton = document.createElement("button");
  backButton.textContent = "Back to Home";
  backButton.addEventListener("click", () => showPage("home"));

  card.append(heading, description, backButton);
  pageContent.appendChild(card);
}

// Navigation button events
document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// Menu button
document.querySelector("#menuBtn").addEventListener("click", () => {
  showPage("dashboard");
});
