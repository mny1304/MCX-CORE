// ۱. مدیریت زبان آنی (EN / FA)
let currentLang = "en";
const langToggle = document.getElementById("lang-toggle");
const langLabel = document.getElementById("lang-label");

function applyLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  langLabel.textContent = lang === "en" ? "FA" : "EN";

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (translations[lang][key]) {
      el.textContent = translations[lang][key];
    }
  });

  // به‌روزرسانی دکمه پخش بر اساس وضعیت فعلی
  const playBtn = document.getElementById("play-pause-btn");
  playBtn.textContent = isPlaying ? translations[lang].btn_stop : translations[lang].btn_play;

  // رندر لاگ‌های روزانه
  const logContainer = document.getElementById("build-log");
  logContainer.innerHTML = buildLogs[lang]
    .map((item) => `<div class="log-entry">${item}</div>`)
    .join("");
}

langToggle.addEventListener("click", () => {
  applyLanguage(currentLang === "en" ? "fa" : "en");
});

// ۲. منوی ۹ نقطه‌ای اکوسیستم
const ecoToggle = document.getElementById("eco-toggle");
const ecoMenu = document.getElementById("eco-menu");

ecoToggle.addEventListener("click", (e) => {
  e.stopPropagation();
  ecoMenu.classList.toggle("hidden");
});

document.addEventListener("click", (e) => {
  if (!ecoMenu.contains(e.target) && e.target !== ecoToggle) {
    ecoMenu.classList.add("hidden");
  }
});

// ۳. پس‌زمینه زنده شبکه عصبی (Canvas 2D)
const bgCanvas = document.getElementById("neural-canvas");
const bgCtx = bgCanvas.getContext("2d");
let particles = [];
let mouse = { x: null, y: null };

function resizeBgCanvas() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeBgCanvas);
resizeBgCanvas();

window.addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
window.addEventListener("touchmove", (e) => {
  if (e.touches[0]) {
    mouse.x = e.touches[0].clientX;
    mouse.y = e.touches[0].clientY;
  }
});

class Particle {
  constructor() {
    this.x = Math.random() * bgCanvas.width;
    this.y = Math.random() * bgCanvas.height;
    this.vx = (Math.random() - 0.5) * 0.7;
    this.vy = (Math.random() - 0.5) * 0.7;
    this.radius = Math.random() * 2 + 1;
    this.color = Math.random() > 0.5 ? "#00C8FF" : "#6A00FF";
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    if (this.x < 0 || this.x > bgCanvas.width) this.vx *= -1;
    if (this.y < 0 || this.y > bgCanvas.height) this.vy *= -1;
  }
  draw() {
    bgCtx.beginPath();
    bgCtx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    bgCtx.fillStyle = this.color;
    bgCtx.fill();
  }
}

const particleCount = Math.min(70, Math.floor(window.innerWidth / 16));
for (let i = 0; i < particleCount; i++) {
  particles.push(new Particle());
}

function animateNeuralGrid() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

  for (let i = 0; i < particles.length; i++) {
    particles[i].update();
    particles[i].draw();

    for (let j = i + 1; j < particles.length; j++) {
      const dx = particles[i].x - particles[j].x;
      const dy = particles[i].y - particles[j].y;
      const dist = Math.hypot(dx, dy);

      if (dist < 120) {
        bgCtx.beginPath();
        bgCtx.strokeStyle = `rgba(0, 200, 255, ${0.18 * (1 - dist / 120)})`;
        bgCtx.lineWidth = 0.8;
        bgCtx.moveTo(particles[i].x, particles[i].y);
        bgCtx.lineTo(particles[j].x, particles[j].y);
        bgCtx.stroke();
      }
    }

    if (mouse.x !== null) {
      const mdx = particles[i].x - mouse.x;
      const mdy = particles[i].y - mouse.y;
      const mDist = Math.hypot(mdx, mdy);
      if (mDist < 150) {
        bgCtx.beginPath();
        bgCtx.strokeStyle = `rgba(106, 0, 255, ${0.4 * (1 - mDist / 150)})`;
        bgCtx.lineWidth = 1.1;
        bgCtx.moveTo(particles[i].x, particles[i].y);
        bgCtx.lineTo(mouse.x, mouse.y);
        bgCtx.stroke();
      }
    }
  }
  requestAnimationFrame(animateNeuralGrid);
}
animateNeuralGrid();

