const photos = [
  "assets/images/photo1.jpeg",
  "assets/images/photo2.jpeg",
  "assets/images/photo3.jpeg",
  "assets/images/photo4.jpeg",
  "assets/images/photo5.jpeg",
  "assets/images/photo6.jpeg",
];

const state = {
  taps: 0,
  maxTaps: 7,
  scene: 1,
  candlesBlown: 0,
  slideshowTimer: null,
  ambientFrame: null,
  slideshowStarted: false,
  allowInput: false,
  ready: false,
  musicStarted: false,
};

const els = {
  loader: document.getElementById("loader"),
  scene1: document.getElementById("scene1"),
  scene2: document.getElementById("scene2"),
  scene4: document.getElementById("scene4"),
  eggShell: document.getElementById("eggShell"),
  tapCount: document.getElementById("tapCount"),
  flash: document.getElementById("flash"),
  camera: document.getElementById("camera"),
  cakeContainer: document.getElementById("cakeContainer"),
  soothingMusic: document.getElementById("soothingMusic"),
  bgMusic: document.getElementById("bgMusic"),
  crackSound: document.getElementById("crackSound"),
  explodeSound: document.getElementById("explodeSound"),
  candleSound: document.getElementById("candleSound"),
  sparkleSound: document.getElementById("sparkleSound"),
  slideImage: document.getElementById("slideImage"),
  finalMessage: document.getElementById("finalMessage"),
  ambientCanvas: document.getElementById("ambientCanvas"),
};

const ambientCtx = els.ambientCanvas.getContext("2d");
const sound = {
  ctx: null,
  master: null,
};

function getSoundContext() {
  if (!sound.ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;

    sound.ctx = new AudioContext();
    sound.master = sound.ctx.createGain();
    sound.master.gain.value = 0.34;
    sound.master.connect(sound.ctx.destination);
  }

  if (sound.ctx.state === "suspended") {
    sound.ctx.resume().catch(() => { });
  }

  return sound.ctx;
}

function playTone({ frequency = 440, endFrequency = frequency, type = "sine", duration = 0.18, delay = 0, volume = 0.2 }) {
  const ctx = getSoundContext();
  if (!ctx || !sound.master) return;

  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  const safeFrequency = Math.max(20, Number(frequency) || 440);
  const safeEndFrequency = Math.max(20, Number(endFrequency) || safeFrequency);
  const safeDuration = Math.max(0.03, Number(duration) || 0.18);
  const safeVolume = Math.max(0.0001, Number(volume) || 0.001);

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(safeFrequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(safeEndFrequency, start + safeDuration);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(safeVolume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDuration);

  oscillator.connect(gain);
  gain.connect(sound.master);
  oscillator.start(start);
  oscillator.stop(start + safeDuration + 0.04);
}

function playNoise({ duration = 0.18, delay = 0, volume = 0.16, filterFrequency = 1600, filterType = "bandpass" }) {
  const ctx = getSoundContext();
  if (!ctx || !sound.master) return;

  const start = ctx.currentTime + delay;
  const safeDuration = Math.max(0.03, Number(duration) || 0.18);
  const safeVolume = Math.max(0.0001, Number(volume) || 0.001);
  const safeFilterFrequency = Math.max(20, Number(filterFrequency) || 1600);
  const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * safeDuration)), ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  source.buffer = buffer;
  filter.type = filterType;
  filter.frequency.setValueAtTime(safeFilterFrequency, start);
  filter.Q.value = 1.4;

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(safeVolume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + safeDuration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(sound.master);
  source.start(start);
  source.stop(start + safeDuration + 0.02);
}

