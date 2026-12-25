"use strict";

// Gem Maze: a fresh random maze every level. Collect every gem to unlock the
// exit, avoid the beetles, and finish fast for stars. From level 6 you can
// only see the area around you.
(() => {
  const DIRS = {
    up: [0, -1, 1],
    right: [1, 0, 2],
    down: [0, 1, 4],
    left: [-1, 0, 8],
  };
  const OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };
  const MOVE_SPEED = 6;

  function startStep(p, dir) {
    p.from = { x: p.x, y: p.y };
    p.x += DIRS[dir][0];
    p.y += DIRS[dir][1];
    p.t = 0;
    p.dir = dir;
    p.face = dir;
  }

  function queueDirection(p, dir) {
    if (!DIRS[dir]) return;
    if (p.t < 1 && p.from && dir === OPPOSITE[p.dir]) {
      const prev = p.from;
      p.from = { x: p.x, y: p.y };
      p.x = prev.x;
      p.y = prev.y;
      p.t = 1 - p.t;
      p.dir = dir;
      p.face = dir;
      p.nextDir = null;
      return;
    }
    if (p.t < 1 && dir === p.dir) {
      p.nextDir = null;
      return;
    }
    p.nextDir = dir;
  }

  function stepPlayer(p, canMove) {
    if (p.t < 1) return false;
    if (p.nextDir && canMove(p.x, p.y, p.nextDir)) {
      const dir = p.nextDir;
      p.nextDir = null;
      startStep(p, dir);
      return true;
    }
    if (p.dir && canMove(p.x, p.y, p.dir)) {
      startStep(p, p.dir);
      return true;
    }
    if (p.nextDir) p.face = p.nextDir;
    p.dir = null;
    p.nextDir = null;
    return false;
  }

  if (typeof module !== "undefined") {
    module.exports = { DIRS, OPPOSITE, MOVE_SPEED, queueDirection, stepPlayer };
  }
  if (typeof document === "undefined") return;

  function initGame(createScene) {
    const canvas = document.getElementById("game");
    const textCanvas = document.getElementById("game-text");
    const ctx = textCanvas.getContext("2d");
    const stage = canvas.parentElement;
    const overlay = document.getElementById("overlay");
    const overlayTitle = document.getElementById("overlay-title");
    const overlayBody = document.getElementById("overlay-body");
    const startBtn = document.getElementById("start-btn");
    const restartBtn = document.getElementById("restart-btn");
    const pauseBtn = document.getElementById("pause-btn");
    const muteBtn = document.getElementById("mute-btn");
    const levelEl = document.getElementById("level");
    const gemsEl = document.getElementById("gems");
    const clockEl = document.getElementById("clock");

    const scene = createScene(canvas);
    const reducedMotionQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    let reducedMotion = reducedMotionQuery.matches;
    reducedMotionQuery.addEventListener("change", (ev) => {
      reducedMotion = ev.matches;
    });

    const randInt = (n) => Math.floor(Math.random() * n);
    const shuffle = (list) => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = randInt(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const store = {
      get(key, fallback) {
        try {
          return localStorage.getItem(key) ?? fallback;
        } catch {
          return fallback;
        }
      },
      set(key, value) {
        try {
          localStorage.setItem(key, String(value));
        } catch {
          // storage blocked
        }
      },
    };

    const GEM_COLORS = [
      "#f472b6",
      "#60a5fa",
      "#34d399",
      "#facc15",
      "#f87171",
      "#c084fc",
    ];
    const BEETLE_SPEED = 2.6;

    let audio = null;
    let muted = store.get("gem-maze-muted", "0") === "1";
    function tone(
      freq,
      duration,
      type = "triangle",
      volume = 0.12,
      delay = 0,
      slideTo = 0,
    ) {
      if (muted) return;
      try {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === "suspended") audio.resume();
        const t = audio.currentTime + delay;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (slideTo)
          osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + duration);
      } catch {
        // no audio
      }
    }
    function updateMute() {
      muteBtn.textContent = muted ? "🔇" : "🔊";
      muteBtn.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    }
    muteBtn.addEventListener("click", () => {
      muted = !muted;
      store.set("gem-maze-muted", muted ? "1" : "0");
      updateMute();
    });

    let state = "menu";
    let level = 1;
    let unlocked = Number(store.get("gem-maze-level", "1")) || 1;
    let cols = 0;
    let rows = 0;
    let open = [];
    let seen = [];
    let gems = [];
    let gemTotal = 0;
    let beetles = [];
    let exit = { x: 0, y: 0 };
    let player = null;
    let fog = 0;
    let elapsed = 0;
    let par = 0;
    let ouch = 0;
    let shake = 0;
    let cssWidth = 800;
    let cssHeight = 600;
    let dpr = 1;

    const idx = (x, y) => y * cols + x;
    const isOpen = (x, y, dir) => (open[idx(x, y)] & DIRS[dir][2]) !== 0;
    const exits = (x, y) => Object.keys(DIRS).filter((d) => isOpen(x, y, d));

    function generate(c, r, loops) {
      cols = c;
      rows = r;
      open = new Array(c * r).fill(0);
      const visited = new Array(c * r).fill(false);
      const stack = [[0, 0]];
      visited[0] = true;
      while (stack.length) {
        const [x, y] = stack[stack.length - 1];
        const options = Object.entries(DIRS).filter(([, [dx, dy]]) => {
          const nx = x + dx;
          const ny = y + dy;
          return (
            nx >= 0 && ny >= 0 && nx < c && ny < r && !visited[idx(nx, ny)]
          );
        });
        if (!options.length) {
          stack.pop();
          continue;
        }
        const [dir, [dx, dy, bit]] = options[randInt(options.length)];
        const nx = x + dx;
        const ny = y + dy;
        open[idx(x, y)] |= bit;
        open[idx(nx, ny)] |= DIRS[OPPOSITE[dir]][2];
        visited[idx(nx, ny)] = true;
        stack.push([nx, ny]);
      }
      for (let i = 0; i < Math.floor(c * r * loops); i++) {
        const x = randInt(c - 1);
        const y = randInt(r - 1);
        const dir = Math.random() < 0.5 ? "right" : "down";
        const [dx, dy, bit] = DIRS[dir];
        open[idx(x, y)] |= bit;
        open[idx(x + dx, y + dy)] |= DIRS[OPPOSITE[dir]][2];
      }
    }

    function bfs(sx, sy) {
      const dist = new Array(cols * rows).fill(-1);
      const queue = [[sx, sy]];
      dist[idx(sx, sy)] = 0;
      for (let q = 0; q < queue.length; q++) {
        const [x, y] = queue[q];
        for (const d of exits(x, y)) {
          const nx = x + DIRS[d][0];
          const ny = y + DIRS[d][1];
          if (dist[idx(nx, ny)] < 0) {
            dist[idx(nx, ny)] = dist[idx(x, y)] + 1;
            queue.push([nx, ny]);
          }
        }
      }
      return dist;
    }

    function levelConfig(n) {
      return {
        cols: Math.min(6 + n, 22),
        gems: Math.min(3 + Math.floor(n / 2), 12),
        beetles: n >= 3 ? Math.min(1 + Math.floor((n - 3) / 2), 6) : 0,
        fog: n >= 9 ? 2.6 : n >= 6 ? 3.6 : 0,
        loops: n >= 6 ? 0.08 : 0.04,
      };
    }

    function startLevel(n) {
      level = n;
      const cfg = levelConfig(n);
      const aspect = Math.min(
        1.7,
        Math.max(0.6, stage.clientHeight / Math.max(1, stage.clientWidth)),
      );
      const c = cfg.cols;
      const r = Math.max(6, Math.round(c * aspect));
      generate(c, r, cfg.loops);
      seen = new Array(c * r).fill(false);
      fog = cfg.fog;
      exit = { x: c - 1, y: r - 1 };

      const fromStart = bfs(0, 0);
      const cells = [];
      for (let y = 0; y < r; y++) {
        for (let x = 0; x < c; x++) {
          if ((x === 0 && y === 0) || (x === exit.x && y === exit.y)) continue;
          if (fromStart[idx(x, y)] < 3) continue;
          cells.push({ x, y, dead: exits(x, y).length === 1 });
        }
      }
      const ordered = [
        ...shuffle(cells.filter((p) => p.dead)),
        ...shuffle(cells.filter((p) => !p.dead)),
      ];
      gems = ordered.slice(0, cfg.gems).map((p, i) => ({
        x: p.x,
        y: p.y,
        color: GEM_COLORS[i % GEM_COLORS.length],
      }));
      gemTotal = gems.length;

      const far = shuffle(
        cells.filter((p) => fromStart[idx(p.x, p.y)] > (c + r) / 2),
      );
      beetles = far.slice(0, cfg.beetles).map((p) => ({
        x: p.x,
        y: p.y,
        fx: p.x,
        fy: p.y,
        dir: exits(p.x, p.y)[0],
        t: 1,
      }));

      player = {
        x: 0,
        y: 0,
        fx: 0,
        fy: 0,
        from: null,
        t: 1,
        dir: null,
        nextDir: null,
        inv: 0,
        face: "right",
      };
      par = computePar();
      elapsed = 0;
      ouch = 0;
      shake = 0;
      reveal();
      scene.setLevel({ level, cols, rows, open, exit, fog });
      resize();
      updateHud();
    }

    function computePar() {
      let at = { x: 0, y: 0 };
      let steps = 0;
      const left = [...gems];
      while (left.length) {
        const dist = bfs(at.x, at.y);
        left.sort((a, b) => dist[idx(a.x, a.y)] - dist[idx(b.x, b.y)]);
        const g = left.shift();
        steps += dist[idx(g.x, g.y)];
        at = g;
      }
      steps += bfs(at.x, at.y)[idx(exit.x, exit.y)];
      return Math.ceil(steps / 4.5 + 3);
    }

    function reveal() {
      if (!fog) return;
      const R = Math.ceil(fog);
      for (let y = player.y - R; y <= player.y + R; y++) {
        for (let x = player.x - R; x <= player.x + R; x++) {
          if (
            x >= 0 &&
            y >= 0 &&
            x < cols &&
            y < rows &&
            Math.hypot(x - player.x, y - player.y) <= fog
          ) {
            seen[idx(x, y)] = true;
          }
        }
      }
    }

    const KEYMAP = {
      arrowup: "up",
      w: "up",
      arrowdown: "down",
      s: "down",
      arrowleft: "left",
      a: "left",
      arrowright: "right",
      d: "right",
    };

    function steer(dir) {
      if (state !== "playing" || !player) return;
      queueDirection(player, dir);
    }

    window.addEventListener("keydown", (ev) => {
      const k = ev.key.toLowerCase();
      const dir = KEYMAP[k];
      if (dir) {
        if (state === "playing") ev.preventDefault();
        if (!ev.repeat) steer(dir);
      } else if ((k === "p" || k === "escape") && !ev.repeat) {
        togglePause();
      } else if (
        k === "enter" &&
        !ev.repeat &&
        state !== "playing" &&
        !overlay.hidden &&
        !ev.target.closest?.("a, button")
      ) {
        ev.preventDefault();
        startBtn.click();
      }
    });
    window.addEventListener("blur", () => {
      clearPad();
      if (state === "playing") togglePause();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && state === "playing") togglePause();
    });

    const pad = document.getElementById("pad");
    let padPointerId = null;
    let activePadBtn = null;

    function clearPad() {
      if (activePadBtn) {
        activePadBtn.classList.remove("held");
        activePadBtn = null;
      }
      padPointerId = null;
    }

    function updatePadAt(clientX, clientY) {
      const btn = document
        .elementFromPoint(clientX, clientY)
        ?.closest("#pad button[data-dir]");
      if (btn === activePadBtn) return;
      if (activePadBtn) activePadBtn.classList.remove("held");
      activePadBtn = btn || null;
      if (activePadBtn) {
        activePadBtn.classList.add("held");
        steer(activePadBtn.dataset.dir);
      }
    }

    pad.addEventListener("pointerdown", (ev) => {
      const btn = ev.target.closest("button[data-dir]");
      if (!btn) return;
      ev.preventDefault();
      padPointerId = ev.pointerId;
      pad.setPointerCapture(ev.pointerId);
      updatePadAt(ev.clientX, ev.clientY);
    });
    pad.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== padPointerId) return;
      updatePadAt(ev.clientX, ev.clientY);
    });
    const endPad = (ev) => {
      if (ev.pointerId === padPointerId) clearPad();
    };
    pad.addEventListener("pointerup", endPad);
    pad.addEventListener("pointercancel", endPad);
    pad.addEventListener("lostpointercapture", endPad);
    pad.addEventListener("click", (ev) => {
      if (ev.detail !== 0) return;
      const btn = ev.target.closest("button[data-dir]");
      if (btn) steer(btn.dataset.dir);
    });

    let swipe = null;
    canvas.addEventListener("pointerdown", (ev) => {
      if (state !== "playing") return;
      ev.preventDefault();
      swipe = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (!swipe || ev.pointerId !== swipe.id) return;
      const dx = ev.clientX - swipe.x;
      const dy = ev.clientY - swipe.y;
      if (Math.hypot(dx, dy) < 24) return;
      const dir =
        Math.abs(dx) > Math.abs(dy)
          ? dx > 0
            ? "right"
            : "left"
          : dy > 0
            ? "down"
            : "up";
      steer(dir);
      swipe.x = ev.clientX;
      swipe.y = ev.clientY;
    });
    const endSwipe = (ev) => {
      if (swipe && ev.pointerId === swipe.id) swipe = null;
    };
    canvas.addEventListener("pointerup", endSwipe);
    canvas.addEventListener("pointercancel", endSwipe);
    canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());

    function showOverlay(title, html, button, showRestart = false) {
      overlayTitle.textContent = title;
      if (html !== null) overlayBody.innerHTML = html;
      startBtn.textContent = button;
      restartBtn.hidden = !showRestart;
      overlay.hidden = false;
      startBtn.focus({ preventScroll: true });
    }

    startBtn.addEventListener("click", () => {
      if (state === "paused") {
        togglePause();
        return;
      }
      const next =
        state === "done" ? level + 1 : state === "menu" ? unlocked : level;
      overlay.hidden = true;
      state = "playing";
      guardHistory();
      startLevel(next);
      tone(523, 0.12);
      tone(784, 0.2, "triangle", 0.12, 0.1);
    });
    restartBtn.addEventListener("click", () => {
      unlocked = 1;
      store.set("gem-maze-level", 1);
      state = "menu";
      startBtn.click();
    });
    pauseBtn.addEventListener("click", togglePause);

    function togglePause() {
      if (state === "playing") {
        state = "paused";
        clearPad();
        pauseBtn.textContent = "▶";
        pauseBtn.setAttribute("aria-label", "Resume");
        showOverlay("Paused", "<p>The beetles are waiting…</p>", "Resume");
      } else if (state === "paused") {
        state = "playing";
        overlay.hidden = true;
        pauseBtn.textContent = "⏸";
        pauseBtn.setAttribute("aria-label", "Pause");
      }
    }

    function finishLevel() {
      state = "done";
      scene.celebrate(exit.x, exit.y, reducedMotion);
      const t = elapsed;
      const stars = t <= par ? 3 : t <= par * 1.5 ? 2 : 1;
      const bestKey = `gem-maze-best-${level}`;
      const prevBest = Number(store.get(bestKey, "0")) || 0;
      const newBest = !prevBest || t < prevBest;
      if (newBest) store.set(bestKey, t.toFixed(1));
      unlocked = Math.max(unlocked, level + 1);
      store.set("gem-maze-level", unlocked);
      [523, 659, 784, 1047, 1319].forEach((f, i) =>
        tone(f, 0.25, "triangle", 0.12, i * 0.09),
      );
      const nextCfg = levelConfig(level + 1);
      const thisCfg = levelConfig(level);
      let preview = "";
      if (nextCfg.beetles > thisCfg.beetles)
        preview = "🪲 Watch out: more beetles next level!";
      if (nextCfg.fog && !thisCfg.fog)
        preview = "🔦 Next level the lights go out!";
      if (nextCfg.fog < thisCfg.fog)
        preview = "🔦 Next level it gets even darker!";
      showOverlay(
        `Level ${level} cleared!`,
        `<p class="stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</p>
       <p class="big">${t.toFixed(1)} s</p>
       <p>${stars < 3 ? `Beat ${par} s for 3 stars.` : "Speedy!"}${newBest && prevBest ? " 🏆 New best time!" : ""}</p>
       ${preview ? `<p>${preview}</p>` : ""}`,
        `Level ${level + 1} →`,
      );
    }

    function arrive() {
      reveal();
      const g = gems.findIndex((gm) => gm.x === player.x && gm.y === player.y);
      if (g >= 0) {
        const gem = gems.splice(g, 1)[0];
        const n = gemTotal - gems.length;
        tone(880 + n * 60, 0.15, "sine", 0.15);
        tone(1320 + n * 60, 0.2, "sine", 0.1, 0.07);
        scene.collectGem(gem.x, gem.y, gem.color, reducedMotion);
        if (!gems.length) {
          tone(392, 0.5, "triangle", 0.12, 0.15, 784);
          scene.unlockExit(exit.x, exit.y, reducedMotion);
        }
        updateHud();
      }
      if (!gems.length && player.x === exit.x && player.y === exit.y) {
        finishLevel();
      }
    }

    function updateHud() {
      levelEl.textContent = `Level ${level}`;
      gemsEl.textContent = `💎 ${gemTotal - gems.length}/${gemTotal}`;
      clockEl.textContent = `⏱ ${elapsed.toFixed(1)}`;
    }

    function update(dt) {
      ouch = Math.max(0, ouch - dt);
      shake = Math.max(0, shake - dt * 2.8);
      if (state !== "playing") return;

      elapsed += dt;
      clockEl.textContent = `⏱ ${elapsed.toFixed(1)}`;
      player.inv = Math.max(0, player.inv - dt);

      if (player.t < 1) {
        player.t = Math.min(1, player.t + dt * MOVE_SPEED);
        if (player.t >= 1) arrive();
      }
      if (state !== "playing") return;
      if (player.t >= 1) stepPlayer(player, isOpen);
      const ease = player.t;
      player.fx = player.from
        ? player.from.x + (player.x - player.from.x) * ease
        : player.x;
      player.fy = player.from
        ? player.from.y + (player.y - player.from.y) * ease
        : player.y;

      for (const b of beetles) {
        b.t = Math.min(1, b.t + dt * BEETLE_SPEED);
        if (b.t >= 1) {
          let ways = exits(b.x, b.y);
          if (ways.length > 1) ways = ways.filter((d) => d !== OPPOSITE[b.dir]);
          const dir = ways[randInt(ways.length)];
          b.from = { x: b.x, y: b.y };
          b.x += DIRS[dir][0];
          b.y += DIRS[dir][1];
          b.dir = dir;
          b.t = 0;
        }
        b.fx = b.from ? b.from.x + (b.x - b.from.x) * b.t : b.x;
        b.fy = b.from ? b.from.y + (b.y - b.from.y) * b.t : b.y;
        if (
          player.inv <= 0 &&
          Math.hypot(b.fx - player.fx, b.fy - player.fy) < 0.6
        ) {
          elapsed += 5;
          player.inv = 1.5;
          ouch = 1;
          shake = reducedMotion ? 0 : 1;
          scene.bump(player.fx, player.fy, reducedMotion);
          tone(200, 0.3, "sawtooth", 0.1, 0, 80);
        }
      }
    }

    function resize() {
      cssWidth = Math.max(1, stage.clientWidth);
      cssHeight = Math.max(1, stage.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      textCanvas.width = Math.round(cssWidth * dpr);
      textCanvas.height = Math.round(cssHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize(cssWidth, cssHeight, dpr);
    }
    window.addEventListener("resize", resize);

    function drawText() {
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      if (ouch <= 0 || !player) return;
      const wx = player.fx + 0.5 - cols / 2;
      const wz = player.fy + 0.5 - rows / 2;
      const pt = scene.project(wx, 0.9 + (1 - ouch) * 0.7, wz);
      if (!pt) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ouch * 1.3);
      ctx.font = "bold 22px 'Roboto Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(18, 10, 20, 0.85)";
      ctx.strokeText("+5s", pt.x, pt.y);
      ctx.fillStyle = "#f87171";
      ctx.fillText("+5s", pt.x, pt.y);
      ctx.restore();
    }

    let last = performance.now();
    function frame(now) {
      const elapsedSec = Math.max(0.001, (now - last) / 1000);
      const dt = Math.min(0.05, elapsedSec);
      last = now;
      update(dt);
      scene.render(
        {
          player,
          gems,
          beetles,
          exit,
          seen,
          fog,
          ouch,
          shake: state === "playing" ? shake : 0,
        },
        elapsedSec,
        state === "paused" ? 0 : dt,
        reducedMotion,
      );
      drawText();
      requestAnimationFrame(frame);
    }

    updateMute();
    startLevel(1);
    state = "menu";
    startBtn.textContent =
      unlocked > 1 ? `Continue: level ${unlocked}` : "Start";
    restartBtn.hidden = unlocked <= 1;
    startBtn.disabled = false;
    pauseBtn.disabled = false;
    muteBtn.disabled = false;
    startBtn.focus({ preventScroll: true });
    requestAnimationFrame(frame);

    let lastTouchEnd = 0;
    document.addEventListener(
      "touchend",
      (ev) => {
        const onControl = ev.target.closest?.("a, button");
        if (ev.timeStamp - lastTouchEnd < 350 && !onControl)
          ev.preventDefault();
        lastTouchEnd = ev.timeStamp;
      },
      { passive: false },
    );
    document.addEventListener("gesturestart", (ev) => ev.preventDefault());
    document.addEventListener(
      "touchstart",
      (ev) => {
        const x = ev.touches[0]?.clientX ?? window.innerWidth / 2;
        const atEdge = x < 24 || x > window.innerWidth - 24;
        if (atEdge && !ev.target.closest?.("a, button")) ev.preventDefault();
      },
      { passive: false },
    );

    let guardingHistory = false;
    function guardHistory() {
      if (guardingHistory) return;
      guardingHistory = true;
      try {
        history.pushState({ inGame: true }, "");
        window.addEventListener("popstate", () =>
          history.pushState({ inGame: true }, ""),
        );
      } catch {
        // history unavailable
      }
    }

    function wakeAudio() {
      if (muted) return;
      try {
        audio ??= new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state !== "running") audio.resume();
      } catch {
        // no audio
      }
    }
    for (const type of ["touchend", "click", "keydown"]) {
      document.addEventListener(type, wakeAudio, true);
    }
  }

  import("./scene/scene.js")
    .then(({ createScene }) => initGame(createScene))
    .catch((err) => {
      console.error("Gem Maze could not start:", err);
      document.getElementById("overlay-body").textContent =
        "The 3D graphics could not start. Try reloading the page.";
      document.getElementById("start-btn").textContent = "Unavailable";
    });
})();
