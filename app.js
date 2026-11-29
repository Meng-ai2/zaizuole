(function () {
  "use strict";

  var PERSONAS = ["rage", "green", "cold", "sister", "buddy"];
  var DEMO = (function () {
    var m = window.location.search.match(/(\?|&)demo=(\d+)/);
    return m ? Number(m[2]) : 0;
  })();
  var SCALE = (DEMO > 0 || /(\?|&)fast=1/.test(window.location.search)) ? 0.2 : 1;

  var state = {
    screen: "input",
    task: "",
    persona: "rage",
    answer: "",
    layer: 0,
    cutIndex: 0,
    finished: false,
    shakeN: 0,
    doneCuts: 0,
    typedText: "",
    repeatN: 0,
    sleepLevel: 0,
    routeIdx: 0,
    expertName: "",
    customIdx: -1,
    missionSeq: null,
    lastGrade: "",
    perfSet: false,
    lastStreak: 0,
    lastTotal: 0,
    lastBadge: "",
    planStep: 0,
    planOut: "",
    planHate: 0,
    planSeq: null,
    planDiff: 0,
    quickCut: 0,
    typeCode: "",
    examName: "",
    examDate: "",
    examStage: "",
    examCuts: null,
    listMode: false,
    listTasks: [],
    listIdx: 0,
    infoPanel: "",
    optTab: "nag"
  };

  var clock = null;
  var tickId = null;
  var stats = { cut: [], usedSplit: false, usedRenew: false };

  var subText = "";
  var subShownAt = 0;
  var subQueue = "";
  var popupOpen = false;
  var popupStart = 0;
  var popupLine = "";
  var pausedStart = 0;
  var tapOnce = null;
  var soundUnlocked = false;
  var quizStep = 0;
  var quizScores = null;
  var quizType = [];
  var quizWatch = [];
  var quizDepth = "std";
  var optPanel = false;
  var cardPanel = false;
  var lastCardTone = "rage";
  var exitGuardAt = 0;
  var holdAt = 0;
  var autoNextTimer = null;
  var restOpen = false;
  var restOpenStart = 0;
  var restPause = false;
  var restPauseStart = 0;
  var restUntil = 0;

  function readMute() {
    try {
      return window.localStorage.getItem("zdl.mute") === "1";
    } catch (err) {
      return false;
    }
  }

  function writeMute(v) {
    try {
      window.localStorage.setItem("zdl.mute", v ? "1" : "0");
    } catch (err) {
      // ignore
    }
  }

  function readJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v && typeof v === "object" ? v : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, v) {
    try {
      window.localStorage.setItem(key, JSON.stringify(v));
    } catch (err) {
      // ignore
    }
  }

  function readProfile() { return readJSON("zdl.profile", null); }
  function writeProfile(v) { writeJSON("zdl.profile", v); }

  function readOpt() {
    var C = window.COACH || {};
    var d = C.defaults || {};
    var saved = readJSON("zdl.opt", null) || {};
    var out = {};
    for (var k in d) out[k] = (saved[k] === undefined) ? d[k] : saved[k];
    return out;
  }
  function writeOpt(v) { writeJSON("zdl.opt", v); }

  function readCustom() {
    var v = readJSON("zdl.custom", null);
    return Array.isArray(v) ? v : [];
  }
  function writeCustom(v) { writeJSON("zdl.custom", v); }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function readStreak() {
    var v = readJSON("zdl.streak", null);
    return (v && typeof v.days === "number") ? v : { last: "", days: 0 };
  }

  function touchStreak() {
    var s = readStreak();
    var t = todayKey();
    if (s.last === t) return s.days;
    var d = new Date();
    d.setDate(d.getDate() - 1);
    var y = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    s.days = (s.last === y) ? s.days + 1 : 1;
    s.last = t;
    writeJSON("zdl.streak", s);
    return s.days;
  }

  function readCuts() {
    var v = readJSON("zdl.cuts", null);
    return (v && typeof v.total === "number") ? v.total : 0;
  }

  function addCuts() {
    var t = readCuts() + 1;
    writeJSON("zdl.cuts", { total: t });
    return t;
  }

  function badgeFor(total) {
    var C = window.COACH || {};
    var list = C.badges || [];
    var got = "";
    for (var i = 0; i < list.length; i++) {
      if (total >= list[i].need) got = list[i].name;
    }
    return got;
  }

  var profile = readProfile();
  var opt = readOpt();

  var fxMuted = readMute();
  if (window.FX) window.FX.muted = fxMuted;

  var repeatTimer = null;
  var lastSleepMinute = -1;

  function $(sel) { return document.querySelector(sel); }

  function firstTask() {
    var B = window.BACKUP || {};
    var keys = Object.keys(B);
    return keys.length ? keys[0] : "";
  }

  function taskClass(task) {
    var T = window.TASKS || {};
    var t = String(task || "").toLowerCase();
    var keys = Object.keys(T);
    for (var i = 0; i < keys.length; i++) {
      var k = T[keys[i]];
      var ks = k.keys || [];
      for (var j = 0; j < ks.length; j++) {
        if (t.indexOf(ks[j]) !== -1) return k;
      }
    }
    return null;
  }

  function isQuickTask() {
    return !DEMO &&
      !(window.BACKUP || {})[state.task] &&
      !(taskClass(state.task) && taskClass(state.task).routes && taskClass(state.task).routes.length) &&
      String(state.task).trim().length <= 6;
  }

  function fillTask(cuts, task) {
    var out = [];
    for (var i = 0; i < cuts.length; i++) {
      var c = cuts[i];
      var o = { id: c.id, text: String(c.text || "").split("{task}").join(task), sub: [] };
      for (var j = 0; j < (c.sub || []).length; j++) {
        o.sub.push(String(c.sub[j]).split("{task}").join(task));
      }
      out.push(o);
    }
    return out;
  }

  function depthCut(cuts) {
    var d = (profile && profile.depth) || "std";
    if (d === "light") return cuts.slice(0, 2);
    return cuts;
  }

  var SEC_BY_DIFF = [60, 90, 120, 180, 240];

  function readPerf() {
    var v = readJSON("zdl.perf", null);
    return (v && v.mode) || "";
  }

  function readPerfData() {
    var v = readJSON("zdl.perf", null) || {};
    return { mode: v.mode || "", recent: (v.recent && v.recent.length) ? v.recent : [] };
  }

  function perCutSecByDiff(d) {
    var idx = d ? Math.max(0, Math.min(4, d - 1)) : 2;
    var p = readPerf();
    if (p === "shrink") idx = Math.max(0, idx - 1);
    if (p === "grow") idx = Math.min(4, idx + 1);
    return SEC_BY_DIFF[idx];
  }

  function perCutSec(cls) {
    return perCutSecByDiff((cls && cls.difficulty) || 0);
  }

  function starStr(d) {
    if (!d) return "";
    return "★★★★★".slice(0, d) + "☆☆☆☆☆".slice(0, 5 - d);
  }

  function rampF(n) {
    return Math.min(0.5 + 0.25 * (Math.max(1, n) - 1), 1.5);
  }

  function rampTotal(base, n) {
    var sum = 0;
    for (var i = 1; i <= n; i++) sum += base * rampF(i);
    return sum;
  }

  function cloneCut(c, auxName) {
    var o = {
      id: c.id,
      text: c.text,
      seconds: c.seconds,
      sub: c.sub,
      auxName: auxName || ""
    };
    return o;
  }

  function buildSeq(cls) {
    var routes = cls.routes || [];
    var ans = state.answer || "vague";
    var mainRoute = routes[Math.min(state.routeIdx, routes.length - 1)] || routes[0];
    var main = (mainRoute.cuts && (mainRoute.cuts[ans] || mainRoute.cuts.vague)) || [];
    main = depthCut(main);
    var aux = [];
    for (var i = 0; i < routes.length; i++) {
      if (i === state.routeIdx) continue;
      var grp = (routes[i].cuts && (routes[i].cuts[ans] || routes[i].cuts.vague)) || [];
      for (var j = 0; j < grp.length; j++) aux.push(cloneCut(grp[j], routes[i].name || ""));
    }
    var seq = [];
    var ai = 0;
    for (var m = 0; m < main.length; m++) {
      seq.push(cloneCut(main[m], ""));
      if ((m + 1) % 2 === 0 && aux[ai]) {
        seq.push(aux[ai]);
        ai++;
      }
    }
    while (aux[ai]) {
      seq.push(aux[ai]);
      ai++;
    }
    return seq;
  }

  /* ---------- exam tasks ---------- */

  function examHit(task) {
    var C = window.COACH || {};
    var keys = (C.exam && C.exam.keys) || [];
    var t = String(task || "");
    for (var i = 0; i < keys.length; i++) {
      if (t.indexOf(keys[i]) !== -1) return keys[i];
    }
    return "";
  }

  function examMon(task) {
    var C = window.COACH || {};
    var re = (C.exam && C.exam.monRe) || null;
    if (!re) return 0;
    var m = String(task || "").match(re);
    return m ? Number(m[1]) : 0;
  }

  function examDateGuess(mon) {
    if (!mon || mon < 1 || mon > 12) return null;
    var now = new Date();
    var y = now.getFullYear();
    var wd = new Date(y, mon - 1, 1).getDay();
    var off = (6 - wd + 7) % 7;
    var day = 1 + off + 7;
    var guess = new Date(y, mon - 1, day);
    var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (guess.getTime() < t0.getTime()) {
      var wd2 = new Date(y + 1, mon - 1, 1).getDay();
      var off2 = (6 - wd2 + 7) % 7;
      guess = new Date(y + 1, mon - 1, 1 + off2 + 7);
    }
    return guess;
  }

  function examGuessFor(task) {
    var mon = examMon(task);
    if (mon) return examDateGuess(mon);
    var a = examDateGuess(6);
    var b = examDateGuess(12);
    if (!a) return b;
    if (!b) return a;
    return a.getTime() <= b.getTime() ? a : b;
  }

  function fmtDate(d) {
    if (!d) return "";
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function daysToExam(dateStr) {
    var p = String(dateStr || "").split("-");
    if (p.length !== 3) return -1;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var now = new Date();
    var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((d.getTime() - t0.getTime()) / 86400000);
  }

  function examStageByDays(days) {
    var C = window.COACH || {};
    var st = (C.exam && C.exam.stages) || [];
    for (var i = 0; i < st.length; i++) {
      if (days >= st[i].min) return st[i];
    }
    return st[st.length - 1] || null;
  }

  /* ---------- multi-task list ---------- */

  function splitTaskList(task) {
    var parts = String(task || "").split(/[\n，,、;；]+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = String(parts[i]).trim();
      if (p) out.push(p);
    }
    return out;
  }

  function listCutFor(task) {
    var B = window.BACKUP || {};
    if (B[task]) {
      var tbl = B[task];
      var grp = tbl.vague || tbl[Object.keys(tbl)[0]] || [];
      return grp[0] ? fillTask([grp[0]], task) : [];
    }
    var cls = taskClass(task);
    if (cls && cls.routes && cls.routes.length) {
      var r0 = cls.routes[0] || {};
      var cuts0 = r0.cuts || {};
      var grp2 = cuts0.vague || cuts0[Object.keys(cuts0)[0]] || [];
      return grp2[0] ? fillTask([grp2[0]], task) : [];
    }
    if (String(task).trim().length <= 6) {
      return fillTask((window.COACH || {}).quick || [], task);
    }
    var fb = (window.COACH || {}).fallback || {};
    return (fb.vague && fb.vague[0]) ? fillTask([fb.vague[0]], task) : [];
  }

  /* ---------- full report history ---------- */

  function readHistory() {
    var v = readJSON("zdl.history", null);
    return (v && v.tasks && typeof v.tasks === "object") ? v : { tasks: {} };
  }

  function histKey() {
    if (state.listMode) return "list:" + state.listTasks.join("|");
    if (state.examCuts) return "exam:" + state.examName;
    return "task:" + state.task;
  }

  function pushHistory() {
    if (DEMO) return;
    var fst = finalStats();
    var h = readHistory();
    var key = histKey();
    var arr = h.tasks[key] || [];
    arr.push({
      d: todayKey(),
      g: fst.grade,
      r: fst.rate,
      s: radarScores(),
      n: state.doneCuts,
      t: stats.cut.length
    });
    if (arr.length > 20) arr = arr.slice(-20);
    h.tasks[key] = arr;
    writeJSON("zdl.history", h);
  }

  function historySvg(arr) {
    var n = Math.min(8, arr.length);
    var pts = arr.slice(-n);
    var x0 = 10;
    var x1 = 210;
    var y0 = 8;
    var y1 = 48;
    var html = "";
    var y50 = (y1 - (y1 - y0) * 0.5).toFixed(1);
    html += '<line x1="' + x0 + '" y1="' + y50 + '" x2="' + x1 + '" y2="' + y50 + '" class="hist-line"/>';
    var xs = [];
    var ys = [];
    for (var i = 0; i < n; i++) {
      xs.push(n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1));
      ys.push(y1 - (y1 - y0) * (Number(pts[i].r) - 0) / 100);
    }
    if (n >= 2) {
      var pstr = "";
      for (var j = 0; j < n; j++) {
        pstr += (j ? " " : "") + xs[j].toFixed(1) + "," + ys[j].toFixed(1);
      }
      html += '<polyline points="' + pstr + '" class="hist-data"/>';
    }
    for (var k = 0; k < n; k++) {
      html += '<circle cx="' + xs[k].toFixed(1) + '" cy="' + ys[k].toFixed(1) + '" r="3" class="hist-dot"/>';
    }
    return html;
  }

  function cutsFor() {
    if (state.examCuts && state.examCuts.length) return state.examCuts;
    if (state.listMode) {
      var cur = state.listTasks[state.listIdx] || state.listTasks[0] || "";
      return listCutFor(cur);
    }
    var B = window.BACKUP || {};
    var table = B[state.task] || null;
    if (table) return table[state.answer] || table.vague || [];
    var cls = taskClass(state.task);
    if (cls && cls.routes && cls.routes.length) {
      if (!state.missionSeq) state.missionSeq = buildSeq(cls);
      return state.missionSeq;
    }
    if (state.planSeq && state.planSeq.length) return state.planSeq;
    if (state.quickCut) {
      return fillTask((window.COACH || {}).quick || [], state.task);
    }
    var C = window.COACH || {};
    var fb = (C.fallback && (C.fallback[state.answer] || C.fallback.vague)) || [];
    return fillTask(fb, state.task);
  }

  function buildPlanSeq() {
    var C = window.COACH || {};
    var cuts = (C.plan && C.plan.cuts && C.plan.cuts[state.planOut || "any"]) || null;
    if (!cuts || !cuts.length) return null;
    var seq = [];
    for (var i = 0; i < cuts.length; i++) {
      var c = cuts[i];
      var subs = [];
      for (var j = 0; j < (c.sub || []).length; j++) {
        subs.push(String(c.sub[j]).split("{task}").join(state.task));
      }
      seq.push({
        id: c.id || ("p" + i),
        text: String(c.text || "").split("{task}").join(state.task),
        sub: subs,
        auxName: ""
      });
    }
    if (seq.length === 3) {
      var h = seq.splice(state.planHate, 1)[0];
      seq.push(h);
    }
    return seq;
  }

  function mmss(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }

  function customLine(stage) {
    if (state.customIdx < 0) return "";
    var cs = readCustom();
    var c = cs[state.customIdx];
    if (c && c.lines && c.lines[stage]) return c.lines[stage];
    return "";
  }

  function line(stage, vars) {
    var c = customLine(stage);
    if (c) {
      var v = vars || {};
      var min = (v.min === undefined) ? "" : String(v.min);
      return String(c).split("{min}").join(min).split("{task}").join(state.task);
    }
    var L = window.LINES || {};
    return typeof L.fill === "function" ? L.fill(state.persona, stage, vars) : "";
  }

  function summaryLine(vars) {
    var L = window.LINES || {};
    return typeof L.summary === "function" ? L.summary(state.persona, vars) : "";
  }

  function quizQuestion() {
    var C = window.COACH || {};
    var qs = C.quiz || [];
    return qs[quizStep] || null;
  }

  function quizPick(i) {
    var q = quizQuestion();
    if (!q) return;
    var o = q.options[i] || q.options[0];
    if (quizScores === null) quizScores = { rage: 0, green: 0, cold: 0, sister: 0, buddy: 0 };
    if (o.tone && quizScores[o.tone] !== undefined) quizScores[o.tone]++;
    if (o.watch) {
      for (var j = 0; j < o.watch.length; j++) quizWatch.push(o.watch[j]);
    }
    if (o.depth) quizDepth = o.depth;
    if (o.tz) quizType.push(o.tz);
    quizStep++;
    if (!quizQuestion()) {
      var best = "rage";
      var bestN = -1;
      for (var t in quizScores) {
        if (quizScores[t] > bestN) { bestN = quizScores[t]; best = t; }
      }
      var seen = {};
      var watch = [];
      for (var k = 0; k < quizWatch.length; k++) {
        if (!seen[quizWatch[k]]) { seen[quizWatch[k]] = 1; watch.push(quizWatch[k]); }
      }
      var C = window.COACH || {};
      var code = quizType.join("");
      var td = ((C.types || {})[code]) || null;
      profile = {
        tone: (td && td.tone) || best,
        watch: watch,
        depth: quizDepth,
        type: code
      };
      writeProfile(profile);
      applyWatch();
      state.persona = profile.tone;
      state.customIdx = -1;
      state.typeCode = code;
      render();
      return;
    }
    render();
  }

  function applyWatch() {
    if (!profile) return;
    var C = window.COACH || {};
    var d = C.defaults || {};
    for (var k in d) {
      if (typeof d[k] !== "boolean") continue;
      opt[k] = profile.watch.indexOf(k) !== -1;
    }
    opt.m10 = true; // escalating nag stays on by default regardless of quiz watch
    writeOpt(opt);
  }

  function speak(text) {
    if (window.FX && typeof window.FX.say === "function") window.FX.say(text);
  }

  function chime() {
    if (window.FX && typeof window.FX.coin === "function") window.FX.coin();
  }

  function readSeen() {
    try {
      var raw = window.localStorage.getItem("zdl.seen");
      if (!raw) return {};
      var o = JSON.parse(raw);
      return (o && typeof o === "object" && !Array.isArray(o)) ? o : {};
    } catch (err) {
      return {};
    }
  }

  function writeSeen(o) {
    try {
      window.localStorage.setItem("zdl.seen", JSON.stringify(o));
    } catch (err) {
      // ignore
    }
  }

  function normalizeTask(text) {
    var s = String(text || "").replace(/\s+/g, "");
    var stripEl = $("#repeat-hint");
    var chars = stripEl ? (stripEl.getAttribute("data-strip") || "").split(/\s+/) : [];
    for (var i = 0; i < chars.length; i++) {
      if (chars[i]) s = s.split(chars[i]).join("");
    }
    return s.slice(0, 12);
  }

  function findSeenKey(seen, norm) {
    if (!norm) return null;
    var keys = Object.keys(seen);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if ((k.indexOf(norm) !== -1 || norm.indexOf(k) !== -1) &&
          Math.abs(k.length - norm.length) <= 6) {
        return k;
      }
    }
    return null;
  }

  function repeatCount(text) {
    var norm = normalizeTask(text);
    if (!norm) return 0;
    var seen = readSeen();
    var key = findSeenKey(seen, norm);
    return key ? ((Number(seen[key]) || 0) + 1) : 0;
  }

  function recordSeen(text) {
    var norm = normalizeTask(text);
    if (!norm) return;
    var seen = readSeen();
    var key = findSeenKey(seen, norm);
    if (key) {
      seen[key] = (Number(seen[key]) || 0) + 1;
    } else {
      seen[norm] = 1;
    }
    var keys = Object.keys(seen);
    while (keys.length > 30) {
      delete seen[keys[0]];
      keys.shift();
    }
    writeSeen(seen);
  }

  function scheduleRepeatCheck() {
    if (repeatTimer !== null) clearTimeout(repeatTimer);
    repeatTimer = setTimeout(function () {
      repeatTimer = null;
      if (state.screen !== "input") return;
      state.repeatN = repeatCount(state.typedText);
      render();
    }, 600);
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function inSleepWindow() {
    var h = new Date().getHours();
    return h >= 21 || h <= 4;
  }

  function sleepRemain(subSecs) {
    var t = new Date();
    var target = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 7, 0, 0);
    if (t.getHours() >= 21) target.setTime(target.getTime() + 86400000);
    var ms = target.getTime() - t.getTime() - (Number(subSecs) || 0) * 1000;
    if (ms < 0) ms = 0;
    return {
      h: Math.floor(ms / 3600000),
      m: Math.floor((ms % 3600000) / 60000)
    };
  }

  function elapsed() {
    if (!clock) return 0;
    return (Date.now() - clock.t0 - clock.paused) / 1000;
  }

  function cutMin() {
    if (!clock) return 1;
    return Math.max(1, Math.round(clock.planned / 60));
  }

  function overtimeMin(e) {
    if (!clock) return 1;
    return Math.max(1, Math.floor((e - clock.dueAt) / 60));
  }

  function logClock(name) {
    console.log("[clock]", name, Math.round(elapsed()));
  }

  function showSub(text) {
    subText = text;
    subShownAt = Date.now();
    subQueue = "";
  }

  function saySubtitle(text) {
    if (!text) return;
    if (Date.now() - subShownAt >= 7000) {
      showSub(text);
    } else {
      subQueue = text;
    }
  }

  function clearClock() {
    if (tickId !== null) {
      clearInterval(tickId);
      tickId = null;
    }
    if (tapOnce) {
      document.removeEventListener("pointerdown", tapOnce);
      tapOnce = null;
    }
    if (clock) {
      clock = null;
      console.log("[clock] cleared");
    }
  }

  function closePopup() {
    if (popupOpen && clock) {
      clock.paused += Date.now() - popupStart;
      popupOpen = false;
      popupStart = 0;
      popupLine = "";
    }
  }

  function renew() {
    if (!clock) return;
    if (opt.m1) {
      clock.dueAt = elapsed() + 25 * SCALE;
      clock.overdueAt = clock.dueAt;
    } else {
      clock.dueAt += 300 * SCALE;
      clock.overdueAt = clock.dueAt + 60 * SCALE;
    }
    clock.dueFired = false;
    clock.overdueFired = false;
    clock.nagAt = clock.dueAt + 30;
    clock.renewals += 1;
    stats.usedRenew = true;
    logClock("renew");
    render();
  }

  function attachFirstTap() {
    if (tapOnce) {
      document.removeEventListener("pointerdown", tapOnce);
    }
    tapOnce = function (e) {
      var el = e.target && e.target.closest ? e.target.closest("[data-action]") : null;
      var action = el ? el.getAttribute("data-action") : "";
      if (action === "done" || action === "split" || action === "renew" || action === "sleep" || action === "unlock-sound") return;
      if (!clock) return;
      clock.interacted = true;
      document.removeEventListener("pointerdown", tapOnce);
      tapOnce = null;
    };
    document.addEventListener("pointerdown", tapOnce);
  }

  function enterMission() {
    var cuts = cutsFor();
    var cut = cuts[state.cutIndex] || cuts[0] || { text: "", seconds: 120, sub: [] };
    var planned;
    if (DEMO === 1) {
      planned = 12;
    } else if (DEMO === 2) {
      planned = 10;
    } else if (state.quickCut || state.listMode) {
      planned = 120 * SCALE;
    } else {
      var bk = (window.BACKUP || {})[state.task];
      if (bk) {
        planned = (Number(cut.seconds) || 120) * rampF(state.cutIndex + 1) * SCALE;
      } else {
        var cls3 = state.listMode ? taskClass(state.listTasks[state.listIdx] || "") : taskClass(state.task);
        var diff3 = state.examCuts ? 5 : (cls3 ? (cls3.difficulty || 0) : (state.planDiff || 2));
        planned = perCutSecByDiff(diff3) * rampF(state.cutIndex + 1) * SCALE;
      }
    }
    clock = {
      planned: planned,
      dueAt: planned,
      overdueAt: planned + 60 * SCALE,
      t0: Date.now(),
      paused: 0,
      renewals: 0,
      beforeFired: false,
      startedFired: false,
      halfFired: false,
      dueFired: false,
      overdueFired: false,
      overduePopups: 0,
      nagAt: planned + 30,
      interacted: false
    };
    subText = "";
    subShownAt = 0;
    subQueue = "";
    popupOpen = false;
    popupStart = 0;
    popupLine = "";
    pausedStart = 0;
    exitGuardAt = 0;
    restOpen = false;
    restOpenStart = 0;
    restPause = false;
    restPauseStart = 0;
    restUntil = 0;
    attachFirstTap();
    clearInterval(tickId);
    tickId = setInterval(tick, 250);
    logClock("enter");
    saySubtitle(line("before", { cutMin: cutMin(), stepIndex: state.cutIndex + 1 }));
    clock.beforeFired = true;
    render();
  }

  function maybeNotify(text) {
    if (!opt.m2 || !text || !document.hidden) return;
    try {
      if (!("Notification" in window)) return;
      if (Notification.permission === "granted") new Notification(text);
    } catch (err) {
      // ignore
    }
  }

  function requestNotify() {
    if (!opt.m2) return;
    try {
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
      }
    } catch (err) {
      // ignore
    }
  }

  function focusData() {
    return readJSON("zdl.focus", { date: "", secs: 0, mark: 0, restN: 0 });
  }

  function restNToday() {
    var f = focusData();
    return (f.date === todayKey()) ? (Number(f.restN) || 0) : 0;
  }

  function focusToday() {
    var f = focusData();
    return f.date === todayKey() ? (Number(f.secs) || 0) : 0;
  }

  function focusMark() {
    var f = focusData();
    return (f.date === todayKey() && f.mark) ? (Number(f.mark) || 0) : 0;
  }

  function writeFocus(secs, mark, restN) {
    var rn = (restN === undefined) ? restNToday() : restN;
    writeJSON("zdl.focus", { date: todayKey(), secs: secs, mark: mark, restN: rn });
  }

  function openRest() {
    restOpen = true;
    restOpenStart = Date.now();
    render();
  }

  function closeRest() {
    if (restOpen && clock) {
      clock.paused += Date.now() - restOpenStart;
    }
    restOpen = false;
    restOpenStart = 0;
  }

  function setRing(e) {
    var rtEl = $("#ring-text");
    if (rtEl) {
      if (!clock) {
        rtEl.textContent = mmss(0);
        rtEl.classList.remove("over");
      } else {
        var over = e - clock.planned;
        if (over > 0) {
          rtEl.textContent = "+" + mmss(over);
          rtEl.classList.add("over");
        } else {
          rtEl.textContent = mmss(Math.max(0, Math.round(clock.planned - e)));
          rtEl.classList.remove("over");
        }
      }
    }
    var ringEl = $("#ring");
    if (ringEl && clock) ringEl.classList.toggle("over", e - clock.planned > 0);
    var rpEl = $(".ring-progress");
    if (rpEl && clock) {
      var prog = clock.planned > 0 ? Math.max(0, Math.min(1, (clock.planned - e) / clock.planned)) : 0;
      rpEl.style.setProperty("--progress", String(prog));
    }
  }

  function tick() {
    if (!clock) return;
    if (popupOpen) return;
    if (restOpen) {
      render();
      return;
    }
    if (restPause) {
      if (Date.now() >= restUntil) {
        restPause = false;
        if (clock) clock.paused += Date.now() - restPauseStart;
        restPauseStart = 0;
        var rn = $("#rest-note");
        saySubtitle(rn ? (rn.getAttribute("data-msg-back") || "") : "");
        render();
      } else {
        render();
      }
      return;
    }
    if (exitGuardAt) {
      if (Date.now() - exitGuardAt >= 60000) {
        exitGuardAt = 0;
        finishFlow();
        return;
      }
      render();
      return;
    }
    var e = elapsed();

    setRing(e);

    if (opt.m9 && !DEMO && state.screen === "mission") {
      var fsec = focusToday() + Math.floor(e);
      var focusNeed = restNToday() >= 1 ? 2700 : 1500;
      if (fsec - focusMark() >= focusNeed) {
        writeFocus(focusToday(), fsec, restNToday());
        openRest();
        return;
      }
    }

    if (e >= clock.overdueAt && clock.overduePopups < (opt.m1 ? 999 : 2)) {
      clock.overdueFired = true;
      clock.overduePopups += 1;
      popupOpen = true;
      popupStart = Date.now();
      popupLine = line("overdue", { overtimeMin: overtimeMin(e) });
      saySubtitle(popupLine);
      speak(popupLine);
      chime();
      maybeNotify(popupLine);
      logClock("overdue");
      render();
      return;
    }
    if (e >= clock.dueAt && !clock.dueFired) {
      clock.dueFired = true;
      var dueLine = line("due");
      saySubtitle(dueLine);
      speak(dueLine);
      chime();
      maybeNotify(dueLine);
      logClock("due");
      render();
      return;
    }
    if (opt.m10 && !DEMO && e > clock.planned && e >= clock.nagAt) {
      clock.nagAt = e + 30;
      var otm = Math.floor((e - clock.planned) / 60);
      var nagLine = otm < 1 ? line("due") : line("overdue", { overtimeMin: overtimeMin(e) });
      saySubtitle(nagLine);
      speak(nagLine);
      if (window.FX && typeof window.FX.nag === "function") window.FX.nag(2 + otm);
      maybeNotify(nagLine);
      logClock("nag");
      render();
      return;
    }
    if (e >= clock.planned / 2 && !clock.halfFired) {
      clock.halfFired = true;
      saySubtitle(line("half"));
      logClock("half");
      render();
      return;
    }
    if (clock.interacted && !clock.startedFired) {
      clock.startedFired = true;
      saySubtitle(line("started"));
      logClock("started");
      render();
      return;
    }

    if (subText && Date.now() - subShownAt >= 4000) {
      subText = "";
      render();
    } else if (!subText && subQueue && Date.now() - subShownAt >= 7000) {
      showSub(subQueue);
      render();
    }

    if (state.screen === "mission" && inSleepWindow()) {
      var minStamp = Math.floor(Date.now() / 60000);
      if (minStamp !== lastSleepMinute) {
        lastSleepMinute = minStamp;
        render();
      }
    }
  }

  function scheduleAutoNext() {
    if (autoNextTimer !== null) clearTimeout(autoNextTimer);
    autoNextTimer = setTimeout(function () {
      autoNextTimer = null;
      if (state.screen !== "done" || state.finished) return;
      var more = state.listMode ?
        (state.listIdx + 1 < state.listTasks.length) :
        (state.cutIndex + 1 < (cutsFor().length || 3));
      if (!more) return;
      if (state.listMode) state.listIdx += 1;
      else state.cutIndex += 1;
      state.layer = 0;
      state.finished = false;
      state.screen = "mission";
      enterMission();
    }, 3000);
  }

  function swapAuxCut(seq) {
    for (var i = state.cutIndex + 1; i < seq.length; i++) {
      if (seq[i].auxName) {
        var c = seq.splice(i, 1)[0];
        seq.splice(state.cutIndex, 1, c);
        return true;
      }
    }
    return false;
  }

  function doCut(btn) {
    if (!clock) return;
    if (window.FX && typeof window.FX.coin === "function") window.FX.coin();
    if (window.FX && typeof window.FX.boom === "function" && btn) {
      var r = btn.getBoundingClientRect();
      window.FX.boom(r.left + r.width / 2, r.top + r.height / 2);
    }
    if (clock) {
      stats.cut.push({ planned: clock.planned, actual: elapsed(), skipped: false });
    }
    state.doneCuts += 1;
    clearClock();
    state.finished = false;
    state.screen = "done";
    if (!DEMO) {
      var act = Math.round(elapsed());
      var f = focusData();
      var fs = (f.date === todayKey()) ? (Number(f.secs) || 0) + act : act;
      var fm = (f.date === todayKey()) ? (Number(f.mark) || 0) : 0;
      writeFocus(fs, fm);
      state.lastStreak = touchStreak();
      state.lastTotal = addCuts();
      state.lastBadge = badgeFor(state.lastTotal);
    }
    render();
    if (opt.m5) scheduleAutoNext();
  }

  function skipCut() {
    if (clock) {
      stats.cut.push({ planned: clock.planned, actual: elapsed(), skipped: true });
    }
    if (state.listMode) {
      if (state.listIdx + 1 < state.listTasks.length) {
        state.listIdx += 1;
        state.layer = 0;
        clearClock();
        state.screen = "mission";
        enterMission();
      } else {
        finishFlow();
      }
      return;
    }
    var total = cutsFor().length || 3;
    if (state.cutIndex + 1 < total) {
      state.cutIndex += 1;
      state.layer = 0;
      clearClock();
      state.screen = "mission";
      enterMission();
    } else {
      finishFlow();
    }
  }

  function finishFlow() {
    clearClock();
    restOpen = false;
    restOpenStart = 0;
    restPause = false;
    restPauseStart = 0;
    restUntil = 0;
    if (!DEMO && stats.cut.length > 0 && !state.perfSet) {
      autoPerf(finalStats().grade);
    }
    if (!DEMO && stats.cut.length > 0) pushHistory();
    state.screen = "done";
    state.finished = true;
    render();
  }

  function finalStats() {
    var sumP = 0;
    var sumA = 0;
    var over = 0;
    var done = 0;
    for (var i = 0; i < stats.cut.length; i++) {
      var c = stats.cut[i];
      sumP += c.planned;
      sumA += c.actual;
      if (c.actual > c.planned) over += 1;
      if (!c.skipped) done += 1;
    }
    var plannedMin = Math.round(sumP / 60);
    var actualMin = Math.max(1, Math.round(sumA / 60));
    var total = stats.cut.length;
    var rate = total ? Math.round((1 - over / total) * 100) : 100;
    var grade = (total && over === 0) ? "s" : (rate >= 80 ? "a" : (rate >= 50 ? "b" : "c"));
    return {
      plannedMin: plannedMin,
      actualMin: actualMin,
      diffMin: Math.max(0, actualMin - plannedMin),
      overtimeSteps: over,
      doneSteps: done,
      rate: rate,
      grade: grade
    };
  }

  function radarScores() {
    var cs = stats.cut;
    var n = cs.length;
    var out = { start: 50, exec: 0, rate: 100, focus: 50, stamina: 50, help: 40 };
    if (!n) return out;
    var fst = finalStats();
    out.rate = fst.rate;
    out.exec = Math.round(fst.doneSteps / n * 100);
    var t = [];
    var skipped = 0;
    for (var i = 0; i < n; i++) {
      if (cs[i].skipped) skipped++;
      else t.push(cs[i]);
    }
    var m = t.length;
    if (m) {
      var first = t[0];
      var r1 = first.planned > 0 ? first.actual / first.planned : 1;
      out.start = Math.round(Math.max(20, Math.min(100, 100 - (r1 - 1) * 50)));
      var sumDev = 0;
      for (var j = 0; j < m; j++) {
        sumDev += Math.abs(t[j].actual - t[j].planned) / Math.max(1, t[j].planned);
      }
      out.focus = Math.round(Math.max(20, Math.min(100, 100 - (sumDev / m) * 40)));
      var run = 0;
      var maxRun = 0;
      for (var k = 0; k < m; k++) {
        if (t[k].actual <= t[k].planned) {
          run++;
          if (run > maxRun) maxRun = run;
        } else {
          run = 0;
        }
      }
      var base = Math.round(maxRun / m * 100);
      var pen = stats.usedRenew ? 15 : 0;
      out.stamina = Math.round(Math.max(20, Math.min(100, base - pen + 20)));
    }
    out.help = 30 + (stats.usedSplit ? 30 : 0) + (stats.usedRenew ? 30 : 0) + (skipped ? 0 : 10);
    out.help = Math.min(100, out.help);
    return out;
  }

  function radarHtml(sc) {
    var cx = 110;
    var cy = 95;
    var R = 68;
    var ang = [-90, -30, 30, 90, 150, 210];
    function pt(a, r) {
      var rad = a * Math.PI / 180;
      return (cx + Math.cos(rad) * r).toFixed(1) + "," + (cy + Math.sin(rad) * r).toFixed(1);
    }
    var html = "";
    for (var g = 1; g <= 4; g++) {
      var rr = R * g / 4;
      var gp = [];
      for (var i = 0; i < 6; i++) gp.push(pt(ang[i], rr));
      html += '<polygon points="' + gp.join(" ") + '" class="radar-grid"/>';
    }
    for (var a = 0; a < 6; a++) {
      var axy = pt(ang[a], R).split(",");
      html += '<line x1="110" y1="95" x2="' + axy[0] + '" y2="' + axy[1] + '" class="radar-axis"/>';
    }
    var keys = ["start", "exec", "rate", "focus", "stamina", "help"];
    var dp = [];
    for (var d = 0; d < 6; d++) {
      var v = sc[keys[d]] || 0;
      dp.push(pt(ang[d], R * v / 100));
    }
    html += '<polygon points="' + dp.join(" ") + '" class="radar-data"/>';
    for (var o = 0; o < 6; o++) {
      var xy = dp[o].split(",");
      html += '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="3" class="radar-dot"/>';
    }
    return html;
  }

  function autoPerf(grade) {
    if (!grade) return;
    var p = readPerfData();
    var r = p.recent.concat([grade]).slice(-3);
    var mode = p.mode;
    if (r.length >= 3) {
      var allGood = true;
      var allBad = true;
      for (var i = 0; i < r.length; i++) {
        if (r[i] !== "s" && r[i] !== "a") allGood = false;
        if (r[i] !== "c") allBad = false;
      }
      if (allGood) mode = "grow";
      if (allBad) mode = "shrink";
    }
    writeJSON("zdl.perf", { mode: mode, recent: r });
  }

  function cardHtml(name, tag, barClass, persona, action, idx, stars) {
    var rec = (profile && profile.tone === persona) ? '<span class="rec-badge"></span>' : "";
    var dataIdx = (idx === undefined || idx === null) ? "" : ' data-idx="' + idx + '"';
    return '<button class="persona-card" data-action="' + action + '" data-persona="' + persona + '"' + dataIdx + '>' +
      '<span class="bar ' + barClass + '"></span>' +
      '<span class="p-name">' + (name || "") + '</span>' +
      '<span class="p-tag">' + (tag || "") + (stars ? " · " + stars : "") + '</span>' +
      rec +
      '</button>';
  }

  function personaCardsHtml() {
    var html = "";
    var cls = taskClass(state.task);
    var expert = cls && cls.expert;
    if (expert) {
      html += cardHtml(expert.name || "", expert.tag || "", "bar-0", expert.tone || "rage", "pick-expert", null, starStr((cls && cls.difficulty) || 0));
    } else if (!(window.BACKUP || {})[state.task] && !isQuickTask()) {
      var fb = (window.COACH || {}).expertFallback;
      if (fb) html += cardHtml(fb.name || "", fb.tag || "", "bar-0", fb.tone || "sister", "pick-expert", null, 0);
    }
    var customs = readCustom();
    for (var i = 0; i < customs.length; i++) {
      html += cardHtml(customs[i].name || "", customs[i].tag || "", "bar-2", customs[i].tone || "rage", "pick-custom", i);
    }
    var L = window.LINES || {};
    for (var j = 0; j < PERSONAS.length; j++) {
      var id = PERSONAS[j];
      var p = L[id] || {};
      html += cardHtml(p.name || id, p.tag || "", "bar-" + j, id, "pick", null);
    }
    return html;
  }

  function fillInfoBody(ib, mode) {
    var C = window.COACH || {};
    if (mode === "type") {
      var code = (profile && profile.type) ? profile.type : state.typeCode;
      var td = (C.types || {})[code] || null;
      var src = $("#type-result");
      var at = function (id, key) {
        var el = src ? src.querySelector(id) : null;
        return el ? (el.getAttribute(key) || "") : "";
      };
      ib.className = "mode-type";
      if (!td) {
        ib.textContent = ib.getAttribute("data-empty-type") || "";
        return;
      }
      var h = '<div class="type-badge"><span class="type-emoji">' + (td.emoji || "") + '</span><span class="type-name">' + (td.name || code) + "</span></div>";
      h += '<p class="type-code">' + at("#type-code", "data-tpl").replace("{c}", code) + "</p>";
      h += '<p class="type-tag">' + (td.tag || "") + "</p>";
      h += '<p class="type-advice">' + at("#type-advice", "data-tpl").replace("{a}", td.advice || "") + "</p>";
      h += '<p class="type-tone">' + at("#type-tone", "data-tpl").replace("{tone}", at("#type-tone", "data-" + (td.tone || ""))) + "</p>";
      ib.innerHTML = h;
      return;
    }
    if (mode === "badges") {
      var total = readCuts();
      var cur = badgeFor(total);
      var list = C.badges || [];
      ib.className = "mode-badges";
      var h2 = '<p class="info-head">' + (ib.getAttribute("data-badge-head") || "")
        .replace("{n}", String(total))
        .replace("{b}", cur || ib.getAttribute("data-badge-none") || "") + "</p>";
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        var got = total >= b.need;
        var st = got
          ? (ib.getAttribute("data-badge-got") || "")
          : (ib.getAttribute("data-badge-locked") || "").replace("{x}", String(b.need - total));
        h2 += '<div class="info-row' + (got ? " got" : "") + '"><span class="info-row-name">' + b.name + '</span><span class="info-row-state">' + st + "</span></div>";
      }
      ib.innerHTML = h2;
      return;
    }
    var H = readHistory();
    var tpl = ib.getAttribute("data-hist-tpl") || "";
    var rows = [];
    var keys = H.tasks || {};
    for (var k in keys) {
      var label = k;
      if (label.indexOf("task:") === 0) label = label.slice(5);
      else if (label.indexOf("exam:") === 0) label = label.slice(5);
      else if (label.indexOf("list:") === 0) label = label.slice(5);
      var arr = keys[k];
      for (var j = arr.length - 1; j >= 0; j--) {
        var it2 = arr[j];
        rows.push(tpl.replace("{d}", it2.d).replace("{l}", label).replace("{g}", String(it2.g).toUpperCase()).replace("{r}", String(it2.r)).replace("{n}", String(it2.n)));
      }
    }
    if (rows.length > 40) rows = rows.slice(0, 40);
    ib.className = "mode-history";
    if (!rows.length) {
      ib.textContent = ib.getAttribute("data-hist-empty") || "";
      return;
    }
    var h3 = "";
    for (var r = 0; r < rows.length; r++) {
      h3 += '<div class="info-row"><span class="info-row-name">' + rows[r] + "</span></div>";
    }
    ib.innerHTML = h3;
  }

  function render() {
    var mb = $("#mute-btn");
    if (mb) {
      mb.textContent = fxMuted ? (mb.getAttribute("data-label-muted") || "") : (mb.getAttribute("data-label-sound") || "");
      mb.classList.toggle("muted", fxMuted);
    }

    var sh = $("#sound-hint");
    if (sh) {
      if (DEMO === 2 && state.screen === "mission" && !fxMuted && !soundUnlocked) {
        sh.textContent = sh.getAttribute("data-hint") || "";
        sh.classList.remove("hidden");
      } else {
        sh.classList.add("hidden");
      }
    }

    var sections = document.querySelectorAll("#app > section[data-screen]");
    for (var i = 0; i < sections.length; i++) {
      sections[i].classList.toggle("active",
        sections[i].getAttribute("data-screen") === state.screen);
    }
    document.body.classList.toggle("hero-on", state.screen === "input");

    if (state.screen === "input") {
      var input = $("#task-input");
      var hint = $("#input-hint");
      if (input) {
        if (state.task === "" && state.shakeN > 0) {
          input.classList.add("shake");
          input.style.animation = "none";
          void input.offsetWidth;
          input.style.animation = "";
        } else {
          input.classList.remove("shake");
        }
        if (input.value !== state.typedText) input.value = state.typedText;
      }
      if (hint) {
        hint.textContent = (state.task === "" && state.shakeN > 0) ? line("intro") : "";
      }
      var rh = $("#repeat-hint");
      if (rh) {
        if (state.repeatN === 2) {
          rh.textContent = rh.getAttribute("data-msg-2") || "";
          rh.classList.remove("hidden");
        } else if (state.repeatN >= 3) {
          rh.textContent = (rh.getAttribute("data-msg-n") || "").replace("{n}", String(state.repeatN));
          rh.classList.remove("hidden");
        } else {
          rh.textContent = "";
          rh.classList.add("hidden");
        }
      }
      var bs = $("#home-badges");
      if (bs) {
        var sd = readStreak().days;
        var ct2 = readCuts();
        var bn2 = badgeFor(ct2);
        var chipS = $("#chip-streak");
        var chipC = $("#chip-cuts");
        var chipT = $("#chip-title");
        if (chipS) {
          chipS.classList.toggle("hidden", !sd || DEMO > 0);
          if (sd && !DEMO) chipS.textContent = (chipS.getAttribute("data-tpl") || "").replace("{n}", String(sd));
        }
        if (chipC) {
          chipC.classList.toggle("hidden", !ct2 || DEMO > 0);
          if (ct2 && !DEMO) chipC.textContent = (chipC.getAttribute("data-tpl") || "").replace("{n}", String(ct2));
        }
        if (chipT) {
          chipT.classList.toggle("hidden", !bn2 || DEMO > 0);
          if (bn2 && !DEMO) chipT.textContent = (chipT.getAttribute("data-tpl") || "").replace("{b}", bn2);
        }
        bs.classList.toggle("hidden", DEMO > 0 || (!sd && !ct2 && !bn2));
      }
      var ehh = $("#exam-history-hint");
      if (ehh) {
        var exKey = examHit(state.typedText || "");
        var hh0 = exKey ? readHistory() : null;
        var arr0 = (hh0 && hh0.tasks["exam:" + exKey]) || null;
        if (arr0 && arr0.length && !DEMO) {
          var last0 = arr0[arr0.length - 1];
          ehh.textContent = (ehh.getAttribute("data-tpl") || "")
            .replace("{d}", last0.d)
            .replace("{n}", String(last0.n))
            .replace("{g}", String(last0.g).toUpperCase())
            .replace("{r}", String(last0.r));
          ehh.classList.remove("hidden");
        } else {
          ehh.classList.add("hidden");
        }
      }
    }

    if (state.screen === "persona") {
      var cards = $("#persona-cards");
      if (cards) cards.innerHTML = personaCardsHtml();
      var rl2 = $("#retest-link");
      if (rl2) rl2.classList.toggle("hidden", DEMO > 0);
      var pt2 = $("#persona-type");
      if (pt2) {
        var C9 = window.COACH || {};
        var td9 = (profile && profile.type) ? ((C9.types || {})[profile.type] || null) : null;
        pt2.classList.toggle("hidden", !td9);
        if (td9) {
          pt2.textContent = (pt2.getAttribute("data-tpl") || "").replace("{t}", (td9.emoji || "") + " " + (td9.name || ""));
        }
      }
    }

    if (state.screen === "exam") {
      var C4 = window.COACH || {};
      var daysE = daysToExam(state.examDate);
      var stageE = examStageByDays(daysE);
      var etE = $("#exam-title");
      if (etE) {
        var monE = examMon(state.task);
        if (!monE) {
          var pm = String(state.examDate || "").split("-");
          monE = pm.length === 3 ? Number(pm[1]) : 0;
        }
        etE.textContent = (etE.getAttribute("data-tpl") || "")
          .replace("{name}", state.examName)
          .replace("{m}", String(monE || ""));
      }
      var edE = $("#exam-date");
      if (edE && edE.value !== state.examDate) edE.value = state.examDate;
      var edyE = $("#exam-days");
      if (edyE) {
        if (daysE === 0) {
          edyE.textContent = edyE.getAttribute("data-msg-today") || "";
        } else if (daysE < 0) {
          edyE.textContent = edyE.getAttribute("data-msg-past") || "";
        } else {
          edyE.textContent = (edyE.getAttribute("data-tpl") || "").replace("{d}", String(daysE));
        }
      }
      var esnE = $("#exam-stage-name");
      if (esnE) esnE.textContent = stageE ? (stageE.name || "") : "";
      var esaE = $("#exam-stage-about");
      if (esaE) esaE.textContent = stageE ? (stageE.about || "") : "";
      var ecE = $("#exam-cuts");
      if (ecE) {
        var cutsE = ((C4.exam && C4.exam.cuts) || {})[stageE ? stageE.id : "base"] || [];
        var eh = "";
        for (var iE = 0; iE < cutsE.length; iE++) {
          eh += '<div class="exam-cut">' +
            '<span class="exam-cut-text">' + (cutsE[iE].text || "") + "</span>" +
            '<span class="exam-cut-sub">' + ((cutsE[iE].sub || []).join(" · ")) + "</span>" +
            "</div>";
        }
        ecE.innerHTML = eh;
      }
      var ehx = $("#exam-history");
      if (ehx) {
        var hh1 = readHistory();
        var arr1 = (hh1.tasks["exam:" + state.examName]) || [];
        if (arr1 && arr1.length && !DEMO) {
          var last1 = arr1[arr1.length - 1];
          ehx.textContent = (ehx.getAttribute("data-tpl") || "")
            .replace("{d}", last1.d)
            .replace("{n}", String(last1.n))
            .replace("{g}", String(last1.g).toUpperCase())
            .replace("{r}", String(last1.r));
          ehx.classList.remove("hidden");
        } else {
          ehx.classList.add("hidden");
        }
      }
    }

    if (state.screen === "quiz") {
      var inRes = !!state.typeCode;
      var qi = $("#quiz-intro");
      if (qi) qi.classList.toggle("hidden", inRes);
      var qs2 = $("#quiz-skip");
      if (qs2) qs2.classList.toggle("hidden", inRes);
      var q = quizQuestion();
      var qq = $("#quiz-q");
      if (qq) {
        qq.classList.toggle("hidden", inRes);
        if (q && !inRes) qq.textContent = q.q || "";
      }
      var qo = $("#quiz-options");
      if (qo) {
        qo.classList.toggle("hidden", inRes);
        if (q && !inRes) {
          var qh = "";
          for (var i = 0; i < q.options.length; i++) {
            qh += '<button class="option" data-action="quiz-pick" data-idx="' + i + '">' + (q.options[i].t || "") + "</button>";
          }
          qo.innerHTML = qh;
        }
      }
      var qp = $("#quiz-progress");
      if (qp) {
        qp.classList.toggle("hidden", inRes);
        if (q && !inRes) {
          var C = window.COACH || {};
          qp.textContent = (qp.getAttribute("data-tpl") || "")
            .replace("{n}", String(quizStep + 1))
            .replace("{total}", String((C.quiz || []).length || 4));
        }
      }
      var tr = $("#type-result");
      if (tr) {
        tr.classList.toggle("hidden", !inRes);
        if (inRes) {
          var C8 = window.COACH || {};
          var td = ((C8.types || {})[state.typeCode]) || {};
          var te = $("#type-emoji");
          if (te) te.textContent = td.emoji || "";
          var tn2 = $("#type-name");
          if (tn2) tn2.textContent = td.name || state.typeCode;
          var tc = $("#type-code");
          if (tc) tc.textContent = (tc.getAttribute("data-tpl") || "").replace("{c}", state.typeCode);
          var tg = $("#type-tag");
          if (tg) tg.textContent = td.tag || "";
          var ta = $("#type-advice");
          if (ta) ta.textContent = (ta.getAttribute("data-tpl") || "").replace("{a}", td.advice || "");
          var tt = $("#type-tone");
          if (tt) {
            var toneName = tt.getAttribute("data-" + (td.tone || "")) || "";
            tt.textContent = (tt.getAttribute("data-tpl") || "").replace("{tone}", toneName);
          }
        }
      }
    }

    if (state.screen === "route") {
      var cls = taskClass(state.task);
      var routes = (cls && cls.routes) || [];
      var rr = $("#route-list");
      if (rr) {
        var rh = "";
        for (var i2 = 0; i2 < routes.length; i2++) {
          var rec = (routes[i2].rec && routes[i2].rec.indexOf(state.answer) !== -1) ? '<span class="rec-badge"></span>' : "";
          rh += '<button class="option route-card" data-action="route-pick" data-idx="' + i2 + '">' +
            (routes[i2].name || "") + rec + "</button>";
        }
        rr.innerHTML = rh;
      }
    }

    if (state.screen === "q1") {
      var intro = $("#intro-line");
      if (intro) intro.textContent = line("intro");
    }

    if (state.screen === "plan") {
      var C7 = window.COACH || {};
      var pqs = (C7.plan && C7.plan.qs) || [];
      var pq = pqs[state.planStep] || null;
      var pqEl = $("#plan-q");
      if (pqEl) pqEl.textContent = pq ? (pq.q || "") : "";
      var po = $("#plan-options");
      if (po) {
        var poh = "";
        if (pq) {
          for (var pi = 0; pi < pq.options.length; pi++) {
            poh += '<button class="option" data-action="plan-pick" data-idx="' + pi + '">' +
              (pq.options[pi].t || "") + "</button>";
          }
        }
        po.innerHTML = poh;
      }
      var pp = $("#plan-progress");
      if (pp) {
        pp.textContent = pq ? (pp.getAttribute("data-tpl") || "")
          .replace("{n}", String(state.planStep + 1))
          .replace("{total}", String(pqs.length || 3)) : "";
      }
    }

    if (state.screen === "mission") {
      var cuts = cutsFor();
      var cut = cuts[state.cutIndex] || cuts[0] || { text: "", seconds: 120, sub: [] };
      var bigText = cut.text || "";
      if (state.layer > 0 && cut.sub && cut.sub[state.layer - 1]) bigText = cut.sub[state.layer - 1];
      var tn = $("#task-name");
      if (tn) {
        if (state.listMode) {
          tn.textContent = (tn.getAttribute("data-list-tpl") || "{t}")
            .replace("{i}", String(state.listIdx + 1))
            .replace("{n}", String(state.listTasks.length))
            .replace("{t}", state.listTasks[state.listIdx] || "");
        } else if (state.examCuts) {
          var stageN = examStageByDays(daysToExam(state.examDate));
          tn.textContent = (tn.getAttribute("data-exam-tpl") || "{t}")
            .replace("{name}", state.examName)
            .replace("{stage}", stageN ? (stageN.name || "") : "");
        } else {
          tn.textContent = state.task;
        }
      }
      var et = $("#expert-tag");
      if (et) {
        et.textContent = state.expertName ? (et.getAttribute("data-tpl") || "").replace("{name}", state.expertName) : "";
      }
      var etg = $("#exam-tag");
      if (etg) {
        if (state.examCuts) {
          var daysM = daysToExam(state.examDate);
          var stageM = examStageByDays(daysM);
          etg.textContent = (etg.getAttribute("data-tpl") || "")
            .replace("{s}", stageM ? (stageM.name || "") : "")
            .replace("{d}", String(daysM));
          etg.classList.remove("hidden");
        } else {
          etg.classList.add("hidden");
        }
      }
      var dt = $("#diff-tag");
      if (dt) {
        var cls2 = taskClass(state.task);
        var bkHit = !!(window.BACKUP || {})[state.task];
        var diff = (cls2 && cls2.difficulty) || (state.planDiff || 0);
        if (state.examCuts || state.listMode) {
          dt.classList.add("hidden");
        } else if (diff && !bkHit) {
          var totalSec = rampTotal(perCutSecByDiff(diff), cuts.length || 3);
          var estMin = Math.max(1, Math.round(totalSec / 60));
          dt.textContent = (dt.getAttribute("data-tpl") || "")
            .replace("{stars}", starStr(diff))
            .replace("{min}", String(estMin));
          dt.classList.remove("hidden");
        } else {
          dt.classList.add("hidden");
        }
      }
      var ct = $("#cut-text");
      if (ct) {
        ct.textContent = bigText;
        ct.classList.remove("small");
        if (ct.scrollHeight > ct.clientHeight + 1) ct.classList.add("small");
      }
      var sh2 = $("#sub-hint");
      if (sh2) {
        var showHint = state.cutIndex === 0 && state.layer === 0 && !cut.auxName && cut.sub && cut.sub.length;
        if (showHint) {
          sh2.textContent = (sh2.getAttribute("data-tpl") || "").replace("{s}", cut.sub.join(" · "));
          sh2.classList.remove("hidden");
        } else {
          sh2.classList.add("hidden");
        }
      }
      var tag = $("#split-tag");
      if (tag) tag.classList.toggle("hidden", state.layer === 0);
      var at = $("#aux-tag");
      if (at) {
        if (cut.auxName) {
          at.textContent = (at.getAttribute("data-tpl") || "").replace("{name}", cut.auxName);
          at.classList.remove("hidden");
        } else {
          at.classList.add("hidden");
        }
      }
      var rn = $("#rest-note");
      if (rn) {
        rn.classList.toggle("hidden", !restPause);
        if (restPause) {
          rn.textContent = (rn.getAttribute("data-tpl") || "")
            .replace("{sec}", String(Math.max(0, Math.round((restUntil - Date.now()) / 1000))));
        }
      }
      var cc = $("#cut-cur");
      if (cc) cc.textContent = String(state.listMode ? state.listIdx + 1 : state.cutIndex + 1);
      var ct2 = $("#cut-total");
      if (ct2) ct2.textContent = String(state.listMode ? state.listTasks.length : (cuts.length || 3));
      var cu1 = $("#cut-unit");
      if (cu1) cu1.textContent = cu1.getAttribute(state.listMode ? "data-item" : "data-cut") || "";
      var cu2 = $("#cut-unit-total");
      if (cu2) cu2.textContent = cu2.getAttribute(state.listMode ? "data-item" : "data-cut") || "";
      setRing(elapsed());
      var st = $("#subtitle");
      if (st) st.textContent = subText;
      var rs = $("#renew-slot");
      if (rs) {
        if (clock && clock.renewals >= 4 && !opt.m1) {
          rs.textContent = rs.getAttribute("data-renew-done") || "";
        } else if (clock && clock.dueFired) {
          rs.innerHTML = '<button class="dashed" data-action="renew">' +
            (rs.getAttribute("data-renew-text") || "") + "</button>";
        } else {
          rs.textContent = "";
        }
      }
      var pp = $("#overdue-popup");
      if (pp) {
        pp.classList.toggle("hidden", !popupOpen);
        if (popupOpen) {
          var pl = $("#popup-line");
          if (pl) pl.textContent = popupLine;
          var pr = $("#popup-renew");
          if (pr) pr.classList.toggle("hidden", clock ? (clock.renewals >= 4 && !opt.m1) : true);
          var pe = $("#popup-extra");
          if (pe) {
            pe.classList.toggle("hidden", !opt.m6);
            if (opt.m6) pe.textContent = opt.m6;
          }
        }
      }
      var sl = $("#sleep-line");
      if (sl) {
        sl.classList.toggle("hidden", !inSleepWindow());
        if (inSleepWindow()) {
          var nowD = new Date();
          var s1 = $("#sleep-1");
          if (s1) s1.textContent = (sl.getAttribute("data-t1") || "")
            .replace("{h}", pad2(nowD.getHours())).replace("{m}", pad2(nowD.getMinutes()));
          var s2 = $("#sleep-2");
          if (s2) {
            if (state.sleepLevel >= 1) {
              var r2 = sleepRemain(0);
              s2.textContent = (sl.getAttribute("data-t2") || "")
                .replace("{h}", String(r2.h)).replace("{m}", String(r2.m));
              s2.classList.remove("hidden");
            } else {
              s2.classList.add("hidden");
            }
          }
          var s3 = $("#sleep-3");
          if (s3) {
            var r3 = sleepRemain(3600);
            if (state.sleepLevel >= 2 && r3.h * 60 + r3.m > 0) {
              s3.textContent = (sl.getAttribute("data-t3") || "")
                .replace("{h}", String(r3.h)).replace("{m}", String(r3.m));
              s3.classList.remove("hidden");
            } else {
              s3.classList.add("hidden");
            }
          }
        }
      }
    }

    if (state.screen === "done") {
      var dl = $("#done-line");
      var da = $("#done-actions");
      var sb = $("#summary-block");
      var nb = $("#btn-next");
      if (state.finished) {
        if (da) da.classList.add("hidden");
        if (sb) sb.classList.remove("hidden");
        if (dl) {
          dl.classList.remove("hidden");
          dl.textContent = summaryLine(finalStats());
        }
        var dc = $("#done-cuts");
        if (dc) dc.textContent = String(state.doneCuts);
        var bl = $("#badge-line");
        if (bl) {
          bl.classList.toggle("hidden", !state.lastBadge);
          if (state.lastBadge) {
            bl.textContent = (bl.getAttribute("data-tpl") || "").replace("{b}", state.lastBadge);
          }
        }
        var rp = $("#report-block");
        if (rp) {
          var hasCuts = stats.cut.length > 0;
          rp.classList.toggle("hidden", !hasCuts);
          if (hasCuts) {
            var fst = finalStats();
            state.lastGrade = fst.grade;
            var C3 = window.COACH || {};
            var adv = (C3.report && C3.report[fst.grade]) || { grade: "-", advice: "" };
            var gl2 = $("#grade-line");
            if (gl2) gl2.textContent = adv.grade || "-";
            var rb = $("#radar-block");
            var rs = $("#radar-svg");
            if (rb) rb.classList.remove("hidden");
            if (rb && rs) rs.innerHTML = radarHtml(radarScores());
            var hb = $("#history-block");
            if (hb) {
              var hh2 = readHistory();
              var arr4 = (hh2.tasks[histKey()]) || [];
              if (arr4.length >= 2 && !DEMO) {
                hb.classList.remove("hidden");
                var hg = $("#history-grades");
                if (hg) {
                  var gs = [];
                  var nShow = Math.min(3, arr4.length);
                  for (var gi = arr4.length - nShow; gi < arr4.length; gi++) {
                    gs.push(String(arr4[gi].g).toUpperCase());
                  }
                  hg.textContent = (hg.getAttribute("data-tpl") || "")
                    .replace("{n}", String(nShow))
                    .replace("{g}", gs.join(" "));
                }
                var hs = $("#history-svg");
                if (hs) hs.innerHTML = historySvg(arr4);
              } else {
                hb.classList.add("hidden");
              }
            }
            var rr2 = $("#report-rate");
            if (rr2) rr2.textContent = (rr2.getAttribute("data-tpl") || "").replace("{rate}", String(fst.rate));
            var ro2 = $("#report-over");
            if (ro2) ro2.textContent = (ro2.getAttribute("data-tpl") || "").replace("{min}", String(fst.diffMin));
            var ra2 = $("#report-advice");
            if (ra2) ra2.textContent = adv.advice || "";
            var tm = $("#tomorrow-line");
            if (tm) {
              if (adv.tomorrow) {
                tm.textContent = (tm.getAttribute("data-tpl") || "").replace("{t}", adv.tomorrow);
                tm.classList.remove("hidden");
              } else {
                tm.classList.add("hidden");
              }
            }
            var rbt = $("#report-actions");
            if (rbt) rbt.classList.toggle("hidden", DEMO > 0 || state.perfSet);
          }
        }
      } else {
        var total = cutsFor().length || 3;
        var moreN = state.listMode ?
          (state.listIdx + 1 < state.listTasks.length) :
          (state.cutIndex + 1 < total);
        if (nb) {
          nb.classList.toggle("hidden", !moreN);
          if (moreN) {
            nb.textContent = nb.getAttribute(state.listMode ? "data-label-list" : "data-label-cut") || "";
          }
        }
        if (sb) sb.classList.add("hidden");
        if (da) da.classList.remove("hidden");
        var ah = $("#auto-hint");
        if (ah) {
          ah.classList.toggle("hidden", !(opt.m5 && moreN));
        }
        if (dl) {
          dl.classList.remove("hidden");
          var last = stats.cut.length ? stats.cut[stats.cut.length - 1] : null;
          var aMin = last ? Math.max(1, Math.ceil(last.actual / 60)) : 1;
          dl.textContent = line("done", { stepIndex: state.cutIndex + 1, actualMin: aMin });
        }
      }
    }

    var opp = $("#opt-panel");
    if (opp) {
      opp.classList.toggle("hidden", !optPanel);
      var toggles = opp.querySelectorAll("[data-optkey]");
      for (var ti = 0; ti < toggles.length; ti++) {
        var t = toggles[ti];
        var key = t.getAttribute("data-optkey");
        var on = !!opt[key];
        t.classList.toggle("on", on);
        var st = t.querySelector(".opt-state");
        if (st) {
          st.textContent = on ? (st.getAttribute("data-on") || "") : (st.getAttribute("data-off") || "");
        }
      }
      var pi = $("#opt-penalty");
      if (pi && document.activeElement !== pi) pi.value = opt.m6 || "";
      var tabs = opp.querySelectorAll("[data-action='opt-tab']");
      for (var tbi = 0; tbi < tabs.length; tbi++) {
        tabs[tbi].classList.toggle("on", tabs[tbi].getAttribute("data-tab") === state.optTab);
      }
      var groups = opp.querySelectorAll(".opt-group");
      for (var gi = 0; gi < groups.length; gi++) {
        groups[gi].classList.toggle("hidden", groups[gi].getAttribute("data-group") !== state.optTab);
      }
    }

    var cp = $("#card-panel");
    if (cp) cp.classList.toggle("hidden", !cardPanel);

    var ip = $("#info-panel");
    if (ip) {
      ip.classList.toggle("hidden", !state.infoPanel);
      if (state.infoPanel) {
        var it = $("#info-title");
        if (it) it.textContent = it.getAttribute("data-" + state.infoPanel) || "";
        var ib = $("#info-body");
        if (ib) fillInfoBody(ib, state.infoPanel);
      }
    }

    var eg = $("#exit-guard");
    if (eg) {
      eg.classList.toggle("hidden", exitGuardAt <= 0);
      if (exitGuardAt > 0) {
        var remain = Math.max(0, Math.ceil((60000 - (Date.now() - exitGuardAt)) / 1000));
        var gl = $("#guard-line");
        if (gl) {
          var C = window.COACH || {};
          var base = (C.exit && C.exit[state.persona]) || "";
          gl.textContent = String(base).split("{sec}").join(String(remain)).split("{task}").join(state.task);
        }
      }
    }

    var rp2 = $("#rest-popup");
    if (rp2) {
      rp2.classList.toggle("hidden", !restOpen);
      if (restOpen) {
        var rl3 = $("#rest-line");
        if (rl3) {
          var tplKey = restNToday() >= 1 ? "data-tpl2" : "data-tpl";
          rl3.textContent = (rl3.getAttribute(tplKey) || "")
            .replace("{min}", String(Math.floor(focusMark() / 60)));
        }
        var rc2 = $("#rest-count");
        if (rc2) {
          var waitSec = restNToday() >= 1 ? 600 : 300;
          rc2.textContent = mmss(Math.max(0, waitSec - Math.round((Date.now() - restOpenStart) / 1000)));
        }
      }
    }
  }

  function afterPick() {
    if (state.listMode) {
      state.screen = "mission";
      enterMission();
    } else if (!DEMO && examHit(state.task)) {
      state.examName = examHit(state.task);
      var guess = examGuessFor(state.task);
      state.examDate = state.examDate || fmtDate(guess || new Date());
      state.examStage = "";
      state.screen = "exam";
      render();
    } else {
      state.screen = "q1";
      render();
    }
  }

  function startFlow() {
    var input = $("#task-input");
    var v = input ? String(input.value || "").trim() : "";
    if (!v) {
      state.task = "";
      state.typedText = "";
      state.shakeN += 1;
      render();
      return;
    }
    state.task = v;
    state.typedText = v;
    state.repeatN = 0;
    state.listMode = false;
    state.listTasks = [];
    state.listIdx = 0;
    state.examName = "";
    state.examDate = "";
    state.examStage = "";
    state.examCuts = null;
    if (!DEMO && !examHit(v)) {
      var parts = splitTaskList(v);
      if (parts.length >= 2) {
        state.listMode = true;
        state.listTasks = parts;
        state.listIdx = 0;
      }
    }
    if (!DEMO) recordSeen(v);
    state.shakeN = 0;
    requestNotify();
    if (!DEMO && !profile) {
      quizStep = 0;
      quizScores = null;
      quizWatch = [];
      quizDepth = "std";
      quizType = [];
      state.typeCode = "";
      state.screen = "quiz";
    } else {
      state.screen = "persona";
    }
    render();
  }

  document.addEventListener("click", function (e) {
    if (autoNextTimer !== null) {
      clearTimeout(autoNextTimer);
      autoNextTimer = null;
    }
    var el = e.target && e.target.closest ? e.target.closest("[data-action]") : null;
    if (!el) return;
    var action = el.getAttribute("data-action") || "";
    switch (action) {
      case "start":
        startFlow();
        break;
      case "pick":
        state.persona = el.getAttribute("data-persona") || state.persona;
        state.expertName = "";
        state.customIdx = -1;
        afterPick();
        break;
      case "pick-expert": {
        var cls = taskClass(state.task);
        var expert = (cls && cls.expert) || (window.COACH && window.COACH.expertFallback) || {};
        state.persona = expert.tone || "rage";
        state.expertName = expert.name || "";
        state.customIdx = -1;
        afterPick();
        break;
      }
      case "pick-custom": {
        var idx = Number(el.getAttribute("data-idx") || 0);
        var customs = readCustom();
        var c = customs[idx] || {};
        state.persona = c.tone || "rage";
        state.expertName = c.name || "";
        state.customIdx = idx;
        afterPick();
        break;
      }
      case "retest":
        quizStep = 0;
        quizScores = null;
        quizWatch = [];
        quizDepth = "std";
        quizType = [];
        state.typeCode = "";
        state.screen = "quiz";
        render();
        break;
      case "quiz-pick":
        quizPick(Number(el.getAttribute("data-idx") || 0));
        break;
      case "type-go":
        state.screen = "persona";
        render();
        break;
      case "skip-quiz": {
        var C2 = window.COACH || {};
        var d2 = C2.defaults || {};
        var w2 = [];
        for (var k2 in d2) {
          if (d2[k2] === true) w2.push(k2);
        }
        profile = { tone: "rage", watch: w2, depth: "std" };
        writeProfile(profile);
        opt = {};
        for (var k3 in d2) opt[k3] = d2[k3];
        writeOpt(opt);
        state.persona = "rage";
        state.customIdx = -1;
        state.typeCode = "";
        quizType = [];
        state.screen = "persona";
        render();
        break;
      }
      case "route-pick":
        state.routeIdx = Number(el.getAttribute("data-idx") || 0);
        state.missionSeq = null;
        state.screen = "mission";
        enterMission();
        break;
      case "exam-go": {
        var de = $("#exam-date");
        var dv = de ? String(de.value || "") : "";
        if (dv) state.examDate = dv;
        var C5 = window.COACH || {};
        var days2 = daysToExam(state.examDate);
        var st2 = examStageByDays(days2);
        var cuts2 = ((C5.exam && C5.exam.cuts) || {})[st2 ? st2.id : "base"] || [];
        state.examCuts = fillTask(cuts2, state.examName);
        state.examStage = st2 ? st2.id : "base";
        state.answer = "vague";
        state.layer = 0;
        state.cutIndex = 0;
        state.routeIdx = 0;
        state.missionSeq = null;
        state.quickCut = 0;
        state.planSeq = null;
        state.screen = "mission";
        enterMission();
        break;
      }
      case "exam-cancel":
        state.examCuts = null;
        state.examName = "";
        state.examDate = "";
        state.examStage = "";
        state.screen = "q1";
        render();
        break;
      case "answer":
        state.answer = el.getAttribute("data-layer") || "vague";
        state.layer = 0;
        state.cutIndex = 0;
        state.routeIdx = 0;
        state.missionSeq = null;
        state.quickCut = 0;
        if (isQuickTask()) {
          state.quickCut = 1;
          state.screen = "mission";
          enterMission();
        } else if (!DEMO && !(window.BACKUP || {})[state.task] && !(taskClass(state.task) && taskClass(state.task).routes && taskClass(state.task).routes.length)) {
          state.planStep = 0;
          state.planOut = "";
          state.planHate = 0;
          state.planSeq = null;
          state.planDiff = 0;
          state.screen = "plan";
          render();
        } else if (!DEMO && taskClass(state.task) && taskClass(state.task).routes && taskClass(state.task).routes.length > 1) {
          state.screen = "route";
          render();
        } else {
          state.screen = "mission";
          enterMission();
        }
        break;
      case "skip-q":
        state.answer = "vague";
        state.layer = 0;
        state.cutIndex = 0;
        state.routeIdx = 0;
        state.missionSeq = null;
        state.quickCut = 0;
        if (isQuickTask()) {
          state.quickCut = 1;
          state.screen = "mission";
          enterMission();
        } else if (!DEMO && !(window.BACKUP || {})[state.task] && !(taskClass(state.task) && taskClass(state.task).routes && taskClass(state.task).routes.length)) {
          state.planStep = 0;
          state.planOut = "";
          state.planHate = 0;
          state.planSeq = null;
          state.planDiff = 0;
          state.screen = "plan";
          render();
        } else if (!DEMO && taskClass(state.task) && taskClass(state.task).routes && taskClass(state.task).routes.length > 1) {
          state.screen = "route";
          render();
        } else {
          state.screen = "mission";
          enterMission();
        }
        break;
      case "plan-pick": {
        var C6 = window.COACH || {};
        var qs = (C6.plan && C6.plan.qs) || [];
        var q = qs[state.planStep] || null;
        if (!q) break;
        var pidx = Number(el.getAttribute("data-idx") || 0);
        var o2 = q.options[pidx];
        if (!o2) break;
        if (q.key === "out") state.planOut = o2.id || "";
        if (q.key === "lag") state.planDiff = Number(o2.diff) || 0;
        if (q.key === "hate") state.planHate = Number(o2.seg) || 0;
        if (state.planStep + 1 < qs.length) {
          state.planStep += 1;
          render();
        } else {
          state.planStep = 0;
          state.planSeq = buildPlanSeq();
          state.screen = "mission";
          enterMission();
        }
        break;
      }
      case "skip-plan":
        state.planStep = 0;
        state.planOut = "";
        state.planHate = 0;
        state.planSeq = null;
        state.planDiff = 0;
        state.screen = "mission";
        enterMission();
        break;
      case "done":
        doCut(el);
        break;
      case "mute":
        fxMuted = !fxMuted;
        writeMute(fxMuted);
        if (window.FX) window.FX.muted = fxMuted;
        render();
        break;
      case "unlock-sound":
        if (window.FX && typeof window.FX.unlock === "function") window.FX.unlock();
        soundUnlocked = true;
        render();
        break;
      case "open-opt":
        optPanel = true;
        state.optTab = "nag";
        render();
        break;
      case "opt-tab":
        state.optTab = el.getAttribute("data-tab") || "nag";
        render();
        break;
      case "open-type":
        state.infoPanel = "type";
        render();
        break;
      case "open-history":
        state.infoPanel = "history";
        render();
        break;
      case "open-badges":
        state.infoPanel = "badges";
        render();
        break;
      case "close-info":
        state.infoPanel = "";
        render();
        break;
      case "close-opt":
        optPanel = false;
        render();
        break;
      case "opt-toggle": {
        var okey = el.getAttribute("data-optkey") || "";
        if (okey) {
          opt[okey] = !opt[okey];
          writeOpt(opt);
        }
        render();
        break;
      }
      case "opt-reset": {
        if (profile) {
          applyWatch();
        } else {
          var C0 = window.COACH || {};
          var d0 = C0.defaults || {};
          opt = {};
          for (var ok in d0) opt[ok] = d0[ok];
          writeOpt(opt);
        }
        render();
        break;
      }
      case "new-card":
        cardPanel = true;
        render();
        break;
      case "cancel-card":
        cardPanel = false;
        render();
        break;
      case "card-tone": {
        lastCardTone = el.getAttribute("data-tone") || "rage";
        var toneBtns = document.querySelectorAll('#card-panel [data-action="card-tone"]');
        for (var tb = 0; tb < toneBtns.length; tb++) {
          toneBtns[tb].classList.toggle("on", toneBtns[tb].getAttribute("data-tone") === lastCardTone);
        }
        break;
      }
      case "save-card": {
        var nm = $("#card-name");
        var tg = $("#card-tag");
        var ld = $("#card-line-due");
        var ls = $("#card-line-started");
        var lo = $("#card-line-overdue");
        var name = nm ? String(nm.value || "").trim() : "";
        if (!name) break;
        var card = {
          name: name,
          tag: tg ? String(tg.value || "").trim() : "",
          tone: lastCardTone,
          lines: {
            due: ld ? String(ld.value || "").trim() : "",
            started: ls ? String(ls.value || "").trim() : "",
            overdue: lo ? String(lo.value || "").trim() : ""
          }
        };
        var list = readCustom();
        list.push(card);
        writeCustom(list);
        cardPanel = false;
        if (nm) nm.value = "";
        if (tg) tg.value = "";
        if (ld) ld.value = "";
        if (ls) ls.value = "";
        if (lo) lo.value = "";
        render();
        break;
      }
      case "sleep":
        if (state.sleepLevel < 2) state.sleepLevel += 1;
        render();
        break;
      case "clear-seen":
        try {
          window.localStorage.removeItem("zdl.seen");
        } catch (err) {
          // ignore
        }
        state.repeatN = 0;
        render();
        break;
      case "split": {
        stats.usedSplit = true;
        var cuts = cutsFor();
        var cut = cuts[state.cutIndex] || cuts[0] || null;
        var subs = (cut && cut.sub) || [];
        if (state.layer === 0 && subs.length) {
          state.layer = 1;
        } else if (swapAuxCut(cuts)) {
          state.layer = 0;
        } else {
          var subEl = $("#subtitle");
          saySubtitle(subEl ? (subEl.getAttribute("data-msg-too-small") || "") : "");
        }
        render();
        break;
      }
      case "next":
        if (state.listMode) {
          if (state.listIdx + 1 < state.listTasks.length) {
            state.listIdx += 1;
            state.layer = 0;
            state.finished = false;
            clearClock();
            state.screen = "mission";
            enterMission();
          } else {
            finishFlow();
          }
          break;
        }
        var total = cutsFor().length || 3;
        if (state.cutIndex + 1 < total) {
          state.cutIndex += 1;
          state.layer = 0;
          state.finished = false;
          clearClock();
          state.screen = "mission";
          enterMission();
        } else {
          finishFlow();
        }
        break;
      case "finish": {
        var fromPopup = popupOpen;
        closePopup();
        if (opt.m8 && fromPopup && Date.now() - holdAt < 2000) {
          saySubtitle(el.getAttribute("data-msg-hold") || "");
          el.classList.remove("shake");
          void el.offsetWidth;
          el.classList.add("shake");
          render();
          break;
        }
        if (opt.m4 && fromPopup && state.screen === "mission" && !exitGuardAt) {
          exitGuardAt = Date.now();
          render();
          break;
        }
        finishFlow();
        break;
      }
      case "exit-now":
        exitGuardAt = 0;
        finishFlow();
        break;
      case "exit-minute":
        exitGuardAt = 0;
        renew();
        break;
      case "rest-break":
        closeRest();
        restPause = true;
        restPauseStart = Date.now();
        restUntil = Date.now() + (restNToday() >= 1 ? 600000 : 300000);
        writeFocus(focusToday(), focusMark(), restNToday() + 1);
        render();
        break;
      case "rest-skip":
        closeRest();
        render();
        break;
      case "rest-off":
        opt.m9 = false;
        writeOpt(opt);
        closeRest();
        render();
        break;
      case "report-adopt": {
        var g2 = state.lastGrade;
        if (!DEMO && g2) {
          writeJSON("zdl.perf", { mode: (g2 === "s" || g2 === "a") ? "grow" : "shrink", recent: [] });
          state.perfSet = true;
          render();
        }
        break;
      }
      case "report-skip":
        if (!DEMO) {
          writeJSON("zdl.perf", { mode: "", recent: [] });
          state.perfSet = true;
          render();
        }
        break;
      case "renew":
        closePopup();
        renew();
        break;
      case "skip-cut":
        closePopup();
        skipCut();
        break;
      case "restart":
        clearClock();
        if (repeatTimer !== null) {
          clearTimeout(repeatTimer);
          repeatTimer = null;
        }
        if (autoNextTimer !== null) {
          clearTimeout(autoNextTimer);
          autoNextTimer = null;
        }
        state = {
          screen: "input",
          task: "",
          persona: "rage",
          answer: "",
          layer: 0,
          cutIndex: 0,
          finished: false,
          shakeN: 0,
          doneCuts: 0,
          typedText: "",
          repeatN: 0,
          sleepLevel: 0,
          routeIdx: 0,
          expertName: "",
          customIdx: -1,
          missionSeq: null,
          lastGrade: "",
          perfSet: false,
          lastStreak: 0,
          lastTotal: 0,
          lastBadge: "",
          planStep: 0,
          planOut: "",
          planHate: 0,
          planSeq: null,
          planDiff: 0,
          quickCut: 0,
          typeCode: "",
          examName: "",
          examDate: "",
          examStage: "",
          examCuts: null,
          listMode: false,
          listTasks: [],
          listIdx: 0,
          infoPanel: "",
          optTab: "nag"
        };
        stats = { cut: [], usedSplit: false, usedRenew: false };
        subText = "";
        subShownAt = 0;
        subQueue = "";
        popupOpen = false;
        popupLine = "";
        exitGuardAt = 0;
        holdAt = 0;
        optPanel = false;
        cardPanel = false;
        restOpen = false;
        restOpenStart = 0;
        restPause = false;
        restPauseStart = 0;
        restUntil = 0;
        render();
        break;
      default:
        break;
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (!clock) return;
    if (document.hidden) {
      pausedStart = Date.now();
    } else if (pausedStart) {
      clock.paused += Date.now() - pausedStart;
      pausedStart = 0;
    }
  });

  window.__seek = function (n) {
    if (!clock) return;
    clock.t0 -= (Number(n) || 0) * 1000;
    tick();
  };
  window.__clock = function () {
    console.log(JSON.parse(JSON.stringify(clock)));
  };
  window.__stats = function () {
    console.log(JSON.parse(JSON.stringify(stats)));
  };

  document.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "task-input") return;
    state.typedText = String(e.target.value || "");
    state.shakeN = 0;
    scheduleRepeatCheck();
  });

  document.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "opt-penalty") return;
    opt.m6 = String(e.target.value || "");
    writeOpt(opt);
  });

  document.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "exam-date") return;
    state.examDate = String(e.target.value || "");
    render();
  });

  function holdStart(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-action="finish"]') : null;
    if (!el || !opt.m8) return;
    holdAt = Date.now();
  }

  document.addEventListener("pointerdown", holdStart);
  document.addEventListener("touchstart", holdStart);

  function isEnterKey(e) {
    return e.key === "Enter" || e.keyCode === 13;
  }

  var enterFired = false;

  document.addEventListener("keydown", function (e) {
    if (isEnterKey(e) && e.target && e.target.id === "task-input") {
      enterFired = true;
      startFlow();
    }
  });

  document.addEventListener("keyup", function (e) {
    if (isEnterKey(e) && e.target && e.target.id === "task-input" && !enterFired) {
      startFlow();
    }
    enterFired = false;
  });

  if (DEMO === 1) {
    state.typedText = firstTask();
    state.answer = "vague";
  }
  if (DEMO === 2) {
    state.task = firstTask();
    state.persona = "rage";
    state.answer = "vague";
    state.layer = 0;
    state.cutIndex = 0;
    state.finished = false;
    state.screen = "mission";
    enterMission();
  }

  render();
})();