function playSoundEffect(name) {
  if (name === "crack") {
    playNoise({ duration: 0.11, volume: 0.18, filterFrequency: 2200 });
    playTone({ frequency: 210, endFrequency: 74, type: "triangle", duration: 0.13, volume: 0.08 });
    playNoise({ duration: 0.06, delay: 0.06, volume: 0.08, filterFrequency: 4200 });
  }

  if (name === "burst") {
    playNoise({ duration: 0.36, volume: 0.24, filterFrequency: 900, filterType: "lowpass" });
    playTone({ frequency: 96, endFrequency: 42, type: "sawtooth", duration: 0.34, volume: 0.14 });
    playSoundEffect("sparkle");
  }

  if (name === "sparkle") {
    [0, 0.05, 0.11, 0.17].forEach((delay, index) => {
      playTone({
        frequency: [880, 1175, 1568, 2093][index],
        endFrequency: [1319, 1760, 2349, 2637][index],
        type: "sine",
        duration: 0.16,
        delay,
        volume: 0.055,
      });
    });
  }

  if (name === "candle") {
    playNoise({ duration: 0.24, volume: 0.12, filterFrequency: 1200, filterType: "highpass" });
    playTone({ frequency: 620, endFrequency: 190, type: "sine", duration: 0.18, volume: 0.04 });
  }

  if (name === "reveal") {
    [523, 659, 784, 1046].forEach((frequency, index) => {
      playTone({
        frequency,
        endFrequency: frequency * 1.18,
        type: "triangle",
        duration: 0.32,
        delay: index * 0.08,
        volume: 0.08,
      });
    });
    playSoundEffect("sparkle");
  }
}

function init() {
  setupCanvasSizes();
  buildCake();
  bindEvents();
  window.setTimeout(() => {
    els.loader.classList.add("hide");
    state.allowInput = true;
    state.ready = true;
  }, 1500);

  animateAmbient();
}

function setupCanvasSizes() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const ambientRect = els.ambientCanvas.getBoundingClientRect();
  els.ambientCanvas.width = Math.max(1, Math.floor(ambientRect.width * dpr));
  els.ambientCanvas.height = Math.max(1, Math.floor(ambientRect.height * dpr));
  ambientCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function bindEvents() {
  document.addEventListener("pointerdown", handleSceneTap, { passive: true });
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", setupCanvasSizes);
}

function onKeyDown(event) {
  if (event.code === "Space") {
    event.preventDefault();
    handleSceneTap();
  }
}

function handleSceneTap() {
  if (!state.allowInput || state.scene !== 1) return;

  getSoundContext();
  if (!state.musicStarted) {
    state.musicStarted = true;
    playAudio(els.soothingMusic);
  }
  state.taps += 1;
  els.tapCount.textContent = String(state.taps);
  els.eggShell.classList.add(`cracked-${state.taps}`);
  els.eggShell.classList.remove("shake");
  void els.eggShell.offsetWidth;
  els.eggShell.classList.add("shake");
  playSoundEffect("crack");

  if (state.taps >= state.maxTaps) {
    triggerExplosion();
  }
}

function triggerExplosion() {
  state.allowInput = false;
  state.scene = 2;
  if (els.soothingMusic) els.soothingMusic.pause();
  playAudio(els.bgMusic);
  playSoundEffect("burst");
  flashScreen();
  cameraShake();
  createShellBurst(22);
  createMagicDust(40);
  window.setTimeout(() => {
    showScene(2);
    raiseCake();
    addCakeInteraction();
  }, 360);
}

function showScene(sceneNumber) {
  state.scene = sceneNumber;
  [els.scene1, els.scene2, els.scene4].forEach((scene) => scene.classList.add("hidden"));
  if (sceneNumber === 1) els.scene1.classList.remove("hidden");
  if (sceneNumber === 2) els.scene2.classList.remove("hidden");
  if (sceneNumber === 4) els.scene4.classList.remove("hidden");
}

function flashScreen() {
  els.flash.style.transition = "opacity 80ms ease";
  els.flash.style.opacity = "1";
  window.setTimeout(() => {
    els.flash.style.opacity = "0";
  }, 90);
}

