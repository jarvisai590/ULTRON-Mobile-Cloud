import "./style.css";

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
      <h3>🟢 System Status: <span>Online</span></h3>
      <p>ULTRON AI is ready to help you!</p>
    </div>
    <div class="robot">🤖</div>
  </section>

  <section class="chat-panel" id="chatPanel">
    <div class="chat-heading">💬 Chat with ULTRON</div>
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

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = messageInput.value.trim();
  if (!message) return;

  addMessage(message, "user");
  messageInput.value = "";

  const loading = addMessage("ULTRON is thinking...", "bot");

  try {
    const response = await fetch(
      "https://ultron-mobile-cloud.onrender.com/api/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
  } catch (error) {
    loading.textContent =
      "Connection error. Please check your internet or cloud server.";
  }
});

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
    document.querySelector(".chat-panel").style.display = "block";
    document.querySelector(".input-area").style.display = "flex";
    return;
  }

  document.querySelector(".chat-panel").style.display = "none";
  document.querySelector(".input-area").style.display = "none";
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
  pageContent.innerHTML = `
    <div class="page-card">
      <h2>${info[0]}</h2>
      <p>${info[1]}</p>
      <button id="backHome">Back to Home</button>
    </div>
  `;

  document.querySelector("#backHome").addEventListener("click", () => {
    showPage("home");
  });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

document.querySelector("#voiceBtn").addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    addMessage("Voice input is not supported by this browser.", "bot");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "bn-BD";
  recognition.onresult = event => {
    messageInput.value = event.results[0][0].transcript;
    messageInput.focus();
  };
  recognition.onerror = () => {
    addMessage("Voice input could not start. Please try again.", "bot");
  };
  recognition.start();
});

document.querySelector("#menuBtn").addEventListener("click", () => {
  showPage("settings");
});
