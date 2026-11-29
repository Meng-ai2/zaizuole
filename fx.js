/* ============================================================
 * fx.js —— 音效 + 烟花粒子（原生 Web Audio + Canvas，零素材、零依赖）
 * 用法：<script src="fx.js"></script>  放在 app.js 之前
 * window.FX = { coin(), boom(x, y), say(text), muted }
 * 规则：任何失败都静默返回，绝不报错、绝不弹窗
 * ============================================================ */

window.FX = (function () {
  "use strict";

  var muted = false;
  var audioCtx = null;
  var masterGain = null;

  var MAX = 260;
  var COLORS = ["#F2F2F2", "#FFD166", "#FF3B3B"];
  var canvas = null;
  var ctx = null;
  var parts = [];
  var rafId = null;
  var running = false;
  var lastT = 0;

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === "suspended") {
        try { audioCtx.resume(); } catch (err) {}
      }
      return audioCtx;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
      if (audioCtx.createDynamicsCompressor) {
        var comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 12;
        comp.ratio.value = 8;
        comp.attack.value = 0.002;
        comp.release.value = 0.1;
        comp.connect(audioCtx.destination);
        masterGain = comp;
      } else {
        masterGain = audioCtx.destination;
      }
      if (audioCtx.state === "suspended") {
        try { audioCtx.resume(); } catch (err) {}
      }
    } catch (err) {
      return null;
    }
    return audioCtx;
  }

  function tone(ac, t, freq, dur) {
    var o = ac.createOscillator();
    var g = ac.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(masterGain || ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function coin() {
    if (muted) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var t = ac.currentTime;
      tone(ac, t, 1200, 0.06);
      tone(ac, t + 0.07, 1800, 0.06);
    } catch (err) {
      // 静默
    }
  }

  function nag(level) {
    if (muted) return;
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var t = ac.currentTime;
      var n = Math.max(1, Math.min(6, Math.floor(Number(level) || 1)));
      for (var i = 0; i < n; i++) {
        var f = 760 + i * 140;
        tone(ac, t + i * 0.24, f, 0.14);
        tone(ac, t + i * 0.24 + 0.16, f * 1.25, 0.1);
      }
    } catch (err) {
      // 静默
    }
  }

  function reducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (err) {
      return false;
    }
  }

  function ensureCanvas() {
    if (canvas) return;
    try {
      canvas = document.createElement("canvas");
      canvas.id = "fx";
      canvas.style.position = "fixed";
      canvas.style.inset = "0";
      canvas.style.pointerEvents = "none";
      canvas.style.zIndex = "9999";
      document.body.appendChild(canvas);
      ctx = canvas.getContext("2d");
      if (!ctx) {
        canvas = null;
        return;
      }
      resize();
      window.addEventListener("resize", resize);
    } catch (err) {
      canvas = null;
      ctx = null;
    }
  }

  function resize() {
    if (!canvas || !ctx) return;
    var dpr = window.devicePixelRatio || 1;
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function boom(x, y) {
    if (reducedMotion()) return;
    ensureCanvas();
    if (!ctx) return;
    var n = 120;
    for (var i = 0; i < n; i++) {
      var p;
      if (parts.length >= MAX) {
        p = parts.splice(0, 1)[0];
      } else {
        p = {};
      }
      var ang = Math.random() * Math.PI * 2;
      var spd = 120 + Math.random() * 380;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 90;
      p.life = 1;
      p.decay = 0.008 + Math.random() * 0.012;
      p.size = 2 + Math.random() * 3;
      p.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      parts.push(p);
    }
    if (!running) {
      running = true;
      lastT = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  function loop(now) {
    rafId = null;
    try {
      var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
      lastT = now;
      var w = window.innerWidth;
      var h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      var drag = Math.max(0, 1 - 1.8 * dt);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.vy += 700 * dt;
        p.vx *= drag;
        p.vy *= drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= p.decay * dt * 60;
        if (p.life <= 0 || p.x < -30 || p.x > w + 30 || p.y > h + 20) {
          parts.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life > 1 ? 1 : Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      if (parts.length) {
        rafId = requestAnimationFrame(loop);
      } else {
        running = false;
        lastT = 0;
      }
    } catch (err) {
      parts.length = 0;
      running = false;
      lastT = 0;
    }
  }

  function hasZhVoice() {
    try {
      var vs = window.speechSynthesis.getVoices();
      for (var i = 0; i < vs.length; i++) {
        if (String(vs[i].lang || "").toLowerCase().indexOf("zh") === 0) return true;
      }
    } catch (err) {}
    return false;
  }

  function speakNow(text) {
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = 1.2;
    var vs = window.speechSynthesis.getVoices();
    for (var i = 0; i < vs.length; i++) {
      if (String(vs[i].lang || "").toLowerCase().indexOf("zh") === 0) {
        u.voice = vs[i];
        break;
      }
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  function say(text) {
    if (muted) return;
    if (!text) return;
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;
    try {
      if (hasZhVoice()) {
        speakNow(text);
        return;
      }
      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.addEventListener("voiceschanged", function once() {
          window.speechSynthesis.removeEventListener("voiceschanged", once);
          try {
            if (hasZhVoice()) speakNow(text);
          } catch (err) {}
        });
      }
    } catch (err) {
      // 静默
    }
  }

  function unlock() {
    ensureAudio();
  }

  return {
    coin: coin,
    boom: boom,
    say: say,
    nag: nag,
    unlock: unlock,
    muted: muted
  };
})();
