const TEMPLATES = {
  briefing: "Welcome to our quarterly product briefing. Today, we will review key performance milestones, outline our upcoming roadmap, and highlight the strategic priorities driving our next phase of growth.",
  product: "Introducing our next-generation platform—engineered for speed, reliability, and effortless scale. With real-time analytics and automated workflows, your team can focus on what matters most.",
  training: "In this module, we will cover core security best practices for remote teams. Please review each checklist item carefully before completing the brief assessment at the end.",
  welcome: "Good morning, everyone, and thank you for joining us. It is a privilege to welcome our partners and team members from around the world to this year's leadership summit."
};

// DOM Elements
const scriptInput = document.getElementById("scriptInput");
const charCount = document.getElementById("charCount");
const templateSelect = document.getElementById("templateSelect");
const polishBtn = document.getElementById("polishBtn");
const generateBtn = document.getElementById("generateBtn");
const generateBtnText = document.getElementById("generateBtnText");
const errorBanner = document.getElementById("errorBanner");

const voiceSearch = document.getElementById("voiceSearch");
const voiceSelect = document.getElementById("voiceSelect");
const rateSlider = document.getElementById("rateSlider");
const rateValue = document.getElementById("rateValue");
const pitchSlider = document.getElementById("pitchSlider");
const pitchValue = document.getElementById("pitchValue");
const presetBtns = document.querySelectorAll(".preset-btn");

const playerCard = document.getElementById("playerCard");
const currentTrackLabel = document.getElementById("currentTrackLabel");
const waveformCanvas = document.getElementById("waveformCanvas");
const playPauseBtn = document.getElementById("playPauseBtn");
const stopBtn = document.getElementById("stopBtn");
const timeDisplay = document.getElementById("timeDisplay");
const eqToggleBtn = document.getElementById("eqToggleBtn");
const downloadMp3Btn = document.getElementById("downloadMp3Btn");
const downloadSrtBtn = document.getElementById("downloadSrtBtn");
const takesList = document.getElementById("takesList");

// State
let allVoices = [];
let currentTone = "executive";
let takes = [];

// Web Audio API State
let audioCtx = null;
let audioBuffer = null;
let sourceNode = null;
let eqFilter = null;
let isPlaying = false;
let eqEnabled = false;
let startTime = 0;
let pauseOffset = 0;
let animFrameId = null;

// --- Helpers ---
function formatSigned(val, suffix) {
  const num = Number(val);
  return `${num >= 0 ? "+" : ""}${num}${suffix}`;
}

function formatTime(sec) {
  if (!sec || isNaN(sec)) return "00:00";
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.remove("hidden");
}

function clearError() {
  errorBanner.classList.add("hidden");
}

function updateCharCount() {
  const text = scriptInput.value.trim();
  const words = text ? text.split(/\s+/).length : 0;
  const estSeconds = Math.ceil((words / 145) * 60);
  charCount.textContent = `${scriptInput.value.length} chars · ~${estSeconds}s`;
}

// --- Load Voices from FastAPI ---
async function loadVoices() {
  try {
    const res = await fetch("/api/voices");
    if (!res.ok) throw new Error("Failed to load voices");
    const data = await res.json();
    allVoices = data.voices || [];
    renderVoiceOptions(allVoices);
  } catch (err) {
    showError("Could not fetch voices from backend. Is uvicorn running?");
  }
}

function renderVoiceOptions(voices) {
  const current = voiceSelect.value || "en-US-AndrewNeural";
  voiceSelect.innerHTML = "";
  voices.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.id;
    opt.textContent = `${v.name} (${v.locale}, ${v.gender})`;
    if (v.id === current) opt.selected = true;
    voiceSelect.appendChild(opt);
  });
}

// --- Waveform & Web Audio Engine ---
function drawWaveform(progress = 0) {
  const ctx = waveformCanvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const rect = waveformCanvas.getBoundingClientRect();
  waveformCanvas.width = rect.width * dpr;
  waveformCanvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = rect.height;
  ctx.clearRect(0, 0, width, height);

  if (!audioBuffer) return;

  const data = audioBuffer.getChannelData(0);
  const barCount = Math.floor(width / 4);
  const step = Math.floor(data.length / barCount);
  const mid = height / 2;

  for (let i = 0; i < barCount; i++) {
    let peak = 0;
    for (let j = 0; j < step; j++) {
      const val = Math.abs(data[i * step + j] || 0);
      if (val > peak) peak = val;
    }
    const barHeight = Math.max(3, peak * height * 0.9);
    const x = i * 4;
    const isPlayed = i / barCount <= progress;

    ctx.fillStyle = isPlayed ? "#6366f1" : "#334155";
    ctx.fillRect(x, mid - barHeight / 2, 2.5, barHeight);
  }
}