function cameraShake() {
  const shake = 10;
  els.camera.style.transition = "transform 180ms ease";
  els.camera.style.transform = `translate(${Math.random() * shake - shake / 2}px, ${Math.random() * shake - shake / 2}px) rotate(${Math.random() * 1.2 - 0.6}deg)`;
  window.setTimeout(() => {
    els.camera.style.transform = "translate(0,0) rotate(0deg)";
  }, 180);
}

function createShellBurst(count) {
  const eggRect = els.eggShell.getBoundingClientRect();
  const originX = eggRect.left + eggRect.width / 2;
  const originY = eggRect.top + eggRect.height / 2;

  const shardBlueprints = [
    { dx: -120, dy: -140, w: 36, h: 56, rot: -18 },
    { dx: 132, dy: -110, w: 34, h: 54, rot: 18 },
    { dx: -88, dy: 110, w: 42, h: 48, rot: -26 },
    { dx: 110, dy: 118, w: 40, h: 44, rot: 24 },
    { dx: 0, dy: -190, w: 28, h: 42, rot: 0 },
  ];

  shardBlueprints.forEach((shard, index) => {
    const piece = document.createElement("span");
    piece.className = "shell-piece";
    piece.style.left = `${originX}px`;
    piece.style.top = `${originY}px`;
    piece.style.width = `${shard.w}px`;
    piece.style.height = `${shard.h}px`;
    piece.style.background = `linear-gradient(180deg, rgba(255,255,255,0.96), rgba(255, 135, 220, 0.82) 60%, rgba(53, 20, 114, 0.94))`;
    piece.style.position = "fixed";
    piece.style.borderRadius = "18px 22px 24px 16px";
    piece.style.pointerEvents = "none";
    piece.style.zIndex = "8";
    piece.style.filter = "blur(0.3px)";
    piece.style.boxShadow = "0 0 14px rgba(255,255,255,0.32)";
    piece.style.transform = `translate(-50%, -50%) rotate(${shard.rot}deg)`;
    document.body.appendChild(piece);
    piece.animate([
      { transform: `translate(-50%, -50%) translate(0, 0) scale(1.12) rotate(${shard.rot}deg)` },
      { transform: `translate(-50%, -50%) translate(${shard.dx}px, ${shard.dy}px) scale(0.42) rotate(${shard.rot + 120}deg)` },
    ], {
      duration: 1050 + index * 80,
      easing: "cubic-bezier(.16,.85,.37,1)",
      fill: "forwards",
    });
    window.setTimeout(() => piece.remove(), 1500);
  });

  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement("span");
    const dx = (Math.random() * 420) - 210;
    const dy = (Math.random() * 320) - 150;
    const rot = Math.random() * 360;
    const size = 8 + Math.random() * 16;
    piece.className = "shell-piece";
    piece.style.left = `${originX}px`;
    piece.style.top = `${originY}px`;
    piece.style.width = `${size}px`;
    piece.style.height = `${size}px`;
    piece.style.background = `radial-gradient(circle at 30% 30%, rgba(255,255,255,0.95), rgba(255, 135, 220, 0.78) 72%, rgba(53, 20, 114, 0.92))`;
    piece.style.position = "fixed";
    piece.style.borderRadius = "50%";
    piece.style.pointerEvents = "none";
    piece.style.zIndex = "8";
    piece.style.filter = "blur(0.3px)";
    piece.style.boxShadow = "0 0 14px rgba(255,255,255,0.32)";
    piece.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    document.body.appendChild(piece);
    piece.animate([
      { transform: `translate(-50%, -50%) translate(0, 0) scale(1.15) rotate(${rot}deg)` },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.35) rotate(${rot + 120}deg)` },
    ], {
      duration: 950 + Math.random() * 350,
      easing: "cubic-bezier(.16,.85,.37,1)",
      fill: "forwards",
    });
    window.setTimeout(() => piece.remove(), 1400);
  }
}

function createMagicDust(count) {
  for (let index = 0; index < count; index += 1) {
    const particle = document.createElement("span");
    particle.className = "magic-dust";
    particle.style.position = "fixed";
    particle.style.left = `${Math.random() * 100}vw`;
    particle.style.top = `${Math.random() * 100}vh`;
    particle.style.width = `${6 + Math.random() * 8}px`;
    particle.style.height = particle.style.width;
    particle.style.borderRadius = "50%";
    particle.style.background = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`;
    particle.style.pointerEvents = "none";
    particle.style.zIndex = "7";
    particle.style.filter = "blur(0.4px)";
    document.body.appendChild(particle);
    particle.animate([
      { transform: "translate(0,0) scale(0.2)", opacity: 0.7 },
      { transform: `translate(${Math.random() * 120 - 60}px, ${Math.random() * 120 - 60}px) scale(1)`, opacity: 0 },
    ], {
      duration: 900 + Math.random() * 700,
      easing: "ease-out",
      fill: "forwards",
    });
    window.setTimeout(() => particle.remove(), 1600);
  }
}