// ۴. موتور صوتی و اکولایزر زنده (Web Audio API)
const vizCanvas = document.getElementById("audio-visualizer");
const vizCtx = vizCanvas.getContext("2d");
const playPauseBtn = document.getElementById("play-pause-btn");
const lyricsToggleBtn = document.getElementById("lyrics-toggle-btn");
const lyricsBox = document.getElementById("lyrics-box");
const lyricsContent = document.getElementById("lyrics-content");
const trackBtns = document.querySelectorAll(".track-btn");

let audioCtx = null;
let analyser = null;
let isPlaying = false;
let currentTrack = 0;
let synthInterval = null;

function resizeVizCanvas() {
  vizCanvas.width = vizCanvas.clientWidth;
  vizCanvas.height = vizCanvas.clientHeight;
}
window.addEventListener("resize", resizeVizCanvas);
resizeVizCanvas();

// نمایش متن شعر پیش‌فرض
lyricsContent.textContent = trackLyrics[0];

trackBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    trackBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentTrack = Number(btn.getAttribute("data-track"));
    lyricsContent.textContent = trackLyrics[currentTrack];
    if (isPlaying) {
      stopSynth();
      startSynth();
    }
  });
});

lyricsToggleBtn.addEventListener("click", () => {
  lyricsBox.classList.toggle("hidden");
});

function startSynth() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }

  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 64;
  analyser.connect(audioCtx.destination);

  // ملودی سایبرپانک متفاوت برای هر ترک
  const scales = [
    [110, 130.81, 146.83, 164.81, 196.0, 220.0],
    [98.0, 116.54, 146.83, 174.61, 196.0, 233.08]
  ];
  let step = 0;

  function playNote() {
    if (!isPlaying) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const notes = scales[currentTrack];
    const freq = notes[step % notes.length] * (step % 4 === 0 ? 0.5 : 1);

    osc.type = currentTrack === 0 ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(analyser);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.36);
    step++;
  }

  isPlaying = true;
  playPauseBtn.textContent = translations[currentLang].btn_stop;
  playNote();
  synthInterval = setInterval(playNote, currentTrack === 0 ? 340 : 280);
}

function stopSynth() {
  isPlaying = false;
  clearInterval(synthInterval);
  playPauseBtn.textContent = translations[currentLang].btn_play;
}

playPauseBtn.addEventListener("click", () => {
  if (isPlaying) {
    stopSynth();
  } else {
    startSynth();
  }
});

// رسم امواج صوتی
function renderVisualizer() {
  vizCtx.clearRect(0, 0, vizCanvas.width, vizCanvas.height);
  const barCount = 32;
  const barWidth = (vizCanvas.width / barCount) - 3;
  let dataArray = new Uint8Array(barCount);

  if (isPlaying && analyser) {
    analyser.getByteFrequencyData(dataArray);
  }

  for (let i = 0; i < barCount; i++) {
    const val = isPlaying ? dataArray[i] : (Math.sin(Date.now() * 0.004 + i * 0.4) * 12 + 16);
    const barHeight = Math.max(6, (val / 255) * (vizCanvas.height - 14));
    const x = i * (barWidth + 3) + 2;
    const y = vizCanvas.height - barHeight;

    const grad = vizCtx.createLinearGradient(0, y, 0, vizCanvas.height);
    grad.addColorStop(0, "#00C8FF");
    grad.addColorStop(1, "#6A00FF");

    vizCtx.fillStyle = grad;
    vizCtx.fillRect(x, y, barWidth, barHeight);
  }

  requestAnimationFrame(renderVisualizer);
}
renderVisualizer();

// راه‌اندازی اولیه زبان
applyLanguage("en");