async function loadAudioIntoPlayer(take) {
  stopAudio();
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  const res = await fetch(take.audio_url);
  const arrayBuffer = await res.arrayBuffer();
  audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

  pauseOffset = 0;
  playerCard.classList.remove("opacity-50", "pointer-events-none");
  currentTrackLabel.textContent = `${take.voice} · ${take.mp3_filename}`;

  // Use the forced-download API route
  downloadMp3Btn.href = `/api/download/${take.mp3_filename}`;
  downloadMp3Btn.download = take.mp3_filename;
  downloadSrtBtn.href = `/api/download/${take.srt_filename}`;
  downloadSrtBtn.download = take.srt_filename;

  timeDisplay.textContent = `00:00 / ${formatTime(audioBuffer.duration)}`;
  drawWaveform(0);
}

function playAudio() {
  if (!audioBuffer) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  sourceNode = audioCtx.createBufferSource();
  sourceNode.buffer = audioBuffer;

  // Clarity EQ: gentle 3kHz vocal presence boost
  eqFilter = audioCtx.createBiquadFilter();
  eqFilter.type = "peaking";
  eqFilter.frequency.value = 3000;
  eqFilter.Q.value = 1.0;
  eqFilter.gain.value = eqEnabled ? 5 : 0;

  sourceNode.connect(eqFilter);
  eqFilter.connect(audioCtx.destination);

  startTime = audioCtx.currentTime - pauseOffset;
  sourceNode.start(0, pauseOffset);
  isPlaying = true;
  playPauseBtn.textContent = "❚❚";

  sourceNode.onended = () => {
    if (isPlaying && audioCtx.currentTime - startTime >= audioBuffer.duration - 0.05) {
      stopAudio();
    }
  };

  updatePlaybackUI();
}

function pauseAudio() {
  if (!isPlaying || !sourceNode) return;
  pauseOffset = audioCtx.currentTime - startTime;
  sourceNode.stop();
  sourceNode.disconnect();
  isPlaying = false;
  playPauseBtn.textContent = "▶";
  cancelAnimationFrame(animFrameId);
}

function stopAudio() {
  if (sourceNode) {
    try { sourceNode.stop(); } catch (_) {}
    sourceNode.disconnect();
  }
  isPlaying = false;
  pauseOffset = 0;
  playPauseBtn.textContent = "▶";
  cancelAnimationFrame(animFrameId);
  if (audioBuffer) {
    timeDisplay.textContent = `00:00 / ${formatTime(audioBuffer.duration)}`;
    drawWaveform(0);
  }
}

function updatePlaybackUI() {
  if (!isPlaying || !audioBuffer) return;
  const elapsed = Math.min(audioCtx.currentTime - startTime, audioBuffer.duration);
  const progress = elapsed / audioBuffer.duration;
  timeDisplay.textContent = `${formatTime(elapsed)} / ${formatTime(audioBuffer.duration)}`;
  drawWaveform(progress);
  animFrameId = requestAnimationFrame(updatePlaybackUI);
}

// --- Render Session Takes ---
// --- Render Session Takes ---
function renderTakes() {
  if (!takes.length) return;
  takesList.innerHTML = "";
  takes.forEach((take) => {
    const item = document.createElement("div");
    item.className = "p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 transition flex items-center justify-between gap-2";
    item.innerHTML = `
      <div class="min-w-0 cursor-pointer flex-1 load-take">
        <p class="text-xs font-medium text-slate-200 truncate">${take.preview}</p>
        <p class="text-[11px] text-slate-400 mt-0.5">${take.voice} · ${take.time}</p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <!-- Play Symbol with Hover Tooltip -->
        <div class="relative group">
          <button
            type="button"
            aria-label="Play"
            class="load-take w-8 h-8 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 flex items-center justify-center text-xs transition"
          >
            ▶
          </button>
          <span class="z-50 pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-0.5 rounded bg-slate-800 text-slate-100 text-[10px] font-medium border border-slate-700 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg">
            Play
          </span>
        </div>

        <!-- Download Symbol with Hover Tooltip -->
        <div class="relative group">
          <a
            href="/api/download/${take.mp3_filename}"
            download="${take.mp3_filename}"
            aria-label="Download"
            class="w-8 h-8 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 flex items-center justify-center text-xs transition"
          >
            ⬇
          </a>
          <span class="z-50 pointer-events-none absolute bottom-full right-0 mb-1.5 px-2 py-0.5 rounded bg-slate-800 text-slate-100 text-[10px] font-medium border border-slate-700 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg">
            Download
          </span>
        </div>
      </div>
    `;
    item.querySelectorAll(".load-take").forEach((el) => {
      el.addEventListener("click", () => loadAudioIntoPlayer(take));
    });
    takesList.appendChild(item);
  });
}