function buildCake() {
  const cake = document.createElement("div");
  cake.className = "cake-wrap";
  cake.innerHTML = `
    <div class="cake-layer tier-top">
      <div class="cream-ribbon cake-top-cream"></div>
      <div class="cake-decoration flower f-top-1"></div>
      <div class="cake-decoration flower f-top-2"></div>
      <div class="cake-decoration flower f-top-3"></div>
      <div class="cake-decoration gold g-top-1"></div>
      <div class="cake-decoration gold g-top-2"></div>
      <div class="candle-row">
        <button class="candle" type="button" aria-label="Blow out candle one"><span class="flame"></span><span class="smoke"></span></button>
        <button class="candle" type="button" aria-label="Blow out candle two"><span class="flame"></span><span class="smoke"></span></button>
        <button class="candle" type="button" aria-label="Blow out candle three"><span class="flame"></span><span class="smoke"></span></button>
        <button class="candle" type="button" aria-label="Blow out candle four"><span class="flame"></span><span class="smoke"></span></button>
      </div>
    </div>
    <div class="cake-layer tier-mid">
      <div class="cream-ribbon cake-mid-cream"></div>
      <div class="cake-drip"></div>
      <div class="cake-decoration flower f-mid-1"></div>
      <div class="cake-decoration flower f-mid-2"></div>
      <div class="cake-decoration flower f-mid-3"></div>
      <div class="cake-decoration flower f-mid-4"></div>
    </div>
    <div class="cake-layer tier-bottom">
      <div class="cream-ribbon cake-bottom-cream"></div>
      <div class="cake-drip"></div>
      <div class="cake-decoration flower f-bot-1"></div>
      <div class="cake-decoration flower f-bot-2"></div>
      <div class="cake-decoration flower f-bot-3"></div>
      <div class="cake-decoration flower f-bot-4"></div>
      <div class="cake-decoration flower f-bot-5"></div>
      <div class="cake-decoration flower f-bot-6"></div>
    </div>
  `;
  els.cakeContainer.appendChild(cake);
}

function raiseCake() {
  const cakeWrap = els.cakeContainer.querySelector(".cake-wrap");
  cakeWrap.classList.add("raised");
  playSoundEffect("reveal");
}

function addCakeInteraction() {
  const candles = [...document.querySelectorAll(".candle")];
  candles.forEach((candle) => {
    candle.addEventListener("click", () => {
      if (candle.classList.contains("blow-out")) return;
      candle.classList.add("blow-out");
      state.candlesBlown += 1;
      playSoundEffect("candle");
      if (state.candlesBlown >= 4) {
        window.setTimeout(() => {
          startCelebration();
        }, 1000);
      }
    }, { once: true });
  });
}

