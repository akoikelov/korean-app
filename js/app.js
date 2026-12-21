/* Главная логика приложения «K-Звезда» */
(function () {
  'use strict';
  const { CHARACTERS, DECKS, SENTENCES, LESSONS, CHAPTERS, ACHIEVEMENTS, RANKS, SHOP, CARDS } = GameData;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const app = $('#app');
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DAY = 864e5;

  /* ==================== Сохранение ==================== */
  const KEY = 'kstar-korean-v1';
  const defaults = () => ({
    name: '', xp: 0, coins: 0, nodes: {}, learned: {}, srs: {}, miss: {}, seenIntro: {}, achievements: {},
    stats: { answers: 0, correct: 0, combo: 0, bestCombo: 0, rainBest: 0, quizzes: 0, built: 0, spoken: 0 },
    days: {}, streak: { last: '', n: 0, best: 0 }, daily: { date: '', done: {} },
    equip: { theme: 'night', stick: 'pink', effect: 'hearts' }, owned: { night: 1, pink: 1, hearts: 1 }, cards: {},
    pet: null,
    settings: { sound: true, music: false, translit: true, rate: 0.8, rest: 25 }
  });
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { S = {}; }
  S = Object.assign(defaults(), S);
  ['stats', 'settings', 'equip', 'owned', 'streak', 'daily'].forEach(k => { S[k] = Object.assign(defaults()[k], S[k]); });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* приватный режим */ } };

  const levelOf = xp => 1 + Math.floor(Math.sqrt(xp / 40));
  const xpFor = lvl => 40 * (lvl - 1) * (lvl - 1);
  const rankOf = lvl => RANKS[Math.min(lvl - 1, RANKS.length - 1)];
  const dateKey = (off) => { const d = new Date(Date.now() - (off || 0) * DAY); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const today = () => dateKey(0);
  const dayLog = () => (S.days[today()] = S.days[today()] || { sec: 0, ans: 0, ok: 0, xp: 0, words: 0 });

  /* ==================== Все карточки ==================== */
  const ITEMS = {}; // ko -> { ...item, deck }
  for (const id in DECKS) DECKS[id].items.forEach(it => { if (!ITEMS[it.k]) ITEMS[it.k] = Object.assign({ deck: id, letter: !!DECKS[id].letter }, it); });
  const deckItems = d => (Array.isArray(d) ? d : [d]).flatMap(id => DECKS[id].items.map(it => ITEMS[it.k]));
  const LETTER_DECKS = ['vowels1', 'vowels2', 'cons1', 'cons2', 'cons3', 'cons4'];
  const learnedWords = () => Object.keys(S.learned).filter(k => ITEMS[k] && !ITEMS[k].letter);
  const learnedLetters = () => Object.keys(S.learned).filter(k => ITEMS[k] && ITEMS[k].letter);

  /* ==================== Награды ==================== */
  function addCoins(n) { S.coins = (S.coins || 0) + n; save(); updateHeader(); }
  function addXP(n, why) {
    if (!n) return;
    S.coins += Math.ceil(n / 3);
    const before = levelOf(S.xp);
    S.xp += n; dayLog().xp += n;
    save();
    toast(`+${n} XP · +${Math.ceil(n / 3)} 🪙${why ? ' · ' + why : ''}`, 'xp');
    const after = levelOf(S.xp);
    if (after > before) setTimeout(() => { sound('level'); confetti(); levelUpSplash(after); if (after >= 5) unlock('level5'); }, 600);
    updateHeader();
  }
  function unlock(id) {
    if (S.achievements[id]) return;
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return;
    S.achievements[id] = Date.now(); save();
    setTimeout(() => { sound('ach'); toast(`${a.icon} Достижение: «${a.title}»`, 'ach'); }, 900);
  }
  function checkAch() {
    const L = Object.keys(S.learned);
    if (deckItems(['vowels1', 'vowels2']).every(it => S.learned[it.k])) unlock('vowels');
    if (deckItems(LETTER_DECKS).every(it => S.learned[it.k])) unlock('hangul');
    const w = learnedWords().length;
    if (w >= 25) unlock('words25');
    if (w >= 75) unlock('words75');
    if (Object.keys(S.cards).length >= 6) unlock('cards6');
    if (L.length) unlock('first');
  }
  // серия дней: засчитывается любое занятие
  function markActiveDay() {
    const t = today();
    if (S.streak.last === t) return;
    S.streak.n = S.streak.last === dateKey(1) ? S.streak.n + 1 : 1;
    S.streak.last = t; S.streak.best = Math.max(S.streak.best, S.streak.n);
    save();
    if (S.streak.n >= 3) unlock('streak3');
    if (S.streak.n >= 7) unlock('streak7');
    if (S.streak.n > 1) toast(`🔥 Серия: ${S.streak.n} дн. подряд!`, 'level');
  }
  function dailyDone(kind) {
    if (S.daily.date !== today()) S.daily = { date: today(), done: {} };
    if (S.daily.done[kind]) return;
    S.daily.done[kind] = 1; save();
    if (['story', 'review', 'game'].every(k => S.daily.done[k])) {
      setTimeout(() => { addCoins(30); toast('🎁 Задания дня выполнены! +30 🪙', 'level'); confetti(); feedPet(3); }, 1200);
    }
  }

  /* ==================== Звук ==================== */
  let actx = null;
  function sound(kind) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = {
        tap: [[660, 0.04]], good: [[784, 0.07], [988, 0.07], [1319, 0.14]], bad: [[220, 0.15], [180, 0.2]],
        level: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]], ach: [[988, 0.08], [1319, 0.2]],
        flip: [[900, 0.04]], win: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]], lose: [[392, 0.2], [330, 0.2], [262, 0.35]],
        hit: [[300, 0.05], [600, 0.08]], coin: [[1319, 0.05], [1760, 0.12]]
      }[kind] || [[440, 0.05]];
      let t = actx.currentTime;
      for (const [f, d] of seq) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = kind === 'bad' || kind === 'lose' ? 'triangle' : 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(actx.destination);
        o.start(t); o.stop(t + d + 0.02);
        t += d * 0.9;
      }
    } catch (e) { /* без звука */ }
  }
  // «пиканье» при печати реплик, у каждого персонажа своя высота
  const BLIP = { mina: 880, jun: 520, yuna: 700, sun: 460, hara: 960, tishina: 200, narrator: 600 };
  function blip(who) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
      o.type = who === 'tishina' ? 'sawtooth' : 'square';
      o.frequency.value = (BLIP[who] || 600) * (0.95 + Math.random() * 0.1);
      g.gain.setValueAtTime(0.03, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.06);
    } catch (e) { }
  }

  /* ==================== Корейский голос ==================== */
  let koVoice = null, voiceChecked = false, warnedVoice = false;
  function loadVoices() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices();
    if (vs.length) voiceChecked = true;
    const ko = vs.filter(v => /^ko/i.test(v.lang));
    koVoice = ko.find(v => /yuna|google|natural|premium|enhanced/i.test(v.name)) || ko[0] || null;
  }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  // запасной вариант: онлайн-голос (если в системе нет корейского голоса или он не сработал)
  let audioEl = null, curUtt = null;
  function onlineSay(text, rate) {
    if (navigator.onLine === false) return false;
    try {
      audioEl = audioEl || new Audio();
      audioEl.pause();
      audioEl.src = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ko&ttsspeed=' + ((rate || S.settings.rate) < 0.8 ? 0.3 : 1) + '&q=' + encodeURIComponent(text);
      const pr = audioEl.play(); if (pr && pr.catch) pr.catch(() => noVoice());
      return true;
    } catch (e) { return false; }
  }
  const hasVoice = () => !!(window.KO_AUDIO && !localBroken) || !!koVoice || !!(window.speechSynthesis && !voiceChecked) || navigator.onLine !== false;
  // 1) готовые записи из папки audio (работают везде, даже без интернета)
  const koKey = t => t.replace(/[?!.…]/g, '').trim();
  const koFragments = text => (String(text).match(/[가-힣][가-힣 ,!?.…]*/g) || []).flatMap(f => f.split(/[,!?.…]+/)).map(x => x.trim()).filter(x => /[가-힣]/.test(x));
  let localBroken = false;
  function playLocal(list, rate, onFail) {
    const KA = window.KO_AUDIO || {};
    if (localBroken) return false;
    // целая фраза, а если её нет — по слогам (так звучат имена и новые слова)
    const files = [];
    for (const t of list) {
      const key = koKey(t);
      if (KA[key]) { files.push([KA[key], 250]); continue; }
      const syl = key.replace(/[^가-힣]/g, '').split('');
      if (!syl.length || !syl.every(c => KA[c])) return false;
      syl.forEach((c, k) => files.push([KA[c], k === syl.length - 1 ? 250 : 0]));
    }
    audioEl = audioEl || new Audio();
    let i = 0, failed = false, gap = 250;
    const fail = () => { if (failed) return; failed = true; audioEl.onended = audioEl.onerror = null; if (i <= 1) localBroken = true; onFail(); };
    const next = () => {
      if (i >= files.length) return;
      const [f, g] = files[i++]; gap = g;
      audioEl.src = 'audio/' + f + '.m4a';
      audioEl.playbackRate = (rate || S.settings.rate) / 0.8;
      audioEl.preservesPitch = true;
      const pr = audioEl.play(); if (pr && pr.catch) pr.catch(e => { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') fail(); });
    };
    audioEl.onended = () => setTimeout(next, gap);
    audioEl.onerror = fail;
    next();
    return true;
  }
  function say(text, rate) {
    const list = koFragments(text);
    if (!list.length) return;
    if (audioEl) { audioEl.onended = audioEl.onerror = null; audioEl.pause(); }
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (playLocal(list, rate, () => synthSay(list.join(', '), rate))) return;
    synthSay(list.join(', '), rate);
  }
  // 2) голос браузера, 3) онлайн-голос
  function synthSay(text, rate) {
    loadVoices();
    if (!window.speechSynthesis || (!koVoice && voiceChecked)) { if (!onlineSay(text, rate)) noVoice(); return; }
    const synth = speechSynthesis;
    const go = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR'; if (koVoice) u.voice = koVoice;
      u.rate = rate || S.settings.rate; u.pitch = 1.1;
      let started = false;
      u.onstart = () => { started = true; };
      u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled' && curUtt === u) { curUtt = null; if (!onlineSay(text, rate)) noVoice(); } };
      curUtt = u; // держим ссылку, иначе Chrome может «потерять» фразу
      try { synth.resume(); synth.speak(u); } catch (e) { if (!onlineSay(text, rate)) noVoice(); return; }
      setTimeout(() => { if (!started && curUtt === u && !synth.speaking) { synth.cancel(); curUtt = null; if (!onlineSay(text, rate)) noVoice(); } }, 1500);
    };
    // в Chrome cancel() сразу перед speak() иногда глушит новую фразу — даём паузу
    if (synth.speaking || synth.pending) { synth.cancel(); setTimeout(go, 80); } else go();
  }
  function noVoice() {
    if (warnedVoice) return; warnedVoice = true;
    toast('🔇 Не получилось включить корейский голос. Подсказка — в профиле.');
  }
  const sayItem = it => say(it.s || it.k);
  const hush = () => { curUtt = null; if (window.speechSynthesis) speechSynthesis.cancel(); if (audioEl) { audioEl.onended = audioEl.onerror = null; audioEl.pause(); } };

  /* ==================== Эффекты ==================== */
  function toast(text, kind) {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = text;
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3200);
  }
  function confetti() {
    const cols = ['#ff7eb6', '#ffd166', '#5ee7ff', '#a78bfa', '#5fe0b0'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('div'); c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = rnd(cols);
      c.style.animationDuration = 1.6 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * .4 + 's';
      document.body.appendChild(c); setTimeout(() => c.remove(), 4200);
    }
  }
  function burstAt(el, chars) {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const ch = chars || (SHOP.effects.find(e => e.id === S.equip.effect) || SHOP.effects[0]).chars;
    for (let i = 0; i < 12; i++) {
      const p = document.createElement('div'); p.className = 'emo-fly'; p.textContent = rnd(ch);
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 90;
      p.style.left = cx + 'px'; p.style.top = cy + 'px';
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d - 40 + 'px');
      document.body.appendChild(p); setTimeout(() => p.remove(), 1000);
    }
  }
  function shake(el) { el.classList.remove('shake2'); void el.offsetWidth; el.classList.add('shake2'); }
  function comboSplash(n) {
    const d = document.createElement('div'); d.className = 'combo';
    d.innerHTML = `<b>КОМБО!</b><span>×${n}</span>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 1400);
  }
  function bigSplash(text) {
    const d = document.createElement('div'); d.className = 'splash';
    d.innerHTML = `<div class="speed"></div><div class="splash-text">${text}</div>`;
    document.body.appendChild(d); setTimeout(() => d.remove(), 1500);
  }
  function levelUpSplash(lvl) {
    const d = document.createElement('div'); d.className = 'levelup';
    d.innerHTML = `<div class="rays"></div><div class="lu-card"><small>НОВЫЙ УРОВЕНЬ</small><b>${lvl}</b><span>${rankOf(lvl)}</span></div>`;
    d.onclick = () => d.remove();
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  }
  function petals() {
    const box = $('#petals'); if (!box) return;
    box.innerHTML = '';
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('div'); p.className = 'petal';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.setProperty('--s', (0.6 + Math.random() * 0.8).toFixed(2));
      p.style.animationDuration = 10 + Math.random() * 12 + 's';
      p.style.animationDelay = -Math.random() * 20 + 's';
      box.appendChild(p);
    }
  }

  function modal(html, buttons) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal">${html}<div class="modal-btns"></div></div>`;
    const row = bg.querySelector('.modal-btns');
    (buttons || [{ text: 'Ок', primary: true }]).forEach(b => {
      const el = document.createElement('button');
      el.className = 'btn ' + (b.primary ? 'primary' : 'ghost'); el.textContent = b.text;
      el.onclick = () => { bg.remove(); b.fn && b.fn(); };
      row.appendChild(el);
    });
    document.body.appendChild(bg);
    return bg;
  }

  /* ==================== Визуальная новелла ==================== */
  let typing = null;
  function dialogue(lines, done) {
    let i = 0;
    const ov = document.createElement('div'); ov.className = 'vn';
    document.body.appendChild(ov);
    const show = () => {
      if (i >= lines.length) { clearInterval(typing); typing = null; ov.remove(); done && done(); return; }
      const [who, raw] = lines[i];
      const text = raw.replace(/\{name\}/g, S.name || 'подруга');
      const c = CHARACTERS[who];
      ov.style.setProperty('--c', c ? c.color : '#a78bfa');
      ov.innerHTML = `
        ${c ? `<div class="vn-portrait in">${Avatar.render(who, { size: 300 })}</div>` : ''}
        <div class="vn-box ${c ? '' : 'narr'}">
          ${c ? `<div class="vn-name">${c.name}<small>${c.title}</small></div>` : ''}
          <div class="vn-text"></div>
          <div class="vn-next">▼ нажми, чтобы продолжить</div>
          <button class="vn-skip">Пропустить »</button>
        </div>`;
      const tEl = ov.querySelector('.vn-text');
      // корейские слова в репликах произносим вслух
      if (/[가-힣]/.test(text)) setTimeout(() => say(text), 300);
      let k = 0;
      clearInterval(typing);
      typing = setInterval(() => {
        k += 2; tEl.textContent = text.slice(0, k);
        if (text[k - 1] && text[k - 1] !== ' ') blip(c ? who : 'narrator');
        if (k >= text.length) { clearInterval(typing); typing = null; }
      }, 20);
      ov.querySelector('.vn-skip').onclick = e => { e.stopPropagation(); clearInterval(typing); i = lines.length; show(); };
      ov.onclick = () => {
        if (typing) { clearInterval(typing); typing = null; tEl.textContent = text; return; }
        i++; show();
      };
    };
    show();
  }

  /* ==================== Шапка и каркас ==================== */
  function updateHeader() {
    const lvl = levelOf(S.xp), cur = xpFor(lvl), next = xpFor(lvl + 1);
    const h = $('#hdr-player'); if (!h) return;
    h.innerHTML = `
      <div class="coins">🪙 ${S.coins || 0}</div>
      <div class="lvl-badge">${lvl}</div>
      <div class="hdr-info"><b>${esc(S.name || 'Трейни')}</b><span>${rankOf(lvl)}</span>
        <div class="xpbar"><i style="width:${Math.round((S.xp - cur) / (next - cur) * 100)}%"></i></div>
        <small>${S.xp - cur} / ${next - cur} XP</small></div>`;
  }
  function music(name) { if (window.Music) Music.play(name); }
  function shell(title, back, body, track) {
    hush(); clearTimers();
    music(track || 'calm');
    app.innerHTML = `
      <header class="hdr">
        ${back ? '<button class="btn ghost back">← Назад</button>' : '<div class="logo">✦ <span>K-Звезда</span></div>'}
        <div class="hdr-title">${title || ''}</div>
        <button class="btn ghost small" id="hdr-music" title="Музыка">${S.settings.music ? '🎵' : '🔇'}</button>
        <button class="btn ghost small" id="hdr-sound" title="Звуки">${S.settings.sound ? '🔔' : '🔕'}</button>
        <div id="hdr-player" class="hdr-player"></div>
      </header>
      <main class="main">${body}</main>`;
    if (back) $('.back').onclick = back;
    $('#hdr-player').onclick = () => showProfile();
    $('#hdr-music').onclick = () => {
      S.settings.music = !S.settings.music; save();
      if (window.Music) Music.setEnabled(S.settings.music);
      $('#hdr-music').textContent = S.settings.music ? '🎵' : '🔇';
    };
    $('#hdr-sound').onclick = () => {
      S.settings.sound = !S.settings.sound; save();
      $('#hdr-sound').textContent = S.settings.sound ? '🔔' : '🔕';
    };
    updateHeader();
    window.scrollTo(0, 0);
  }
  // таймеры текущего экрана (останавливаются при смене экрана)
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const every = (fn, ms) => { const t = setInterval(fn, ms); timers.push(t); return t; };
  function clearTimers() { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; }

  function applyTheme() {
    const th = SHOP.themes.find(t => t.id === S.equip.theme) || SHOP.themes[0];
    document.body.style.background = th.bg;
    document.body.style.backgroundAttachment = 'fixed';
    const st = SHOP.sticks.find(s => s.id === S.equip.stick) || SHOP.sticks[0];
    document.documentElement.style.setProperty('--stick', st.color);
  }

  /* ==================== Имя ==================== */
  function askName() {
    app.innerHTML = `
      <div class="name-screen"><div class="name-card">
        <div class="hero-art">${Avatar.render('mina', { size: 170 })}</div>
        <h1>K-Звезда</h1>
        <p class="muted">Учим корейский и становимся звездой!<br>Как тебя зовут?</p>
        <input id="nm" maxlength="16" placeholder="Твоё имя" autocomplete="off">
        <button class="btn primary big" id="go">Начать ✦</button>
      </div></div>`;
    const go = () => {
      const v = $('#nm').value.trim(); if (!v) { shake($('#nm')); return; }
      S.name = v; save();
      dialogue([
        ['mina', `안녕! Привет, ${v}! Я Мина. Добро пожаловать в агентство «Звёздный путь»!`],
        ['mina', 'Мы мечтаем выступить на большой сцене в Сеуле. Но для этого надо говорить по-корейски.'],
        ['mina', 'Не волнуйся, начнём с самого простого — с букв. Каждый день понемножку, и ты станешь настоящей звездой! ✨']
      ], showHome);
    };
    $('#go').onclick = go;
    $('#nm').onkeydown = e => { if (e.key === 'Enter') go(); };
    $('#nm').focus();
  }

  /* ==================== Главный экран ==================== */
  function flatNodes() { return CHAPTERS.flatMap(c => c.nodes.map(n => ({ ch: c, node: n }))); }
  const nodeDone = n => !!S.nodes[n.id];
  function nodeOpen(n) {
    const all = flatNodes(), i = all.findIndex(x => x.node.id === n.id);
    return i === 0 || nodeDone(all[i - 1].node) || nodeDone(n);
  }
  const nextNode = () => flatNodes().find(x => !nodeDone(x.node));
  const NODE_ICON = { learn: '📘', quiz: '❓', match: '🃏', build: '🧩', words: '🔤', sentence: '💬', listen: '👂', boss: '🎤' };

  function showHome() {
    if (!S.name) return askName();
    const nx = nextNode();
    if (S.daily.date !== today()) { S.daily = { date: today(), done: {} }; save(); }
    const due = dueItems().length;
    const dd = S.daily.done;
    const pet = S.pet;
    shell('', null, `
      <section class="hero">
        <div class="hero-art">${Avatar.render(nx ? nx.ch.who : 'mina', { size: 190 })}</div>
        <div>
          <h1>안녕, ${esc(S.koName || S.name)}!</h1>
          <div class="sub">${nx ? `Дальше: <b>${nx.ch.title}</b> — ${nx.node.label}` : 'Ты прошла весь сюжет! Ты настоящая звезда 🌟'}</div>
          <div class="btnrow" style="justify-content:flex-start;margin-top:14px">
            <button class="btn primary big" id="h-go">${nx ? '▶ Продолжить' : '🌟 Сюжет'}</button>
            <button class="btn ghost big" id="h-review">🔁 Повторить${due ? ` (${due})` : ''}</button>
          </div>
        </div>
      </section>
      <section class="daily">
        <div class="streak"><b>🔥 ${S.streak.last === today() || S.streak.last === dateKey(1) ? S.streak.n : 0}</b><small>дней подряд</small></div>
        <div class="dgoals">
          <b>Задания дня</b>
          <span class="${dd.story ? 'ok' : ''}">${dd.story ? '✅' : '⬜'} Пройти шаг сюжета</span>
          <span class="${dd.review ? 'ok' : ''}">${dd.review ? '✅' : '⬜'} Повторить слова</span>
          <span class="${dd.game ? 'ok' : ''}">${dd.game ? '✅' : '⬜'} Сыграть в игру</span>
        </div>
        <div class="dpet" id="h-pet">${pet ? Bunny.render(pet.fur, Bunny.stageOf(pet.food), petMood(), 90) : '<div class="egg-q">🥚<small>Питомец ждёт!</small></div>'}</div>
      </section>
      <div class="modes">
        ${mode('story', '🗺️', 'Сюжет', 'Верни звуки Сеулу', '#ff7eb6')}
        ${mode('levels', '🏆', 'Уровни', 'Необычные уроки: шифровки, чаты, кафе', '#ffd166')}
        ${mode('abc', '한', 'Хангыль', 'Все буквы и слоги', '#5fe0b0')}
        ${mode('dict', '📚', 'Словарик', 'Карточки по темам', '#ffd166')}
        ${mode('rain', '🌠', 'Звездопад', 'Лови слова на слух', '#5ee7ff')}
        ${mode('pairs', '🃏', 'Найди пару', 'Игра на память', '#a78bfa')}
        ${mode('lab', '🧩', 'Лаборатория слогов', 'Собирай кубики сама', '#62b6ff')}
        ${mode('speak', '🎙️', 'Скажи вслух', 'Говори по-корейски', '#ff6b5e')}
        ${mode('shop', '🛍️', 'Магазин', 'Темы, лайтстики, фотокарточки', '#ffb347')}
        ${mode('pet', '🐰', 'Питомец', pet ? esc(pet.name) : 'Заведи кролика', '#ffc2dc')}
        ${mode('parents', '👨‍👩‍👧', 'Для родителей', 'Отчёт об успехах', '#c9b8e8')}
      </div>`);
    $('#h-go').onclick = () => nx ? openNode(nx.ch, nx.node, showHome) : showStory();
    $('#h-review').onclick = () => startReview();
    $('#h-pet').onclick = () => showPet();
    const go = { story: showStory, abc: showAlphabet, dict: showDict, rain: () => startRain(showHome), pairs: freePairs, lab: () => runBuild({ free: true }, showHome),
      speak: showSpeak, levels: () => window.Levels && Levels.show(), shop: () => showShop('themes'), pet: showPet, parents: showParents };
    $$('.mode').forEach(b => b.onclick = () => { sound('tap'); go[b.dataset.m](); });
  }
  const mode = (id, icon, t, sub, c) => `<button class="mode" data-m="${id}" style="--c:${c}"><span class="mi">${icon}</span><b>${t}</b><small>${sub}</small></button>`;

  /* ==================== Сюжет ==================== */
  function showStory() {
    const all = flatNodes();
    shell('Сюжет', showHome, `<div class="story">${CHAPTERS.map(ch => {
      const done = ch.nodes.filter(nodeDone).length;
      const locked = !nodeOpen(ch.nodes[0]);
      return `<section class="chapter ${locked ? 'locked' : ''}" style="--c:${ch.color}">
        <div class="ch-head">
          <div class="ch-ava">${Avatar.render(ch.who, { size: 96 })}</div>
          <div><h2>${ch.title}</h2><p>${ch.desc}</p><div class="ch-prog"><i style="width:${done / ch.nodes.length * 100}%"></i></div></div>
          ${locked ? '<div class="lock">🔒</div>' : `<small class="muted">${done}/${ch.nodes.length}</small>`}
        </div>
        <div class="path">${ch.nodes.map((n, i) => {
          const d = nodeDone(n), o = nodeOpen(n), cur = o && !d;
          return `${i ? '<i class="link"></i>' : ''}<button class="node ${d ? 'done' : ''} ${cur ? 'open' : ''} ${o ? '' : 'locked'} ${n.type === 'boss' ? 'battle' : ''}" data-id="${n.id}">
            ${d ? '<span class="ok">✓</span>' : ''}<span class="ni">${n.type === 'learn' && n.deck && DECKS[n.deck].letter ? `<b class="kor">${DECKS[n.deck].icon}</b>` : NODE_ICON[n.type]}</span><span class="nl">${n.label}</span></button>`;
        }).join('')}</div>
      </section>`;
    }).join('')}</div>`);
    $$('.node').forEach(b => b.onclick = () => {
      const x = all.find(x => x.node.id === b.dataset.id);
      if (!nodeOpen(x.node)) { toast('🔒 Сначала пройди предыдущий шаг'); return; }
      openNode(x.ch, x.node, showStory);
    });
    const cur = $('.node.open'); if (cur) cur.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function openNode(ch, node, back) {
    const run = () => {
      const fin = res => completeNode(ch, node, res || {}, back);
      const T = node.type;
      if (T === 'learn') runLesson(node.deck, fin, back);
      else if (T === 'quiz') runQuiz(deckItems(node.deck), { title: node.label, n: 8 }, fin, back);
      else if (T === 'listen') runQuiz(deckItems(node.deck), { title: node.label, n: 8, types: ['listen'] }, fin, back);
      else if (T === 'match') runMatch(deckItems(node.deck), fin, back);
      else if (T === 'build') slides('build', () => runBuild({ back }, fin), back);
      else if (T === 'words') runWords(deckItems(node.deck), fin, back);
      else if (T === 'sentence') runSentence(fin, back);
      else if (T === 'boss') runBoss(deckItems(node.deck), node, fin, back);
    };
    if (!S.seenIntro[ch.id] && ch.intro) { S.seenIntro[ch.id] = 1; save(); dialogue(ch.intro, run); }
    else run();
  }
  const NODE_XP = { learn: 30, quiz: 25, listen: 20, match: 20, build: 25, words: 25, sentence: 30, boss: 60 };
  function completeNode(ch, node, res, back) {
    const first = !S.nodes[node.id];
    S.nodes[node.id] = Math.max(S.nodes[node.id] || 0, res.stars || 1);
    save();
    let xp = NODE_XP[node.type] + (res.perfect ? 10 : 0) + (node.final ? 60 : 0);
    if (!first) xp = Math.round(xp / 3);
    addXP(xp, node.label);
    feedPet(node.type === 'boss' ? 5 : 2);
    markActiveDay(); dailyDone('story'); checkAch();
    const chDone = ch.nodes.every(nodeDone);
    const finish = () => {
      if (first && chDone) {
        const nextCh = CHAPTERS[CHAPTERS.indexOf(ch) + 1];
        confetti(); sound('win');
        modal(`<div class="done-art">${Avatar.render(ch.who, { size: 130 })}</div><h2>Глава пройдена!</h2>
          <p>${ch.title}</p><p class="muted">${nextCh ? 'Открыта: ' + nextCh.title : 'Ты прошла весь сюжет!'}</p><p>+50 🪙 и новая фотокарточка!</p>`,
        [{ text: 'Ура!', primary: true, fn: () => { addCoins(50); giveCard(); back(); } }]);
      } else back();
    };
    finish();
  }

  /* ==================== Объяснение наставника ==================== */
  function slides(lessonId, done, back) {
    const L = LESSONS[lessonId];
    if (!L) return done();
    let i = 0;
    const c = CHARACTERS[L.who];
    shell('Урок', back, `
      <div class="lesson" style="--c:${c.color}">
        <div class="mentor big">
          <div class="m-ava">${Avatar.render(L.who, { size: 140 })}</div>
          <div class="m-body"><div class="m-name">${c.name}</div><div class="bubble pop" id="sl-text"></div></div>
        </div>
        <div class="steps" id="sl-steps"></div>
        <div class="btnrow"><button class="btn primary big" id="sl-next">Дальше →</button></div>
      </div>`, 'focus');
    const draw = () => {
      const b = $('#sl-text'); b.innerHTML = L.slides[i]; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      $('#sl-steps').innerHTML = L.slides.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('');
      const ko = b.textContent.match(/[가-힣]+/g); if (ko) say(ko.slice(0, 2).join(', '));
      $('#sl-next').textContent = i === L.slides.length - 1 ? 'Понятно! ✓' : 'Дальше →';
    };
    $('#sl-next').onclick = () => { sound('tap'); if (++i >= L.slides.length) done(); else draw(); };
    draw();
  }

  /* ==================== Карточки ==================== */
  function cardHtml(it, opts) {
    opts = opts || {};
    return `<div class="fcard ${it.letter ? 'letter' : ''}">
      ${it.e ? `<div class="fc-emo">${it.e}</div>` : ''}
      <div class="fc-ko kor">${it.k}</div>
      ${S.settings.translit || it.letter ? `<div class="fc-tr">[ ${it.r} ]</div>` : ''}
      <div class="fc-m">${it.m}</div>
      ${it.h ? `<div class="fc-h">💡 ${it.h}</div>` : ''}
      ${it.letter && opts.examples !== false ? letterExamples(it) : ''}
      <button class="btn ghost fc-say">🔊 Послушать</button>
    </div>`;
  }
  // примеры слогов с этой буквой
  function letterExamples(it) {
    const H = Hangul;
    let syl;
    if (H.V.includes(it.k)) syl = ['ㅇ', 'ㄴ', 'ㅁ'].map(l => H.compose(l, it.k));
    else syl = ['ㅏ', 'ㅗ', 'ㅣ'].map(v => H.compose(it.k, v));
    return `<div class="fc-ex">${syl.map(s => `<button class="exs kor" data-s="${s}">${s}<small>${H.readSyl(s)}</small></button>`).join('')}</div>`;
  }
  function bindCard(root, it) {
    $('.fc-say', root).onclick = () => sayItem(it);
    $$('.exs', root).forEach(b => b.onclick = () => say(b.dataset.s));
  }

  function runLesson(deckId, done, back) {
    const deck = DECKS[deckId], items = deckItems(deckId);
    slides(deckId, () => {
      let i = 0;
      const draw = () => {
        const it = items[i];
        shell(deck.title, back, `
          <div class="learn">
            <div class="steps">${items.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>
            <div id="card">${cardHtml(it)}</div>
            <div class="btnrow">
              ${i ? '<button class="btn ghost big" id="prev">←</button>' : ''}
              <button class="btn primary big" id="next">${i === items.length - 1 ? 'К викторине ✦' : 'Следующая →'}</button>
            </div>
          </div>`, 'focus');
        bindCard($('#card'), it);
        later(() => sayItem(it), 350);
        S.learned[it.k] = S.learned[it.k] || Date.now();
        if (!S.srs[it.k]) S.srs[it.k] = { b: 0, due: Date.now() + DAY };
        save();
        if (i) $('#prev').onclick = () => { i--; draw(); };
        $('#next').onclick = () => { sound('flip'); if (++i >= items.length) { checkAch(); runQuiz(items, { title: deck.title + ': проверка', n: Math.min(6, items.length + 1) }, done, back); } else draw(); };
      };
      draw();
    }, back);
  }

  /* ==================== Викторина ==================== */
  // режимы вопроса: k2m — показать корейское, выбрать значение; m2k — наоборот; listen — на слух
  function optLabel(it) { return it.letter ? `<b>${it.r}</b><small>${it.m}</small>` : `<span class="oe">${it.e || ''}</span>${it.m}`; }
  function pickOptions(it, pool, n, key) {
    const val = x => key === 'k' ? x.k : (x.letter ? x.r : x.m);
    const seen = new Set([val(it)]);
    let src = shuffle(pool.filter(x => x.letter === it.letter));
    if (src.length < n) src = src.concat(shuffle(Object.values(ITEMS).filter(x => x.letter === it.letter)));
    const out = [it];
    for (const x of src) { if (out.length >= n) break; if (!seen.has(val(x))) { seen.add(val(x)); out.push(x); } }
    return shuffle(out);
  }
  function recordAnswer(it, ok) {
    S.stats.answers++; dayLog().ans++;
    if (ok) { S.stats.correct++; dayLog().ok++; S.stats.combo++; S.stats.bestCombo = Math.max(S.stats.bestCombo, S.stats.combo); if (S.stats.combo >= 10) unlock('combo10'); }
    else { S.stats.combo = 0; S.miss[it.k] = (S.miss[it.k] || 0) + 1; }
    const r = S.srs[it.k] || { b: 0, due: 0 };
    if (ok) { r.b = Math.min(5, r.b + 1); r.due = Date.now() + [0, 1, 2, 4, 7, 14][r.b] * DAY; }
    else { r.b = 0; r.due = Date.now(); }
    if (S.learned[it.k]) S.srs[it.k] = r;
    save();
  }

  function runQuiz(pool, opts, done, back) {
    const n = opts.n || 8;
    const types = opts.types || ['k2m', 'm2k', 'listen'];
    let qs = [];
    while (qs.length < n) qs = qs.concat(shuffle(pool));
    qs = qs.slice(0, n);
    let i = 0, mistakes = 0, combo = 0;
    const draw = () => {
      if (i >= qs.length) return finish();
      const it = qs[i];
      let type = rnd(types);
      if (type === 'listen' && !hasVoice()) type = 'k2m';
      const key = type === 'k2m' ? 'm' : 'k';
      const options = pickOptions(it, pool, it.letter ? 4 : 4, key);
      const prompt = type === 'k2m'
        ? `<div class="q-ko kor">${it.k}</div><button class="btn ghost small" id="q-say">🔊</button><div class="q-hint">${it.letter ? 'Как звучит эта буква?' : 'Что это значит?'}</div>`
        : type === 'm2k'
          ? `<div class="q-m">${it.e ? `<span class="q-emo">${it.e}</span>` : ''}${it.letter ? 'Звук «' + it.r + '»' : it.m}</div><div class="q-hint">${it.letter ? 'Найди букву' : 'Как это по-корейски?'}</div>`
          : `<button class="listen-btn" id="q-say">🔊</button><div class="q-hint">Послушай и выбери, что прозвучало</div>`;
      shell(opts.title || 'Викторина', back, `
        <div class="quiz" style="--c:var(--stick)">
          <div class="qtop"><div class="steps">${qs.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>
          ${combo >= 2 ? `<div class="qcombo">🔥 ×${combo}</div>` : ''}</div>
          <div class="qbox" id="qbox">${prompt}</div>
          <div class="opts ${key === 'k' ? 'ko-opts' : ''}">${options.map((o, k) => `<button class="opt" data-k="${k}">${key === 'k' ? `<span class="kor">${o.k}</span>` : optLabel(o)}</button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      const sb = $('#q-say'); if (sb) sb.onclick = () => sayItem(it);
      if (type !== 'm2k') later(() => sayItem(it), 300);
      let answered = false;
      $$('.opt').forEach(b => b.onclick = () => {
        if (answered) return; answered = true;
        const o = options[+b.dataset.k], ok = o.k === it.k;
        recordAnswer(it, ok);
        $$('.opt').forEach(x => { if (options[+x.dataset.k].k === it.k) x.classList.add('right'); });
        if (ok) {
          combo++; sound('good'); burstAt(b);
          if (combo === 5 || combo === 10 || combo === 15) comboSplash(combo);
        } else {
          combo = 0; mistakes++; sound('bad'); b.classList.add('wrong'); shake($('#qbox'));
        }
        $('#qfb').innerHTML = `<div class="fb ${ok ? 'good' : 'bad'}">${ok ? rnd(['잘했어요! Молодец!', '대박! Супер!', 'Правильно! ✨', '최고! Лучше всех!']) : 'Ой! Правильно так:'}
          <b class="kor">${it.k}</b> [${it.r}] — ${it.m}</div><button class="btn primary" id="qnext">Дальше →</button>`;
        if (type === 'm2k' || !ok) sayItem(it);
        $('#qnext').onclick = () => { i++; draw(); };
        if (ok) later(() => { i++; draw(); }, 1300);
      });
    };
    const finish = () => {
      S.stats.quizzes++; save();
      const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
      if (mistakes === 0) unlock('perfect');
      sound('win'); if (stars === 3) confetti();
      modal(`<div class="stars-big">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><h2>${stars === 3 ? '완벽해요! Идеально!' : stars === 2 ? 'Отлично!' : 'Пройдено!'}</h2>
        <p>Ошибок: ${mistakes} из ${qs.length}</p>`, [
        ...(stars < 3 && !opts.noRetry ? [{ text: '↻ Ещё раз', fn: () => runQuiz(pool, opts, done, back) }] : []),
        { text: 'Готово ✓', primary: true, fn: () => done({ stars, perfect: mistakes === 0 }) }
      ]);
    };
    draw();
  }

  /* ==================== Найди пару ==================== */
  function runMatch(pool, done, back, title) {
    const items = shuffle(pool).slice(0, 6);
    const cards = shuffle(items.flatMap((it, i) => [{ i, side: 'k', it }, { i, side: 'm', it }]));
    let open = [], found = 0, moves = 0, lock = false;
    shell(title || 'Найди пару', back, `
      <p class="center muted">Открывай по две карточки: найди корейское слово и его значение</p>
      <div class="pairs">${cards.map((c, k) => `<button class="pcard2" data-k="${k}"><span class="back">✦</span><span class="face">${c.side === 'k' ? `<b class="kor">${c.it.k}</b>` : c.it.letter ? `<b>${c.it.r}</b>` : `<i>${c.it.e || ''}</i><small>${c.it.m}</small>`}</span></button>`).join('')}</div>
      <p class="center" id="pm">Ходов: 0</p>`, 'focus');
    $$('.pcard2').forEach(b => b.onclick = () => {
      if (lock || b.classList.contains('up')) return;
      const c = cards[+b.dataset.k];
      b.classList.add('up'); sound('flip');
      if (c.side === 'k') sayItem(c.it);
      open.push(b);
      if (open.length === 2) {
        moves++; $('#pm').textContent = 'Ходов: ' + moves;
        const [a, d] = open.map(x => cards[+x.dataset.k]);
        if (a.i === d.i && a.side !== d.side) {
          open.forEach(x => x.classList.add('got')); burstAt(b); sound('good'); found++; open = [];
          recordAnswer(a.it, true);
          if (found === items.length) later(() => {
            const stars = moves <= 9 ? 3 : moves <= 13 ? 2 : 1;
            sound('win'); confetti();
            modal(`<div class="stars-big">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><h2>Все пары найдены!</h2><p>Ходов: ${moves}</p>`,
              [{ text: 'Готово ✓', primary: true, fn: () => done({ stars }) }]);
          }, 600);
        } else {
          lock = true;
          later(() => { open.forEach(x => x.classList.remove('up')); open = []; lock = false; }, 900);
        }
      }
    });
  }
  function freePairs() {
    const words = learnedWords();
    const pool = words.length >= 6 ? words.map(k => ITEMS[k]) : deckItems(['first', 'hello', 'animals']);
    runMatch(pool, () => { addXP(10, 'Найди пару'); markActiveDay(); dailyDone('game'); showHome(); }, showHome, 'Найди пару');
  }

  /* ==================== Собери слог ==================== */
  function runBuild(opts, done) {
    const H = Hangul;
    const LS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎ'.split(''), VS = 'ㅏㅓㅗㅜㅡㅣ'.split('');
    const TS = ['', 'ㄱ', 'ㄴ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅇ'];
    const withT = opts.free || S.nodes.b4;
    const rounds = opts.free ? 0 : 8;
    let i = 0, picked = { l: null, v: null, t: '' }, target = null, mistakes = 0;
    const newTarget = () => { target = H.compose(rnd(LS), rnd(VS), ''); };
    if (!opts.free) newTarget();
    const draw = () => {
      shell(opts.free ? 'Лаборатория слогов' : 'Собери слог', opts.free ? done : opts.back, `
        <div class="build">
          ${opts.free ? '<p class="center muted">Нажимай буквы — и смотри, какой получится слог. Кубик сам прочитается вслух!</p>'
          : `<div class="steps">${Array.from({ length: rounds }, (_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>
            <div class="b-task">Собери слог <b>«${H.readSyl(target)}»</b> <button class="btn ghost small" id="b-say">🔊</button></div>`}
          <div class="b-block"><div class="kor" id="b-out">?</div><small id="b-read"></small></div>
          <div class="b-row"><span>Согласная</span>${LS.map(l => `<button class="jamo" data-p="l" data-j="${l}">${l}</button>`).join('')}</div>
          <div class="b-row"><span>Гласная</span>${VS.map(v => `<button class="jamo v" data-p="v" data-j="${v}">${v}</button>`).join('')}</div>
          ${withT ? `<div class="b-row"><span>Подставка</span>${TS.map(t => `<button class="jamo t" data-p="t" data-j="${t}">${t || 'нет'}</button>`).join('')}</div>` : ''}
          ${opts.free ? '' : '<div class="btnrow"><button class="btn primary big" id="b-check">Проверить ✓</button></div>'}
        </div>`, 'focus');
      const upd = () => {
        $$('.jamo').forEach(b => b.classList.toggle('sel', picked[b.dataset.p] === b.dataset.j && (b.dataset.p !== 't' || picked.t)));
        const s = picked.l && picked.v ? H.compose(picked.l, picked.v, picked.t) : null;
        $('#b-out').textContent = s || [picked.l, picked.v].filter(Boolean).join(' + ') || '?';
        $('#b-read').textContent = s ? '«' + H.readSyl(s) + '»' : '';
        return s;
      };
      $$('.jamo').forEach(b => b.onclick = () => {
        sound('tap');
        picked[b.dataset.p] = b.dataset.p === 't' && picked.t === b.dataset.j ? '' : b.dataset.j;
        const s = upd();
        if (s) { say(s); const bl = $('.b-block'); bl.classList.remove('pop'); void bl.offsetWidth; bl.classList.add('pop'); if (opts.free) { S.stats.built++; save(); } }
      });
      if (opts.free) return;
      $('#b-say').onclick = () => say(target);
      later(() => say(target), 300);
      $('#b-check').onclick = () => {
        const s = upd();
        if (!s) { toast('Выбери согласную и гласную'); return; }
        if (H.readSyl(s) === H.readSyl(target)) {
          sound('good'); burstAt($('.b-block')); S.stats.built++;
          toast(`✨ ${s} — «${H.readSyl(s)}»!`);
          i++; picked = { l: null, v: null, t: '' };
          if (i >= rounds) { save(); unlock('reader'); sound('win'); confetti(); modal('<div class="stars-big">🧩</div><h2>Ты умеешь собирать слоги!</h2><p>Теперь ты можешь прочитать любое корейское слово по кубикам.</p>', [{ text: 'Ура! ✓', primary: true, fn: () => done({ stars: mistakes ? 2 : 3 }) }]); return; }
          newTarget(); later(draw, 900);
        } else {
          sound('bad'); mistakes++; shake($('.b-block'));
          const d = H.decompose(target);
          toast(`Не то: у тебя «${H.readSyl(s)}». Подсказка: ${d.l === 'ㅇ' ? 'в начале молчаливый кружок ㅇ' : 'согласная ' + d.l}`);
        }
      };
    };
    draw();
  }

  /* ==================== Собери слово / фразу ==================== */
  function tilesGame(rounds, title, done, back) {
    // rounds: [{ parts:[...], answer, prompt, say, r, m }]
    let i = 0, mistakes = 0;
    const draw = () => {
      if (i >= rounds.length) {
        sound('win'); confetti(); unlock('reader');
        const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
        modal(`<div class="stars-big">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><h2>Собрано!</h2><p>Ошибок: ${mistakes}</p>`, [{ text: 'Готово ✓', primary: true, fn: () => done({ stars, perfect: !mistakes }) }]);
        return;
      }
      const R = rounds[i];
      const tiles = shuffle(R.parts.concat(R.extra || []));
      const placed = [];
      shell(title, back, `
        <div class="tiles-game">
          <div class="steps">${rounds.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>
          <div class="qbox">${R.prompt}<button class="btn ghost small" id="t-say">🔊</button></div>
          <div class="slots" id="slots"></div>
          <div class="tiles">${tiles.map((t, k) => `<button class="tile kor" data-k="${k}">${t}</button>`).join('')}</div>
          <div class="btnrow"><button class="btn ghost" id="t-undo">⌫ Стереть</button></div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      $('#t-say').onclick = () => say(R.say);
      const drawSlots = () => {
        $('#slots').innerHTML = R.parts.map((_, k) => `<span class="slot kor ${placed[k] != null ? 'fill' : ''}">${placed[k] != null ? tiles[placed[k]] : ''}</span>`).join(R.sep ? '<i class="gap"></i>' : '');
        $$('.tile').forEach(b => b.disabled = placed.includes(+b.dataset.k));
      };
      drawSlots();
      $('#t-undo').onclick = () => { placed.pop(); drawSlots(); };
      $$('.tile').forEach(b => b.onclick = () => {
        if (placed.length >= R.parts.length) return;
        sound('tap'); placed.push(+b.dataset.k); drawSlots();
        if (Hangul.isSyl(tiles[+b.dataset.k])) say(tiles[+b.dataset.k]);
        if (placed.length === R.parts.length) {
          const got = placed.map(k => tiles[k]).join(R.sep || '');
          if (got === R.answer) {
            sound('good'); burstAt($('#slots')); say(R.say);
            if (R.item) recordAnswer(R.item, true);
            $('#qfb').innerHTML = `<div class="fb good">${rnd(['대박!', '잘했어요!', '최고!'])} <b class="kor">${R.say}</b> [${R.r}] — ${R.m}</div>`;
            later(() => { i++; draw(); }, 1600);
          } else {
            sound('bad'); mistakes++; shake($('#slots'));
            if (R.item) recordAnswer(R.item, false);
            later(() => { placed.length = 0; drawSlots(); }, 700);
          }
        }
      });
    };
    draw();
  }
  function runWords(pool, done, back) {
    const words = shuffle(pool.filter(it => !it.k.includes(' ') && it.k.length >= 2)).slice(0, 6);
    const allSyl = [...new Set(Object.keys(ITEMS).filter(k => !ITEMS[k].letter).join('').split('').filter(Hangul.isSyl))];
    const rounds = words.map(it => {
      const parts = it.k.split('');
      const extra = shuffle(allSyl.filter(s => !parts.includes(s))).slice(0, 2);
      return { parts, extra, answer: it.k, prompt: `<div class="q-m"><span class="q-emo">${it.e || ''}</span>${it.m}</div><div class="q-hint">Собери слово из кубиков</div>`, say: it.k, r: it.r, m: it.m, item: it };
    });
    tilesGame(rounds, 'Собери слово', done, back);
  }
  function runSentence(done, back) {
    const rounds = shuffle(SENTENCES).slice(0, 6).map(s => ({
      parts: s.ko, sep: ' ', answer: s.ko.join(' '), extra: [rnd(['좋아요', '네', '친구', '물'])],
      prompt: `<div class="q-m">${s.m}</div><div class="q-hint">Собери фразу из слов</div>`, say: s.ko.join(' '), r: s.r, m: s.m
    }));
    tilesGame(rounds, 'Собери фразу', done, back);
  }

  /* ==================== Концерт-битва ==================== */
  function runBoss(pool, node, done, back) {
    const boss = node.boss, bc = CHARACTERS[boss];
    const pre = boss === 'tishina'
      ? [['tishina', 'Значит, ты дошла до самой сцены... Посмотрим, сможешь ли ты спеть, когда вокруг только тишина!'], ['mina', '{name}, мы с тобой! Отвечай быстро — каждый правильный ответ возвращает звук в зал!']]
      : S.nodes.b6
        ? [['hara', 'Реванш! В прошлый раз тебе повезло. Сегодня я тебя обойду!']]
        : [['hara', 'Батл! Кто быстрее ответит, тот и выступит первой на шоукейсе.'], ['jun', 'Отвечай быстро: за каждый ответ у тебя 10 секунд. Три ошибки — и проигрыш. 화이팅!']];
    const post = boss === 'tishina'
      ? [['tishina', 'Н-нет... Зал снова поёт?! Как же громко... и... красиво.'], ['tishina', 'Я просто хотел, чтобы кто-то услышал и мою песню. 노래해... Пой.'], ['mina', 'Тогда споём вместе! {name}, ты вернула звуки Сеулу. Ты — наша звезда! 🌟'], ['yuna', 'Ты прошла весь сюжет! Но учёба продолжается: повторяй слова каждый день, и скоро заговоришь по-настоящему.']]
      : [['hara', 'Хмф... Ты сильная. 고마워 — спасибо за честный батл. Давай дружить?'], ['mina', 'Ура! Теперь Хара с нами!']];
    const maxHp = boss === 'tishina' ? 14 : 10;
    let hp = maxHp, hearts = 3, combo = 0, qn = 0;
    const qs = shuffle(pool);
    dialogue(pre, () => {
      const draw = () => {
        const it = qs[qn++ % qs.length];
        let type = rnd(['k2m', 'm2k', 'listen']); if (type === 'listen' && !hasVoice()) type = 'k2m';
        const key = type === 'k2m' ? 'm' : 'k';
        const options = pickOptions(it, pool, 4, key);
        shell('🎤 ' + node.label, back, `
          <div class="boss" style="--c:${bc.color}">
            <div class="b-top">
              <div class="b-me"><div class="me-ava">${esc((S.name || '★')[0].toUpperCase())}</div><div class="hearts">${'💖'.repeat(hearts)}${'🖤'.repeat(3 - hearts)}</div><b>${esc(S.name)}</b></div>
              <div class="b-vs">VS</div>
              <div class="b-foe"><div class="b-ava">${Avatar.render(boss, { size: 110 })}</div><b>${bc.name}</b>
                <div class="hpbar"><i style="width:${hp / maxHp * 100}%"></i></div></div>
            </div>
            <div class="timer"><i id="tbar"></i></div>
            <div class="qbox" id="qbox">${type === 'k2m' ? `<div class="q-ko kor">${it.k}</div>` : type === 'm2k' ? `<div class="q-m">${it.e ? `<span class="q-emo">${it.e}</span>` : ''}${it.letter ? 'Звук «' + it.r + '»' : it.m}</div>` : '<button class="listen-btn" id="q-say">🔊</button>'}</div>
            <div class="opts ${key === 'k' ? 'ko-opts' : ''}">${options.map((o, k) => `<button class="opt" data-k="${k}">${key === 'k' ? `<span class="kor">${o.k}</span>` : optLabel(o)}</button>`).join('')}</div>
            ${combo >= 3 ? '<div class="crit">🔥 КРИТ! Урон ×2</div>' : ''}
          </div>`, 'boss');
        if (type !== 'm2k') { later(() => sayItem(it), 250); const sb = $('#q-say'); if (sb) sb.onclick = () => sayItem(it); }
        let answered = false;
        const t0 = Date.now(), LIM = 10000;
        const tick = every(() => {
          const left = 1 - (Date.now() - t0) / LIM;
          const tb = $('#tbar'); if (tb) tb.style.width = Math.max(0, left * 100) + '%';
          if (left <= 0 && !answered) { answered = true; clearInterval(tick); resolve(null); }
        }, 100);
        const resolve = (b) => {
          const ok = b && options[+b.dataset.k].k === it.k;
          recordAnswer(it, !!ok);
          $$('.opt').forEach(x => { if (options[+x.dataset.k].k === it.k) x.classList.add('right'); });
          if (ok) {
            const dmg = combo >= 3 ? 2 : 1; combo++;
            hp = Math.max(0, hp - dmg); sound('hit'); burstAt($('.b-ava'), ['🎵', '🎶', '✨', '💥']);
            $('.hpbar i').style.width = hp / maxHp * 100 + '%'; shake($('.b-ava'));
            if (dmg > 1) bigSplash('КРИТ!');
          } else {
            combo = 0; hearts--; sound('bad'); if (b) b.classList.add('wrong'); shake($('#qbox'));
            toast(`${it.k} [${it.r}] — ${it.m}`);
            $('.hearts').innerHTML = '💖'.repeat(hearts) + '🖤'.repeat(3 - hearts);
          }
          later(() => {
            if (hp <= 0) win(); else if (hearts <= 0) lose(); else draw();
          }, ok ? 800 : 1700);
        };
        $$('.opt').forEach(b => b.onclick = () => { if (answered) return; answered = true; clearInterval(tick); resolve(b); });
      };
      const win = () => {
        bigSplash('ПОБЕДА!'); sound('win'); confetti();
        unlock(boss === 'tishina' ? 'debut' : 'hara');
        later(() => dialogue(post, () => { giveCard(boss === 'tishina' ? 'c12' : 'c10'); done({ stars: hearts, perfect: hearts === 3 }); }), 1300);
      };
      const lose = () => {
        sound('lose');
        modal(`<div class="done-art">${Avatar.render(boss, { size: 120 })}</div><h2>Почти получилось!</h2><p>Осталось победить: ${hp} 🎵</p><p class="muted">Повтори слова и попробуй ещё раз — у тебя получится!</p>`,
          [{ text: '↻ Ещё раз', primary: true, fn: () => { hp = maxHp; hearts = 3; combo = 0; draw(); } }, { text: 'Назад', fn: back }]);
      };
      draw();
    });
  }

  /* ==================== Повторение (интервальное) ==================== */
  function dueItems() { const now = Date.now(); return Object.keys(S.srs).filter(k => ITEMS[k] && S.srs[k].due <= now).map(k => ITEMS[k]); }
  function startReview() {
    let pool = dueItems();
    const learned = Object.keys(S.learned).filter(k => ITEMS[k]).map(k => ITEMS[k]);
    if (!learned.length) { toast('Сначала пройди первый урок в сюжете!'); return showStory(); }
    if (pool.length < 4) pool = pool.concat(shuffle(learned.filter(x => !pool.includes(x))).slice(0, 8 - pool.length));
    // чаще повторяем то, в чём ошибались
    pool.sort((a, b) => (S.miss[b.k] || 0) - (S.miss[a.k] || 0));
    runQuiz(pool.slice(0, 12), { title: '🔁 Повторение', n: Math.min(10, Math.max(5, pool.length)), noRetry: true }, res => {
      addXP(15 + (res.perfect ? 5 : 0), 'Повторение'); unlock('review'); markActiveDay(); dailyDone('review'); feedPet(2); showHome();
    }, showHome);
  }

  /* ==================== Звездопад ==================== */
  function startRain(back) {
    const words = Object.keys(S.learned).filter(k => ITEMS[k]).map(k => ITEMS[k]);
    const pool = words.length >= 5 ? words : deckItems(['vowels1', 'cons1']);
    if (!hasVoice()) { modal('<h2>🔇 Нужен корейский голос</h2><p>Для «Звездопада» нужен голос, а на этом устройстве его нет. Посмотри подсказку в профиле.</p>'); return; }
    let score = 0, lives = 3, target = null, timeLeft = 60, speed = 1;
    shell('🌠 Звездопад', back, `
      <div class="rain-top"><span>⭐ <b id="r-score">0</b></span><span id="r-lives">💖💖💖</span><span>⏱ <b id="r-time">60</b></span><button class="btn ghost small" id="r-say">🔊 Ещё раз</button></div>
      <div class="rain" id="rain"><div class="rain-start"><p>Голос скажет слово — лови падающую звезду с этим словом!</p><button class="btn primary big" id="r-go">Старт!</button></div></div>`, 'battle');
    const field = $('#rain');
    const pickTarget = () => { target = rnd(pool); sayItem(target); };
    const spawn = () => {
      const it = Math.random() < .4 && target ? target : rnd(pool);
      const st = document.createElement('button'); st.className = 'drop kor';
      st.textContent = it.k; st.style.left = 4 + Math.random() * 78 + '%';
      st.style.animationDuration = (6.5 / speed) + 's';
      st.onclick = () => {
        if (it.k === target.k) {
          score++; speed = Math.min(2.2, speed + .05); sound('good'); burstAt(st); st.remove();
          recordAnswer(it, true); $('#r-score').textContent = score; pickTarget();
        } else {
          lives--; sound('bad'); st.classList.add('bad'); shake(field); recordAnswer(target, false);
          $('#r-lives').textContent = '💖'.repeat(lives) + '🖤'.repeat(3 - lives);
          if (lives <= 0) end();
        }
      };
      st.addEventListener('animationend', () => st.remove());
      field.appendChild(st);
    };
    let ended = false;
    const end = () => {
      if (ended) return; ended = true; clearTimers();
      $$('.drop').forEach(d => d.remove());
      const best = score > S.stats.rainBest; if (best) S.stats.rainBest = score; save();
      if (score >= 30) unlock('rain30');
      addXP(Math.min(40, 5 + score * 2), 'Звездопад'); markActiveDay(); dailyDone('game'); feedPet(Math.min(4, 1 + Math.floor(score / 8)));
      modal(`<div class="stars-big">🌠</div><h2>Поймано звёзд: ${score}</h2><p>${best ? '🏆 Новый рекорд!' : 'Рекорд: ' + S.stats.rainBest}</p>`,
        [{ text: '↻ Ещё раз', fn: () => startRain(back) }, { text: 'Готово', primary: true, fn: back }]);
    };
    $('#r-say').onclick = () => target && sayItem(target);
    $('#r-go').onclick = () => {
      $('.rain-start').remove(); pickTarget();
      every(spawn, 900);
      every(() => { timeLeft--; const t = $('#r-time'); if (t) t.textContent = timeLeft; if (timeLeft <= 0) end(); }, 1000);
    };
  }

  /* ==================== Хангыль: таблица букв и слогов ==================== */
  function showAlphabet() {
    const H = Hangul;
    const VS = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'.split(''), LS = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
    const sect = (t, ids) => `<h3>${t}</h3><div class="abc">${deckItems(ids).map(it => `<button class="abc-l ${S.learned[it.k] ? 'got' : ''}" data-k="${it.k}"><b class="kor">${it.k}</b><small>${it.r}</small></button>`).join('')}</div>`;
    shell('Хангыль 한글', showHome, `
      <p class="muted center">Нажми на букву — услышишь звук и подсказку. Зелёные буквы ты уже выучила.</p>
      ${sect('Гласные', ['vowels1', 'vowels2'])}
      ${sect('Согласные', ['cons1', 'cons2'])}
      ${sect('С выдохом и двойные', ['cons3', 'cons4'])}
      <h3>Таблица слогов</h3><p class="muted">Строка — согласная, столбец — гласная. Нажми на кубик, чтобы услышать.</p>
      <div class="syl-wrap"><table class="syl"><tr><th></th>${VS.map(v => `<th class="kor">${v}</th>`).join('')}</tr>
      ${LS.map(l => `<tr><th class="kor">${l}</th>${VS.map(v => { const s = H.compose(l, v); return `<td><button class="kor" data-s="${s}">${s}</button></td>`; }).join('')}</tr>`).join('')}</table></div>`);
    $$('.abc-l').forEach(b => b.onclick = () => {
      const it = ITEMS[b.dataset.k];
      sayItem(it);
      const m = modal(cardHtml(it), [{ text: 'Закрыть', primary: true }]);
      bindCard(m, it);
    });
    $$('.syl button').forEach(b => b.onclick = () => { say(b.dataset.s); toast(`${b.dataset.s} — «${H.readSyl(b.dataset.s)}»`); });
  }

  /* ==================== Словарик ==================== */
  function showDict() {
    shell('Словарик', showHome, `
      <p class="muted center">Все темы. Карточки, которые ты уже прошла в сюжете, отмечены ✓.</p>
      <div class="decks">${Object.keys(DECKS).map(id => {
        const d = DECKS[id], got = d.items.filter(it => S.learned[it.k]).length;
        return `<button class="deck" data-id="${id}"><span class="mi ${d.letter ? 'kor' : ''}">${d.icon}</span><b>${d.title}</b><small>${got}/${d.items.length} ${got === d.items.length ? '✓' : ''}</small></button>`;
      }).join('')}</div>`);
    $$('.deck').forEach(b => b.onclick = () => showDeck(b.dataset.id));
  }
  function showDeck(id) {
    const d = DECKS[id], items = deckItems(id);
    shell(d.title, showDict, `
      <div class="btnrow"><button class="btn primary" id="d-learn">📘 Учить</button><button class="btn ghost" id="d-quiz">❓ Викторина</button><button class="btn ghost" id="d-pairs">🃏 Пары</button></div>
      <div class="wlist">${items.map(it => `<button class="witem ${S.learned[it.k] ? 'got' : ''}" data-k="${it.k}"><span class="we">${it.e || ''}</span><b class="kor">${it.k}</b><small>${it.r}</small><span>${it.m}</span></button>`).join('')}</div>`);
    $$('.witem').forEach(b => b.onclick = () => sayItem(ITEMS[b.dataset.k]));
    const back = () => showDeck(id);
    $('#d-learn').onclick = () => runLesson(id, () => { addXP(10, d.title); markActiveDay(); back(); }, back);
    $('#d-quiz').onclick = () => runQuiz(items, { title: d.title, n: 8 }, r => { addXP(10 + (r.perfect ? 5 : 0), d.title); markActiveDay(); dailyDone('game'); back(); }, back);
    $('#d-pairs').onclick = () => runMatch(items, () => { addXP(10, d.title); markActiveDay(); dailyDone('game'); back(); }, back);
  }

  /* ==================== Скажи вслух ==================== */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function lev(a, b) {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i].concat(Array(n).fill(0)));
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  const jamo = s => s.replace(/[^가-힣]/g, '').split('').map(c => { const d = Hangul.decompose(c); return d.l + d.v + d.t; }).join('');
  function showSpeak() {
    if (!SR) {
      shell('Скажи вслух', showHome, `<div class="panel center"><div class="stars-big">🎙️</div><h3>Этот браузер не умеет слушать речь</h3><p class="muted">Открой приложение в Google Chrome (на компьютере или Android), чтобы говорить по-корейски.</p></div>`);
      return;
    }
    const words = Object.keys(S.learned).filter(k => ITEMS[k] && !ITEMS[k].letter).map(k => ITEMS[k]);
    const pool = words.length >= 3 ? words : deckItems(['first', 'hello']);
    let it = rnd(pool);
    const draw = () => {
      shell('🎙️ Скажи вслух', showHome, `
        <div class="speak">
          <p class="muted center">Послушай, нажми на микрофон и повтори слово.</p>
          <div id="card">${cardHtml(it, { examples: false })}</div>
          <div class="btnrow"><button class="mic" id="mic">🎤</button></div>
          <div class="qfb center" id="heard"></div>
          <div class="btnrow"><button class="btn ghost" id="sp-next">Другое слово →</button></div>
        </div>`, 'focus');
      bindCard($('#card'), it);
      later(() => sayItem(it), 300);
      $('#sp-next').onclick = () => { it = rnd(pool); draw(); };
      $('#mic').onclick = () => {
        hush();
        const r = new SR(); r.lang = 'ko-KR'; r.interimResults = false; r.maxAlternatives = 5;
        const mic = $('#mic'); mic.classList.add('on');
        $('#heard').innerHTML = '<span class="muted">Слушаю...</span>';
        r.onresult = e => {
          const alts = [...e.results[0]].map(a => a.transcript);
          const tg = jamo(it.k);
          const best = Math.min(...alts.map(a => { const j = jamo(a); return j.includes(tg) ? 0 : lev(j, tg) / Math.max(tg.length, 1); }));
          const ok = best <= .34;
          if (ok) {
            sound('good'); burstAt(mic); S.stats.spoken++; save(); unlock('speak'); addXP(5, 'Произношение'); dailyDone('game'); markActiveDay();
            $('#heard').innerHTML = `<div class="fb good">${best === 0 ? '완벽해요! Идеально!' : '잘했어요! Очень похоже!'} Я услышала: <b class="kor">${esc(alts[0])}</b></div>`;
          } else {
            sound('bad');
            $('#heard').innerHTML = `<div class="fb bad">Я услышала: <b class="kor">${esc(alts[0])}</b>. Послушай ещё раз и попробуй медленнее!</div>`;
          }
        };
        r.onerror = e => { $('#heard').innerHTML = `<div class="fb bad">${e.error === 'not-allowed' ? 'Разреши доступ к микрофону в браузере.' : e.error === 'network' ? 'Для распознавания речи нужен интернет.' : 'Не расслышала. Попробуй ещё раз!'}</div>`; };
        r.onend = () => mic.classList.remove('on');
        try { r.start(); } catch (e) { mic.classList.remove('on'); }
      };
    };
    draw();
  }

  /* ==================== Магазин ==================== */
  function giveCard(id) {
    const left = CARDS.filter(c => !S.cards[c.id]);
    const c = id && !S.cards[id] ? CARDS.find(x => x.id === id) : rnd(left.length ? left : CARDS);
    const isNew = !S.cards[c.id];
    S.cards[c.id] = (S.cards[c.id] || 0) + 1; save(); checkAch();
    sound('ach');
    modal(`<div class="pc-big">${photoCard(c)}</div><h2>${isNew ? 'Новая фотокарточка!' : 'Повторка!'}</h2>${isNew ? '' : '<p class="muted">Такая уже есть — держи 10 🪙</p>'}`, [{ text: 'Класс!', primary: true, fn: () => { if (!isNew) addCoins(10); } }]);
    return c;
  }
  function photoCard(c, hidden) {
    if (hidden) return `<div class="photocard hidden-pc"><span>?</span></div>`;
    return `<div class="photocard" style="--bg:${c.bg}"><div class="pc-ava">${Avatar.render(c.who, { size: 120 })}</div><b class="kor">${c.ko}</b><small>${c.m}</small><i>${CHARACTERS[c.who].name}</i></div>`;
  }
  function showShop(tab) {
    const tabs = { themes: '🌆 Темы', sticks: '🔦 Лайтстики', effects: '✨ Эффекты', cards: '🃏 Фотокарточки' };
    let body;
    if (tab === 'cards') {
      body = `<div class="center"><button class="btn primary big" id="pack">🎁 Купить пакетик — 30 🪙</button><p class="muted">Собрано ${Object.keys(S.cards).length} из ${CARDS.length}</p></div>
        <div class="pcards">${CARDS.map(c => photoCard(c, !S.cards[c.id])).join('')}</div>`;
    } else {
      body = `<div class="shop">${SHOP[tab].map(x => {
        const own = S.owned[x.id], eq = S.equip[tab === 'themes' ? 'theme' : tab === 'sticks' ? 'stick' : 'effect'] === x.id;
        const prev = tab === 'themes' ? `<div class="sw" style="background:${x.bg}"></div>` : tab === 'sticks' ? `<div class="sw stick" style="--sc:${x.color}">🔦</div>` : `<div class="sw">${x.chars.join('')}</div>`;
        return `<div class="item ${eq ? 'eq' : ''}">${prev}<b>${x.name}</b>
          <button class="btn ${eq ? 'ghost' : 'primary'} small" data-id="${x.id}">${eq ? 'Надето ✓' : own ? 'Надеть' : x.price + ' 🪙'}</button></div>`;
      }).join('')}</div>`;
    }
    shell('Магазин', showHome, `
      <div class="tabs">${Object.keys(tabs).map(t => `<button class="btn ${t === tab ? 'primary' : 'ghost'} small" data-t="${t}">${tabs[t]}</button>`).join('')}</div>
      <p class="center">У тебя: <b>🪙 ${S.coins}</b> <small class="muted">(монеты дают за уроки, игры и задания дня)</small></p>
      ${body}`);
    $$('.tabs button').forEach(b => b.onclick = () => showShop(b.dataset.t));
    if (tab === 'cards') {
      $('#pack').onclick = () => {
        if (S.coins < 30) { toast('Не хватает монет — пройди урок или игру!'); return; }
        S.coins -= 30; save(); unlock('shop'); giveCard(); showShop('cards');
      };
      return;
    }
    const slot = tab === 'themes' ? 'theme' : tab === 'sticks' ? 'stick' : 'effect';
    $$('.item button').forEach(b => b.onclick = () => {
      const x = SHOP[tab].find(y => y.id === b.dataset.id);
      if (!S.owned[x.id]) {
        if (S.coins < x.price) { toast('Не хватает монет — пройди урок или игру!'); return; }
        S.coins -= x.price; S.owned[x.id] = 1; sound('coin'); unlock('shop'); toast('🛍️ Куплено: ' + x.name);
      }
      S.equip[slot] = x.id; save(); applyTheme();
      if (tab === 'effects') burstAt(b);
      showShop(tab);
    });
  }

  /* ==================== Питомец ==================== */
  function petMood() {
    if (!S.pet) return 'ok';
    const days = (Date.now() - (S.pet.last || 0)) / DAY;
    return days > 3 ? 'sad' : S.streak.last === today() ? 'happy' : 'ok';
  }
  function feedPet(n) {
    if (!S.pet) return;
    const before = Bunny.stageOf(S.pet.food);
    S.pet.food += n; S.pet.last = Date.now(); save();
    const after = Bunny.stageOf(S.pet.food);
    if (after > before) setTimeout(() => {
      confetti(); sound('level');
      modal(`${Bunny.render(S.pet.fur, after, 'happy', 180)}<h2>${esc(S.pet.name)} вырос!</h2><p>Теперь он: <b>${Bunny.STAGES[after].name}</b></p>`);
    }, 1500);
  }
  function showPet() {
    if (!S.pet) {
      let fur = 'white';
      shell('Питомец', showHome, `
        <div class="panel center pet-adopt">
          <h2>Заведи кролика Токки (토끼)!</h2>
          <p class="muted">Кролик растёт, когда ты учишься: уроки, игры и повторение — его любимая еда.</p>
          <div class="furs">${Object.keys(Bunny.FURS).map(f => `<button class="fur ${f === fur ? 'sel' : ''}" data-f="${f}">${Bunny.render(f, 0, 'happy', 100)}<small>${Bunny.FURS[f].name}</small></button>`).join('')}</div>
          <input id="pn" maxlength="14" placeholder="Имя питомца" value="Токки">
          <button class="btn primary big" id="adopt">🐰 Забрать домой</button>
        </div>`);
      $$('.fur').forEach(b => b.onclick = () => { fur = b.dataset.f; $$('.fur').forEach(x => x.classList.toggle('sel', x === b)); sound('tap'); });
      $('#adopt').onclick = () => {
        S.pet = { fur, name: $('#pn').value.trim() || 'Токки', food: 0, last: Date.now() }; save();
        unlock('pet'); confetti(); showPet();
      };
      return;
    }
    const p = S.pet, st = Bunny.stageOf(p.food), next = Bunny.STAGES[st + 1];
    const mood = petMood();
    shell(esc(p.name), showHome, `
      <div class="panel center pet-view">
        <div id="bun">${Bunny.render(p.fur, st, mood, 230)}</div>
        <h2>${esc(p.name)} <small class="muted">· ${Bunny.STAGES[st].name}</small></h2>
        <p>${mood === 'sad' ? '😢 Скучает! Давно не занимались вместе.' : mood === 'happy' ? '😊 Счастлив — сегодня ты уже занималась!' : 'Ждёт, когда ты начнёшь урок.'}</p>
        ${next ? `<div class="ch-prog wide"><i style="width:${(p.food - Bunny.STAGES[st].need) / (next.need - Bunny.STAGES[st].need) * 100}%"></i></div><p class="muted">До стадии «${next.name}»: ${next.need - p.food} 🥕</p>` : '<p>🌟 Твой кролик — настоящая звезда!</p>'}
        <p class="muted">🥕 Морковки: урок +2, повторение +2, концерт +5, задания дня +3</p>
        <div class="pet-say kor" id="psay"></div>
      </div>`);
    $('#bun').onclick = () => {
      const lines = [['안녕!', 'Привет!'], ['배고파요!', 'Я голодный!'], ['좋아해요!', 'Ты мне нравишься!'], ['화이팅!', 'Вперёд!'], ['토끼예요!', 'Я кролик!']];
      const [k, m] = rnd(lines);
      $('#psay').innerHTML = `${k} <small>${m}</small>`; say(k); burstAt($('#bun'), ['💕', '🥕', '✨']);
    };
  }

  /* ==================== Профиль ==================== */
  function showProfile() {
    const lvl = levelOf(S.xp);
    const acc = S.stats.answers ? Math.round(S.stats.correct / S.stats.answers * 100) : 0;
    shell('Профиль', showHome, `
      <div class="profile">
        <div class="pcard"><div class="big-lvl">${lvl}</div><div><h2>${esc(S.name)}</h2><div class="rank">${rankOf(lvl)}</div><small class="muted">${S.xp} XP · 🪙 ${S.coins}</small></div></div>
        <div class="stats">
          <div><b>${learnedLetters().length}</b><span>букв</span></div>
          <div><b>${learnedWords().length}</b><span>слов и фраз</span></div>
          <div><b>${acc}%</b><span>точность</span></div>
          <div><b>${S.stats.bestCombo}</b><span>лучшее комбо</span></div>
          <div><b>${S.streak.best}</b><span>рекорд серии</span></div>
          <div><b>${S.stats.rainBest}</b><span>звездопад</span></div>
        </div>
        <h3>Звания</h3><div class="ranks">${RANKS.map((r, i) => `<span class="${lvl > i ? 'got' : ''}">${r}</span>`).join('')}</div>
        <h3>Достижения</h3><div class="achs">${ACHIEVEMENTS.map(a => `<div class="ach ${S.achievements[a.id] ? 'got' : ''}"><span>${a.icon}</span><b>${a.title}</b><small>${a.desc}</small></div>`).join('')}</div>
        <h3>Настройки</h3>
        <div class="panel settings">
          <label><input type="checkbox" id="s-tr" ${S.settings.translit ? 'checked' : ''}> Показывать, как читается слово (русскими буквами)</label>
          <div class="rest-row"><span>Скорость корейского голоса</span><select id="s-rate">${[[0.6, 'Медленно'], [0.8, 'Спокойно'], [1, 'Как носители']].map(([v, t]) => `<option value="${v}" ${S.settings.rate == v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="rest-row"><span>Напоминать об отдыхе через</span><select id="s-rest">${[[15, '15 минут'], [25, '25 минут'], [40, '40 минут'], [0, 'Не напоминать']].map(([v, t]) => `<option value="${v}" ${S.settings.rest == v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="rest-row"><span>Корейский голос</span><span>${koVoice ? '✅ ' + esc(koVoice.name) : '🌐 встроенного нет, используется онлайн-голос (нужен интернет)'} <button class="btn ghost small" id="s-test">🔊 Проверить</button></span></div>
          ${koVoice ? '' : '<p class="muted small">Чтобы появился голос: на iPhone/Mac — Настройки → Универсальный доступ → Устный контент → Голоса → Корейский. На Android — Настройки → Синтез речи → Google → Установить голосовые данные → Корейский. На Windows — Параметры → Время и язык → Речь → Добавить голос «Корейский».</p>'}
          <div class="btnrow"><button class="btn ghost small" id="s-name">✏️ Сменить имя</button><button class="btn ghost small danger" id="s-reset">Сбросить прогресс</button></div>
        </div>
      </div>`);
    $('#s-tr').onchange = e => { S.settings.translit = e.target.checked; save(); };
    $('#s-rate').onchange = e => { S.settings.rate = +e.target.value; save(); say('안녕하세요'); };
    $('#s-rest').onchange = e => { S.settings.rest = +e.target.value; save(); };
    $('#s-test').onclick = () => { loadVoices(); say('안녕하세요! 반가워요'); };
    $('#s-name').onclick = () => { S.name = ''; save(); askName(); };
    $('#s-reset').onclick = () => modal('<h2>Сбросить весь прогресс?</h2><p>Все уроки, монеты и питомец пропадут.</p>', [
      { text: 'Отмена', primary: true }, { text: 'Да, сбросить', fn: () => { localStorage.removeItem(KEY); location.reload(); } }]);
  }

  /* ==================== Для родителей ==================== */
  function reportData() {
    const days = [];
    for (let i = 6; i >= 0; i--) { const k = dateKey(i), d = S.days[k] || { sec: 0, ans: 0, ok: 0 }; days.push({ k, d, label: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][new Date(Date.now() - i * DAY).getDay()] }); }
    const min = days.reduce((s, x) => s + x.d.sec, 0) / 60;
    const ans = days.reduce((s, x) => s + x.d.ans, 0), ok = days.reduce((s, x) => s + x.d.ok, 0);
    const weak = Object.keys(S.miss).filter(k => ITEMS[k]).sort((a, b) => S.miss[b] - S.miss[a]).slice(0, 6);
    const nodes = Object.keys(S.nodes).length, total = flatNodes().length;
    return { days, min: Math.round(min), ans, ok, weak, nodes, total, letters: learnedLetters().length, words: learnedWords().length };
  }
  function showParents() {
    const R = reportData();
    const maxS = Math.max(60, ...R.days.map(x => x.d.sec));
    const text = `K-Звезда — отчёт за неделю (${S.name})\n` +
      `Занятия: ${R.min} мин, активных дней: ${R.days.filter(x => x.d.sec > 30).length} из 7, серия: ${S.streak.n} дн.\n` +
      `Выучено: ${R.letters} букв из 32, ${R.words} слов и фраз. Сюжет: ${R.nodes}/${R.total} шагов.\n` +
      `Ответов за неделю: ${R.ans}, правильных: ${R.ans ? Math.round(R.ok / R.ans * 100) : 0}%.\n` +
      (R.weak.length ? `Трудные слова: ${R.weak.map(k => `${k} (${ITEMS[k].m})`).join(', ')}.` : '');
    shell('Для родителей', showHome, `
      <div class="panel">
        <h3>Неделя</h3>
        <div class="bars">${R.days.map(x => `<div class="bar"><i style="height:${Math.round(x.d.sec / maxS * 100)}%"></i><b>${Math.round(x.d.sec / 60)}</b><small>${x.label}</small></div>`).join('')}</div>
        <p class="muted center">минут в день</p>
        <div class="stats">
          <div><b>${R.min}</b><span>минут за неделю</span></div>
          <div><b>${R.letters}/32</b><span>букв хангыля</span></div>
          <div><b>${R.words}</b><span>слов и фраз</span></div>
          <div><b>${R.ans ? Math.round(R.ok / R.ans * 100) : 0}%</b><span>правильных ответов</span></div>
          <div><b>${R.nodes}/${R.total}</b><span>шагов сюжета</span></div>
          <div><b>${S.streak.n}</b><span>дней подряд</span></div>
        </div>
        ${R.weak.length ? `<h3>Трудные слова</h3><div class="wlist">${R.weak.map(k => `<div class="witem"><b class="kor">${k}</b><small>${ITEMS[k].r}</small><span>${ITEMS[k].m}</span><em>ошибок: ${S.miss[k]}</em></div>`).join('')}</div>` : ''}
        <h3>Советы</h3>
        <ul class="tips">
          <li>Лучше 10–15 минут каждый день, чем час раз в неделю. Кнопка «🔁 Повторить» сама подбирает слова, которые пора освежить.</li>
          <li>Попросите сестрёнку «научить» вас паре слов — объяснять другим лучший способ запомнить.</li>
          <li>Если на устройстве нет корейского голоса, его можно установить в настройках (подсказка в профиле).</li>
        </ul>
        <div class="btnrow"><button class="btn primary" id="share">📤 Отправить отчёт</button></div>
      </div>`);
    $('#share').onclick = () => {
      if (navigator.share) navigator.share({ text }).catch(() => { });
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('📋 Отчёт скопирован'));
      else modal(`<pre class="rep">${esc(text)}</pre>`);
    };
  }

  /* ==================== Время занятий и отдых ==================== */
  let lastAct = Date.now(), restAcc = 0;
  ['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, () => { lastAct = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - lastAct > 60000 || !S.name) return;
    dayLog().sec += 15; restAcc += 15; save();
    if (S.settings.rest && restAcc >= S.settings.rest * 60 && !$('.vn') && !$('.modal-bg')) { restAcc = 0; restBreak(); }
  }, 15000);
  function restBreak() {
    const tips = ['👀 Посмотри в окно вдаль — 20 секунд', '🙆 Потянись вверх, как на разминке перед танцем', '💧 Выпей воды', '💃 Станцуй под любимую песню', '😌 Закрой глаза и медленно подыши', '🔄 Покрути плечами вперёд и назад'];
    const ov = document.createElement('div'); ov.className = 'rest-ov';
    let left = 180;
    ov.innerHTML = `<div class="rest-box"><div class="rest-ico">🧋</div><h2>Время перерыва!</h2><p>Ты отлично позанималась. Глазам нужен отдых — тогда слова запомнятся лучше.</p>
      <div class="rest-time" id="rt">3:00</div><div class="rest-tip" id="rtip">${tips[0]}</div>
      <button class="btn primary big rest-go" id="rgo" disabled>Вернуться к урокам</button><button class="rest-skip" id="rskip">пропустить</button></div>`;
    document.body.appendChild(ov);
    hush();
    const t = setInterval(() => {
      left--; $('#rt', ov).textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (left % 20 === 0) $('#rtip', ov).textContent = rnd(tips);
      if (left <= 0) { clearInterval(t); $('#rgo', ov).disabled = false; $('#rt', ov).textContent = 'Готово!'; }
    }, 1000);
    const close = () => { clearInterval(t); ov.remove(); };
    $('#rgo', ov).onclick = close; $('#rskip', ov).onclick = close;
  }

  // доступ для модуля уровней (levels.js)
  window.KApp = { $, $$, rnd, shuffle, esc, get S() { return S; }, save, shell, say, sound, toast, burstAt, shake, confetti, modal, dialogue,
    addXP, addCoins, markActiveDay, dailyDone, feedPet, unlock, later, every, bigSplash, comboSplash, showHome, giveCard, hasVoice };

  /* ==================== Старт ==================== */
  applyTheme(); petals();
  if (window.Music) { Music.setEnabled(!!S.settings.music); Music.setVolume(.45); }
  showHome();
})();