// --- Event Listeners ---
scriptInput.addEventListener("input", updateCharCount);

templateSelect.addEventListener("change", (e) => {
  if (TEMPLATES[e.target.value]) {
    scriptInput.value = TEMPLATES[e.target.value];
    updateCharCount();
  }
});

voiceSearch.addEventListener("input", (e) => {
  const q = e.target.value.toLowerCase();
  const filtered = allVoices.filter(
    (v) => v.name.toLowerCase().includes(q) || v.locale.toLowerCase().includes(q) || v.gender.toLowerCase().includes(q)
  );
  renderVoiceOptions(filtered);
});

rateSlider.addEventListener("input", (e) => {
  rateValue.textContent = formatSigned(e.target.value, "%");
});

pitchSlider.addEventListener("input", (e) => {
  pitchValue.textContent = formatSigned(e.target.value, "Hz");
});

presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    presetBtns.forEach((b) => b.classList.remove("active-preset"));
    btn.classList.add("active-preset");
    const rate = parseInt(btn.dataset.rate, 10);
    const pitch = parseInt(btn.dataset.pitch, 10);
    currentTone = btn.dataset.tone;
    rateSlider.value = rate;
    pitchSlider.value = pitch;
    rateValue.textContent = formatSigned(rate, "%");
    pitchValue.textContent = formatSigned(pitch, "Hz");
  });
});

eqToggleBtn.addEventListener("click", () => {
  eqEnabled = !eqEnabled;
  eqToggleBtn.textContent = `Clarity EQ: ${eqEnabled ? "ON" : "OFF"}`;
  eqToggleBtn.classList.toggle("text-indigo-300", eqEnabled);
  eqToggleBtn.classList.toggle("border-indigo-500/50", eqEnabled);
  if (eqFilter) eqFilter.gain.value = eqEnabled ? 5 : 0;
});

playPauseBtn.addEventListener("click", () => {
  isPlaying ? pauseAudio() : playAudio();
});

stopBtn.addEventListener("click", stopAudio);

waveformCanvas.addEventListener("click", (e) => {
  if (!audioBuffer) return;
  const rect = waveformCanvas.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const wasPlaying = isPlaying;
  if (wasPlaying) pauseAudio();
  pauseOffset = ratio * audioBuffer.duration;
  drawWaveform(ratio);
  timeDisplay.textContent = `${formatTime(pauseOffset)} / ${formatTime(audioBuffer.duration)}`;
  if (wasPlaying) playAudio();
});

// Generate Speech
generateBtn.addEventListener("click", async () => {
  clearError();
  const text = scriptInput.value.trim();
  if (!text) return showError("Please enter a script first.");

  generateBtn.disabled = true;
  generateBtnText.textContent = "Synthesizing...";

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        voice: voiceSelect.value,
        rate: formatSigned(rateSlider.value, "%"),
        pitch: formatSigned(pitchSlider.value, "Hz"),
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "Generation failed");
    }

    const data = await res.json();
    const take = {
      ...data,
      voice: voiceSelect.value,
      preview: text.slice(0, 42) + (text.length > 42 ? "..." : ""),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    takes.unshift(take);
    renderTakes();
    await loadAudioIntoPlayer(take);
    playAudio();
  } catch (err) {
    showError(err.message);
  } finally {
    generateBtn.disabled = false;
    generateBtnText.textContent = "Generate Studio Audio";
  }
});

// AI Polish Script
polishBtn.addEventListener("click", async () => {
  clearError();
  const text = scriptInput.value.trim();
  if (!text) return showError("Enter a draft script to polish.");

  polishBtn.disabled = true;
  polishBtn.textContent = "✨ Polishing...";

  try {
    const res = await fetch("/api/polish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, tone: currentTone }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "AI Polish unavailable");
    }
    const data = await res.json();
    scriptInput.value = data.polished_text;
    updateCharCount();
  } catch (err) {
    showError(err.message);
  } finally {
    polishBtn.disabled = false;
    polishBtn.textContent = "✨ AI Polish Script";
  }
});

// Init
updateCharCount();
loadVoices();