function startCelebration() {
  if (state.slideshowStarted) return;
  state.slideshowStarted = true;
  playHappyBirthdayInstrumental();
  showScene(4);
  startSlideshow();
}

function startSlideshow() {
  let index = 0;

  function showNextPhoto() {
    const photo = photos[index % photos.length];
    els.slideImage.src = photo;
    els.slideImage.alt = `Birthday memory ${index + 1}`;
    els.slideImage.style.transform = "scale(1.12)";
    els.slideImage.style.opacity = "0.35";

    window.setTimeout(() => {
      els.slideImage.style.transform = "scale(1.03)";
      els.slideImage.style.opacity = "1";
    }, 140);

    index += 1;
  }

  showNextPhoto();
  state.slideshowTimer = window.setInterval(showNextPhoto, 5000);

  const slideshowDuration = photos.length * 5000;
  window.setTimeout(() => {
    clearInterval(state.slideshowTimer);
    showFinalMessage();
  }, slideshowDuration + 500);
}

function showFinalMessage() {
  playSoundEffect("sparkle");
  els.finalMessage.classList.remove("hidden");
  els.finalMessage.setAttribute("aria-hidden", "false");
}


function playHappyBirthdayInstrumental() {
  const ctx = getSoundContext();
  if (!ctx || !sound.master) return;

  // Master volume for the melody
  const melodyGain = ctx.createGain();
  melodyGain.gain.value = 0.0001;
  melodyGain.connect(sound.master);

  // Fade in gently
  melodyGain.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + 2);

  // Note frequencies (Hz)
  const NOTE = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
    A4: 440.00, Bb4: 466.16, C5: 523.25, D5: 587.33,
    C3: 130.81, F3: 174.61, G3: 196.00, Bb3: 233.08,
    F2: 87.31, C3b: 130.81, G2: 98.00, Bb2: 116.54
  };

  /**
   * Happy Birthday melody — traditional arrangement
   * Each note: [frequency, startBeat, durationBeats]
   * Tempo: ~100 BPM → 1 beat = 0.6s
   */
  const BEAT = 0.6;

  const melody = [
    // "Happy birthday to you"
    [NOTE.C4, 0, 0.75], [NOTE.C4, 0.75, 0.25],
    [NOTE.D4, 1, 1], [NOTE.C4, 2, 1],
    [NOTE.F4, 3, 1], [NOTE.E4, 4, 2],

    // "Happy birthday to you"
    [NOTE.C4, 6, 0.75], [NOTE.C4, 6.75, 0.25],
    [NOTE.D4, 7, 1], [NOTE.C4, 8, 1],
    [NOTE.G4, 9, 1], [NOTE.F4, 10, 2],

    // "Happy birthday dear friend"
    [NOTE.C4, 12, 0.75], [NOTE.C4, 12.75, 0.25],
    [NOTE.C5, 13, 1], [NOTE.A4, 14, 1],
    [NOTE.F4, 15, 1], [NOTE.E4, 16, 0.5], [NOTE.D4, 16.5, 1.5],

    // "Happy birthday to you"
    [NOTE.Bb4, 18, 0.75], [NOTE.Bb4, 18.75, 0.25],
    [NOTE.A4, 19, 1], [NOTE.F4, 20, 1],
    [NOTE.G4, 21, 1], [NOTE.F4, 22, 2],
  ];

  // Harmony chords (simple triads underneath)
  const chords = [
    // Beat, duration, notes[]
    [0, 6, [NOTE.C4, NOTE.E4, NOTE.G4]],       // C major
    [6, 6, [NOTE.C4, NOTE.E4, NOTE.G4]],       // C major
    [12, 3, [NOTE.F4, NOTE.A4, NOTE.C5]],      // F major
    [15, 3, [NOTE.C4, NOTE.E4, NOTE.G4]],      // C major
    [18, 3, [NOTE.F4, NOTE.A4, NOTE.C5]],      // F major
    [21, 3, [NOTE.C4, NOTE.E4, NOTE.G4]],      // C major
  ];

  // Bass line
  const bassLine = [
    [NOTE.C3, 0, 3], [NOTE.C3, 3, 3],
    [NOTE.C3, 6, 3], [NOTE.G3, 9, 3],
    [NOTE.F3, 12, 3], [NOTE.C3, 15, 3],
    [NOTE.Bb3, 18, 3], [NOTE.C3, 21, 3],
  ];

  const totalBeats = 24;
  const loopDuration = totalBeats * BEAT;

  function scheduleLoop(loopOffset) {
    const base = ctx.currentTime + loopOffset;

    // ── Melody: warm triangle + sine layered for piano feel ──
    melody.forEach(([freq, beat, dur]) => {
      const start = base + beat * BEAT;
      const length = dur * BEAT;

      // Main tone (triangle for warmth)
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(freq, start);
      g1.gain.setValueAtTime(0.0001, start);
      g1.gain.exponentialRampToValueAtTime(0.22, start + 0.04);
      g1.gain.exponentialRampToValueAtTime(0.12, start + length * 0.6);
      g1.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc1.connect(g1);
      g1.connect(melodyGain);
      osc1.start(start);
      osc1.stop(start + length + 0.05);

      // Shimmer overtone (sine, one octave up, quiet)
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq * 2, start);
      g2.gain.setValueAtTime(0.0001, start);
      g2.gain.exponentialRampToValueAtTime(0.04, start + 0.05);
      g2.gain.exponentialRampToValueAtTime(0.0001, start + length * 0.8);
      osc2.connect(g2);
      g2.connect(melodyGain);
      osc2.start(start);
      osc2.stop(start + length + 0.05);
    });

    // ── Harmony pad: very soft sine chords ──
    chords.forEach(([beat, dur, notes]) => {
      const start = base + beat * BEAT;
      const length = dur * BEAT;
      notes.forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq * 0.5, start); // one octave lower
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(0.025, start + 0.3);
        g.gain.setValueAtTime(0.025, start + length - 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(g);
        g.connect(melodyGain);
        osc.start(start);
        osc.stop(start + length + 0.05);
      });
    });

    // ── Bass: gentle low sine ──
    bassLine.forEach(([freq, beat, dur]) => {
      const start = base + beat * BEAT;
      const length = dur * BEAT;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.06, start + 0.1);
      g.gain.setValueAtTime(0.06, start + length - 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(g);
      g.connect(melodyGain);
      osc.start(start);
      osc.stop(start + length + 0.05);
    });

    // Schedule next loop (with a small gap)
    const gap = 1.5;
    window.setTimeout(() => {
      scheduleLoop(0);
    }, (loopDuration + gap) * 1000);
  }

  // Start first loop immediately
  scheduleLoop(0);
}

function playAudio(element) {
  if (!element) return;
  try {
    if (element.error || element.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) return;
    element.currentTime = 0;
    element.play().catch(() => { });
  } catch (error) {
    console.warn("Audio playback failed.", error);
  }
}

function animateAmbient() {
  const particles = Array.from({ length: 120 }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    radius: Math.random() * 2.4,
    vx: (Math.random() - 0.5) * 0.36,
    vy: (Math.random() - 0.5) * 0.36,
    alpha: 0.24 + Math.random() * 0.56,
  }));

  function render() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    ambientCtx.clearRect(0, 0, width, height);

    particles.forEach((particle) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.x < 0 || particle.x > width) particle.vx *= -1;
      if (particle.y < 0 || particle.y > height) particle.vy *= -1;

      ambientCtx.beginPath();
      ambientCtx.fillStyle = `rgba(255,255,255,${particle.alpha})`;
      ambientCtx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      ambientCtx.fill();
    });

    state.ambientFrame = window.requestAnimationFrame(render);
  }

  render();
}

window.addEventListener("load", init);
