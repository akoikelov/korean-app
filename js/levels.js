/* Уровни: необычные уроки (трансформеры букв, слух снайпера, шифровки, имя хангылем,
   миссии по вывескам, детектив, вежливый радар, кафе, рынок, чаты) */
(function () {
  'use strict';
  const A = window.KApp, D = window.LevelData, H = window.Hangul;
  const { $, $$, rnd, shuffle, esc } = A;
  const CH = GameData.CHARACTERS;
  const S = () => A.S;

  /* ==================== общие кусочки ==================== */
  const steps = (n, i) => `<div class="steps">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>`;
  const stars = m => m === 0 ? 3 : m <= 2 ? 2 : 1;
  const readOf = w => w.split('').map(c => H.isSyl(c) ? H.readSyl(c) : c).join('');
  const sylOf = (j, v) => H.V.includes(j) ? H.compose('ㅇ', j) : H.compose(j, v || 'ㅏ');
  function feedback(ok, html, next, auto) {
    const el = $('#qfb'); if (!el) return;
    el.innerHTML = `<div class="fb ${ok ? 'good' : 'bad'}">${html}</div><button class="btn primary" id="qnext">Дальше →</button>`;
    let gone = false;
    const go = () => { if (gone) return; gone = true; next(); };
    $('#qnext').onclick = go;
    if (auto) A.later(go, auto);
  }
  function finish(ctx, mistakes, total) {
    if (ctx.exam) return ctx.done({ mistakes, total });
    const st = stars(mistakes);
    A.sound('win'); if (st === 3) A.confetti();
    A.modal(`<div class="stars-big">${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}</div><h2>${st === 3 ? '완벽해요! Идеально!' : st === 2 ? 'Отлично!' : 'Пройдено!'}</h2><p>Ошибок: ${mistakes}</p>`,
      [{ text: 'Готово ✓', primary: true, fn: () => ctx.done({ mistakes, total, stars: st }) }]);
  }
  const title = (ctx, t) => ctx.exam ? `🎓 Экзамен · ${t}` : t;
  function good(el) { A.sound('good'); if (el) A.burstAt(el); }
  function bad(el) { A.sound('bad'); if (el) A.shake(el); }

  /* ==================== 1. Буквы-трансформеры ==================== */
  function morph(ctx) {
    const qs = shuffle(D.MORPH).slice(0, ctx.rounds || 8);
    let i = 0, mis = 0;
    const draw = () => {
      if (i >= qs.length) return finish(ctx, mis, qs.length);
      const q = qs[i];
      const pool = shuffle(D.MORPH.map(x => x.b).concat(D.MORPH.map(x => x.a)).filter(x => x !== q.b && x !== q.a));
      const opts = shuffle([q.b, ...[...new Set(pool)].slice(0, 3)]);
      A.shell(title(ctx, 'Буквы-трансформеры'), ctx.back, `
        <div class="quiz">
          ${steps(qs.length, i)}
          <div class="qbox morph">
            <div class="mo-row"><span class="mo-a kor">${q.a}</span><span class="mo-arrow">✨➜</span><span class="mo-b kor" id="mob">?</span></div>
            <div class="q-m">${q.how}</div>
            <div class="q-hint">Получится звук <b>«${q.r}»</b>. Какая это буква?</div>
          </div>
          <div class="opts ko-opts">${opts.map(o => `<button class="opt" data-o="${o}"><span class="kor">${o}</span></button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      let done = false;
      $$('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true;
        const ok = b.dataset.o === q.b;
        $$('.opt').forEach(x => x.dataset.o === q.b && x.classList.add('right'));
        const mb = $('#mob'); mb.textContent = q.b; mb.classList.add('pop');
        A.say(sylOf(q.b));
        if (ok) good(b); else { mis++; b.classList.add('wrong'); bad($('.qbox')); }
        feedback(ok, `${q.a} ➜ <b class="kor">${q.b}</b> «${q.r}». ${q.tip}`, () => { i++; draw(); }, ok ? 2200 : 0);
      });
    };
    draw();
  }

  /* ==================== 2. Слух снайпера ==================== */
  function ear(ctx) {
    const sets = D.EAR[ctx.set || 'syl'];
    const n = ctx.rounds || 8;
    let i = 0, mis = 0;
    const draw = () => {
      if (i >= n) return finish(ctx, mis, n);
      const g = rnd(sets), t = rnd(g);
      A.shell(title(ctx, 'Слух снайпера'), ctx.back, `
        <div class="quiz">
          ${steps(n, i)}
          <div class="qbox sniper"><div class="scope" id="scope">🎯</div><div class="q-hint">Звуки почти одинаковые! Слушай внимательно: обычный, с выдохом или крепкий?</div>
            <div class="btnrow"><button class="btn ghost small" id="again">🔊 Ещё раз</button><button class="btn ghost small" id="slow">🐢 Медленно</button></div></div>
          <div class="opts ko-opts">${g.map(o => `<button class="opt" data-o="${o}"><span class="kor">${o}</span>${D.EAR_M[o] ? `<small>${D.EAR_M[o]}</small>` : `<small>${readOf(o)}</small>`}</button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      A.later(() => A.say(t), 350);
      $('#again').onclick = () => A.say(t);
      $('#slow').onclick = () => A.say(t, 0.6);
      $('#scope').onclick = () => A.say(t);
      let done = false;
      $$('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true;
        const ok = b.dataset.o === t;
        $$('.opt').forEach(x => x.dataset.o === t && x.classList.add('right'));
        if (ok) good(b); else { mis++; b.classList.add('wrong'); bad($('.qbox')); }
        feedback(ok, ok ? `В яблочко! 🎯 <b class="kor">${t}</b> [${readOf(t)}]` : `Это было <b class="kor">${t}</b> [${readOf(t)}]. Нажимай на варианты, чтобы сравнить звуки.`, () => { i++; draw(); }, ok ? 1400 : 0);
        if (!ok) $$('.opt').forEach(x => x.onclick = () => A.say(x.dataset.o));
      });
    };
    draw();
  }

  /* ==================== 3. Шифровка ==================== */
  function decode(ctx) {
    const set = D.LOAN[ctx.set || 0];
    const qs = shuffle(set).slice(0, ctx.rounds || 8);
    let i = 0, mis = 0, hints = 0;
    const draw = () => {
      if (i >= qs.length) { if (!ctx.exam && !hints) A.toast('🕵️ Ни одной подсказки — настоящий взломщик!'); return finish(ctx, mis, qs.length); }
      const q = qs[i];
      const opts = shuffle([q, ...shuffle(set.filter(x => x !== q)).slice(0, 3)]);
      A.shell(title(ctx, ctx.set ? 'Konglish-магазин' : 'Шифровка от Мины'), ctx.back, `
        <div class="quiz">
          ${steps(qs.length, i)}
          <div class="qbox letter-env">
            <div class="env">✉️ <small>${ctx.set ? 'Ценник в магазине' : 'Секретное послание'}</small></div>
            <div class="code kor">${q.k.split('').map((c, k) => `<button class="cs" data-k="${k}">${c}<small></small></button>`).join('')}</div>
            <div class="q-hint">Прочитай по кубикам — это слово ты точно знаешь! Нажми на кубик, если нужна подсказка.</div>
          </div>
          <div class="opts">${opts.map(o => `<button class="opt" data-o="${o.k}"><span class="oe">${o.e}</span>${o.m}</button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      $$('.cs').forEach(b => b.onclick = () => {
        const c = b.textContent[0]; b.querySelector('small').textContent = H.readSyl(c); b.classList.add('peek'); hints++; A.say(c);
      });
      let done = false;
      $$('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true;
        const ok = b.dataset.o === q.k;
        $$('.opt').forEach(x => x.dataset.o === q.k && x.classList.add('right'));
        $$('.cs').forEach(x => { x.querySelector('small').textContent = H.readSyl(x.textContent[0]); });
        A.say(q.k);
        if (ok) good(b); else { mis++; b.classList.add('wrong'); bad($('.qbox')); }
        feedback(ok, `<b class="kor">${q.k}</b> [${readOf(q.k)}] — ${q.e} ${q.m}`, () => { i++; draw(); }, ok ? 1800 : 0);
      });
    };
    draw();
  }

  /* ==================== 4. Моё имя по-корейски ==================== */
  const RC = { б: 'ㅂ', в: 'ㅂ', г: 'ㄱ', д: 'ㄷ', ж: 'ㅈ', з: 'ㅈ', к: 'ㅋ', л: 'ㄹ', м: 'ㅁ', н: 'ㄴ', п: 'ㅍ', р: 'ㄹ', с: 'ㅅ', т: 'ㅌ', ф: 'ㅍ', х: 'ㅎ', ц: 'ㅊ', ч: 'ㅊ', ш: 'ㅅ', щ: 'ㅅ', к2: 'ㅋ' };
  const RV = { а: 'ㅏ', о: 'ㅗ', у: 'ㅜ', ы: 'ㅡ', и: 'ㅣ', э: 'ㅔ', е: 'ㅔ', я: 'ㅑ', ё: 'ㅛ', ю: 'ㅠ' };
  const RI = { а: 'ㅏ', о: 'ㅗ', у: 'ㅜ', и: 'ㅣ', э: 'ㅔ', е: 'ㅖ', я: 'ㅑ', ё: 'ㅛ', ю: 'ㅠ', ы: 'ㅡ' };
  const LAT = { a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'дж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'й', z: 'з' };
  function ruToHangul(name) {
    let s = name.toLowerCase().replace(/[a-z]/g, c => LAT[c]).replace(/[^а-яё]/g, '');
    s = s.replace(/([аоуыиэеяёю])\1+/g, '$1').replace(/ъ/g, 'ь').replace(/ь(?![еёюяи])/g, '');
    const isV = c => !!RV[c];
    const out = []; // {l, v, t}
    let i = 0;
    const coda = () => { // согласная в конце слога
      const c = s[i], n = s[i + 1];
      if (!c || isV(c) || (n && (isV(n) || n === 'ь'))) return;
      const last = out[out.length - 1];
      if (!last || last.t) return;
      if (c === 'н') { last.t = 'ㄴ'; i++; } else if (c === 'м') { last.t = 'ㅁ'; i++; } else if (c === 'л') { last.t = 'ㄹ'; i++; }
    };
    while (i < s.length) {
      const c = s[i];
      if (c === 'ь') { i++; continue; }
      if (c === 'й') { out.push({ l: 'ㅇ', v: 'ㅣ', t: '' }); i++; coda(); continue; }
      if (isV(c)) {
        const soft = i === 0 || isV(s[i - 1]) || s[i - 1] === 'ь' || s[i - 1] === 'й';
        out.push({ l: 'ㅇ', v: soft ? RI[c] : RV[c], t: '' }); i++; coda(); continue;
      }
      const L = RC[c] || 'ㅇ';
      const n = s[i + 1], j = i + 1;
      const last0 = out[out.length - 1];
      if (n === 'ь') { // Дарья → 다리야, Наталья → 나탈리야
        if (c === 'л' && last0 && !last0.t) last0.t = 'ㄹ';
        out.push({ l: L, v: 'ㅣ', t: '' }); i += 2; continue;
      }
      if (n && isV(n)) {
        let v = RV[n];
        if ('шщ'.includes(c) && 'аоуэе'.includes(n)) v = { а: 'ㅑ', о: 'ㅛ', у: 'ㅠ', э: 'ㅖ', е: 'ㅖ' }[n];
        // «л» между гласными удваивается: Алина → 알리나
        const last = out[out.length - 1];
        if (c === 'л' && last && !last.t && last.l) last.t = 'ㄹ';
        out.push({ l: L, v, t: '' }); i = j + 1; coda(); continue;
      }
      out.push({ l: L, v: 'шщжчц'.includes(c) ? 'ㅣ' : 'ㅡ', t: '' }); i++;
    }
    return out.map(x => H.compose(x.l, x.v, x.t)).join('');
  }
  function myname(ctx) {
    let name = S().name || '';
    const ask = () => {
      A.shell('Моё имя по-корейски', ctx.back, `
        <div class="quiz">
          <div class="qbox"><div class="q-m">🪪 Как пишется твоё имя хангылем?</div>
          <div class="q-hint">Корейцы записывают иностранные имена по звучанию — кубиками. Давай попробуем!</div>
          <input id="nmi" class="big-input" maxlength="16" value="${esc(name)}"></div>
          <div class="btnrow"><button class="btn primary big" id="go">✨ Превратить</button></div>
        </div>`, 'focus');
      $('#go').onclick = () => { name = $('#nmi').value.trim() || name; const ko = ruToHangul(name); if (!ko) { A.toast('Напиши имя русскими буквами'); return; } reveal(ko); };
    };
    const reveal = ko => {
      A.shell('Моё имя по-корейски', ctx.back, `
        <div class="quiz">
          <div class="qbox"><div class="q-hint">${esc(name)} по-корейски:</div>
            <div class="code kor big">${ko.split('').map(c => `<button class="cs peek" data-c="${c}">${c}<small>${H.readSyl(c)}</small></button>`).join('')}</div>
            <div class="q-hint">Нажми на кубик — услышишь его. А теперь собери имя сама!</div></div>
          <div class="btnrow"><button class="btn primary big" id="build">🧩 Собрать из кубиков</button></div>
        </div>`, 'focus');
      A.later(() => A.say(ko), 400);
      $$('.cs').forEach(b => b.onclick = () => A.say(b.dataset.c));
      $('#build').onclick = () => build(ko);
    };
    const build = ko => {
      const parts = ko.split(''), extra = shuffle('가나다라마바사아자하'.split('').filter(c => !parts.includes(c))).slice(0, 2);
      const tiles = shuffle(parts.concat(extra)); const placed = [];
      A.shell('Собери своё имя', ctx.back, `
        <div class="tiles-game">
          <div class="qbox"><div class="q-m">${esc(name)}</div><div class="q-hint">Собери своё имя по-корейски</div></div>
          <div class="slots" id="slots"></div>
          <div class="tiles">${tiles.map((t, k) => `<button class="tile kor" data-k="${k}">${t}</button>`).join('')}</div>
          <div class="btnrow"><button class="btn ghost" id="undo">⌫ Стереть</button></div>
        </div>`, 'focus');
      const ds = () => { $('#slots').innerHTML = parts.map((_, k) => `<span class="slot kor ${placed[k] != null ? 'fill' : ''}">${placed[k] != null ? tiles[placed[k]] : ''}</span>`).join(''); $$('.tile').forEach(b => b.disabled = placed.includes(+b.dataset.k)); };
      ds();
      $('#undo').onclick = () => { placed.pop(); ds(); };
      $$('.tile').forEach(b => b.onclick = () => {
        if (placed.length >= parts.length) return;
        placed.push(+b.dataset.k); A.say(tiles[+b.dataset.k]); ds();
        if (placed.length === parts.length) {
          if (placed.map(k => tiles[k]).join('') === ko) {
            good($('#slots')); A.confetti();
            S().koName = ko; A.save(); A.unlock('myname');
            A.later(() => A.modal(`<div class="name-badge"><small>이름 · ИМЯ</small><b class="kor">${ko}</b><span>${esc(name)}</span></div>
              <h2>Это твоё корейское имя!</h2><p class="muted">Теперь главный экран будет здороваться с тобой так: 안녕, ${ko}!</p>
              <p class="muted small">Попробуй ещё: имя мамы, папы, лучшей подруги…</p>`,
              [{ text: '✏️ Ещё имя', fn: () => { name = ''; ask(); } }, { text: 'Готово ✓', primary: true, fn: () => ctx.done({ mistakes: 0, stars: 3 }) }]), 700);
          } else { bad($('#slots')); A.later(() => { placed.length = 0; ds(); }, 700); }
        }
      });
    };
    ask();
  }

  /* ==================== 5. Миссии по вывескам ==================== */
  function signSvg(sg) {
    return `<div class="sign" style="--sc:${sg.c}"><span class="kor">${sg.k}</span><i></i></div>`;
  }
  function signs(ctx) {
    const qs = shuffle(D.SIGNS).slice(0, ctx.rounds || 8);
    let i = 0, mis = 0;
    const draw = () => {
      if (i >= qs.length) return finish(ctx, mis, qs.length);
      const q = qs[i];
      const street = shuffle([q, ...shuffle(D.SIGNS.filter(x => x !== q)).slice(0, 3)]);
      A.shell(title(ctx, 'Миссии в Сеуле'), ctx.back, `
        <div class="quiz wide">
          ${steps(qs.length, i)}
          <div class="qbox"><div class="mission">📍 Миссия</div><div class="q-m">${q.need}</div><div class="q-hint">Куда идти? Выбери вывеску на улице!</div></div>
          <div class="street">${street.map(sg => `<button class="shop-front" data-k="${sg.k}">${signSvg(sg)}<div class="door">🚪</div></button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      let done = false;
      $$('.shop-front').forEach(b => b.onclick = () => {
        if (done) return; done = true;
        const ok = b.dataset.k === q.k;
        $$('.shop-front').forEach(x => { const sg = D.SIGNS.find(y => y.k === x.dataset.k); x.querySelector('.door').textContent = sg.e; x.querySelector('.sign i').textContent = sg.m; if (sg === q) x.classList.add('right'); });
        A.say(q.k);
        if (ok) good(b); else { mis++; b.classList.add('wrong'); bad($('.street')); }
        feedback(ok, `<b class="kor">${q.k}</b> [${readOf(q.k)}] — ${q.m} ${q.e}`, () => { i++; draw(); }, ok ? 1800 : 0);
      });
    };
    draw();
  }

  /* ==================== 6. Детектив ==================== */
  function suspectSvg(p) {
    return `<svg viewBox="0 0 100 130" width="100%" height="100%">
      <rect x="26" y="62" width="48" height="56" rx="16" fill="${p.shirt[1]}" stroke="#0005" stroke-width="2"/>
      <circle cx="50" cy="44" r="19" fill="#ffe3d3"/>
      <circle cx="43" cy="46" r="2.6" fill="#2a1d33"/><circle cx="57" cy="46" r="2.6" fill="#2a1d33"/>
      <path d="M44 54 q6 5 12 0" stroke="#a0405a" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M29 38 Q50 6 71 38 Z" fill="${p.hat[1]}" stroke="#0005" stroke-width="2"/><rect x="24" y="35" width="52" height="7" rx="3.5" fill="${p.hat[1]}" stroke="#0005" stroke-width="2"/>
      <text x="78" y="112" font-size="26" text-anchor="middle">${p.item[1]}</text>
    </svg>`;
  }
  function detective(ctx) {
    const n = ctx.rounds || 6;
    let i = 0, mis = 0;
    const key = p => p.hat[0] + p.shirt[0] + p.item[0];
    const draw = () => {
      if (i >= n) return finish(ctx, mis, n);
      const mk = () => ({ hat: rnd(D.D_COLORS), shirt: rnd(D.D_COLORS), item: rnd(D.D_ITEMS) });
      const t = mk(); const crowd = [t]; let guard = 0;
      while (crowd.length < 4 && guard++ < 200) {
        // подозреваемые похожи на цель: меняем 1–2 приметы
        const p = { hat: t.hat, shirt: t.shirt, item: t.item };
        const ch = shuffle(['hat', 'shirt', 'item']).slice(0, Math.random() < .6 ? 1 : 2);
        ch.forEach(k => p[k] = k === 'item' ? rnd(D.D_ITEMS) : rnd(D.D_COLORS));
        if (!crowd.some(x => key(x) === key(p))) crowd.push(p);
      }
      const people = shuffle(crowd);
      const desc = `${t.hat[0]} 모자, ${t.shirt[0]} 옷, ${t.item[0]}`;
      const audioOnly = !ctx.exam && i >= 3;
      A.shell(title(ctx, 'Детектив Сеула'), ctx.back, `
        <div class="quiz wide">
          ${steps(n, i)}
          <div class="qbox"><div class="mission">🕵️ Ориентировка от Джуна</div>
            <div class="q-ko kor desc ${audioOnly ? 'blur' : ''}" id="desc">${desc}</div>
            <div class="q-hint">${audioOnly ? 'Только на слух! Текст размыт — нажми на него, если совсем трудно.' : 'Найди в толпе помощника Тишины по приметам'}: 모자 — шапка, 옷 — одежда</div>
            <button class="btn ghost small" id="again">🔊 Послушать</button></div>
          <div class="crowd">${people.map((p, k) => `<button class="suspect" data-k="${k}">${suspectSvg(p)}</button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      A.later(() => A.say(desc), 350);
      $('#again').onclick = () => A.say(desc);
      $('#desc').onclick = () => $('#desc').classList.remove('blur');
      let done = false;
      $$('.suspect').forEach(b => b.onclick = () => {
        if (done) return; done = true;
        const p = people[+b.dataset.k], ok = p === t;
        $$('.suspect').forEach(x => people[+x.dataset.k] === t && x.classList.add('right'));
        $('#desc').classList.remove('blur');
        if (ok) { good(b); A.bigSplash('ПОЙМАН!'); } else { mis++; b.classList.add('wrong'); bad($('.crowd')); }
        feedback(ok, `<b class="kor">${desc}</b><br>${t.hat[2]} шапка, ${t.shirt[2]} одежда, ${t.item[2]} ${t.item[1]}`, () => { i++; draw(); }, ok ? 2200 : 0);
      });
    };
    draw();
  }

  /* ==================== 7. Вежливый радар ==================== */
  function polite(ctx) {
    const learn = () => {
      A.shell('Вежливый радар', ctx.back, `
        <div class="learn">
          <div class="mentor"><div class="m-ava" style="--c:#ffb347">${Avatar.render('sun', { size: 110 })}</div><div class="m-body"><div class="m-name" style="--c:#ffb347">Бабушка Сун</div>
          <div class="bubble">В Корее одно и то же можно сказать по-разному: другу — просто, взрослому — вежливо. Послушай новые фразы, а потом проверим твой «вежливый радар»!</div></div></div>
          <div class="wlist">${D.POLITE_LEARN.map(x => `<button class="witem" data-k="${x.k}"><span class="we">${x.e}</span><b class="kor">${x.k}</b><small>${x.r}</small><span>${x.m}</span></button>`).join('')}</div>
          <div class="btnrow"><button class="btn primary big" id="go">📡 Включить радар</button></div>
        </div>`, 'focus');
      $$('.witem').forEach(b => b.onclick = () => A.say(b.dataset.k));
      $('#go').onclick = play;
    };
    const qs = shuffle(D.POLITE).slice(0, ctx.rounds || 8);
    let i = 0, mis = 0;
    const play = () => {
      if (i >= qs.length) return finish(ctx, mis, qs.length);
      const q = qs[i];
      const opts = shuffle([q.a, ...shuffle(D.POLITE_ALL.filter(x => x !== q.a)).slice(0, 3)]);
      A.shell(title(ctx, 'Вежливый радар'), ctx.back, `
        <div class="quiz">
          ${steps(qs.length, i)}
          <div class="qbox"><div class="scene-emo">${q.e}</div><div class="q-m">${q.s}</div><div class="q-hint">Что ты скажешь?</div></div>
          <div class="opts ko-opts small-ko">${opts.map(o => `<button class="opt" data-o="${o}"><span class="kor">${o}</span></button>`).join('')}</div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      let done = false;
      $$('.opt').forEach(b => b.onclick = () => {
        if (done) return; done = true;
        const ok = b.dataset.o === q.a;
        $$('.opt').forEach(x => x.dataset.o === q.a && x.classList.add('right'));
        A.say(q.a);
        if (ok) good(b); else { mis++; b.classList.add('wrong'); bad($('.qbox')); }
        feedback(ok, `${ok ? '📡 Радар не подвёл! ' : ''}${q.why}`, () => { i++; play(); }, 0);
      });
    };
    ctx.exam ? play() : learn();
  }

  /* ==================== 8. Кафе бабушки Сун ==================== */
  function order(ctx) {
    const n = ctx.rounds || 5;
    let i = 0, mis = 0;
    const intro = () => {
      A.shell('Заказы в кафе', ctx.back, `
        <div class="learn"><div class="qbox"><div class="q-m">🍱 Как считать еду</div>
          <div class="q-hint">Когда заказывают, после еды говорят число + <b class="kor">개</b> («штука»):</div>
          <div class="wlist">${D.COUNT.map(([c, k]) => `<button class="witem" data-k="${c}"><b class="kor">${c}</b><small>${readOf(c)}</small><span>${k} шт.</span></button>`).join('')}
          <button class="witem" data-k="주세요"><b class="kor">주세요</b><small>чусэё</small><span>пожалуйста (дайте)</span></button></div>
          <div class="q-hint">Посетитель скажет, например: <b class="kor">김밥 두 개 주세요</b> — «два кимбапа, пожалуйста». Собери поднос!</div></div>
          <div class="btnrow"><button class="btn primary big" id="go">👵 Встать за прилавок</button></div></div>`, 'focus');
      $$('.witem').forEach(b => b.onclick = () => A.say(b.dataset.k));
      $('#go').onclick = draw;
    };
    const draw = () => {
      if (i >= n) return finish(ctx, mis, n);
      const kinds = i < 2 && !ctx.exam ? 1 : 2;
      const items = shuffle(D.MENU).slice(0, kinds).map(m => [m, rnd(D.COUNT)]);
      const parts = items.map(([m, c]) => m[0] + ' ' + c[0]);
      const text = parts.join(', ') + ' 주세요';
      const who = rnd(['mina', 'jun', 'yuna', 'hara']);
      const hide = !ctx.exam && i >= 3;
      const tray = {};
      A.shell(title(ctx, 'Кафе бабушки Сун'), ctx.back, `
        <div class="quiz wide">
          ${steps(n, i)}
          <div class="cafe">
            <div class="guest"><div class="m-ava" style="--c:${CH[who].color}">${Avatar.render(who, { size: 90 })}</div>
              <div class="bubble"><span class="kor ${hide ? 'blur' : ''}" id="ord">${text}</span> <button class="btn ghost small" id="again">🔊</button></div></div>
            <div class="menu">${D.MENU.map(m => `<button class="mitem" data-k="${m[0]}"><i>${m[1]}</i><b class="kor">${m[0]}</b></button>`).join('')}</div>
            <div class="tray" id="tray"><small>Поднос пуст — нажимай на блюда</small></div>
            <div class="btnrow"><button class="btn ghost" id="clr">🧹 Убрать всё</button><button class="btn primary big" id="serve">🛎️ Подать</button></div>
          </div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      const drawTray = () => {
        const ks = Object.keys(tray).filter(k => tray[k]);
        $('#tray').innerHTML = ks.length ? ks.map(k => { const m = D.MENU.find(x => x[0] === k); return `<span class="ti">${m[1].repeat(tray[k])}<small class="kor">${k} ×${tray[k]}</small></span>`; }).join('') : '<small>Поднос пуст — нажимай на блюда</small>';
      };
      A.later(() => A.say(text), 400);
      $('#again').onclick = () => A.say(text);
      $('#ord').onclick = () => $('#ord').classList.remove('blur');
      $$('.mitem').forEach(b => b.onclick = () => { A.sound('tap'); tray[b.dataset.k] = Math.min(5, (tray[b.dataset.k] || 0) + 1); drawTray(); });
      $('#clr').onclick = () => { Object.keys(tray).forEach(k => delete tray[k]); drawTray(); };
      let done = false;
      $('#serve').onclick = () => {
        if (done) return; done = true;
        const want = {}; items.forEach(([m, c]) => want[m[0]] = c[1]);
        const ok = Object.keys(want).every(k => tray[k] === want[k]) && Object.keys(tray).every(k => !tray[k] || want[k]);
        $('#ord').classList.remove('blur');
        if (ok) { good($('#tray')); A.addCoins(2); } else { mis++; bad($('#tray')); }
        feedback(ok, ok ? `${rnd(['감사합니다! — Спасибо!', '맛있겠다! — Выглядит вкусно!', '최고! — Лучше всех!'])} +2 🪙` : `Заказ был: <b class="kor">${text}</b><br>${items.map(([m, c]) => `${m[1]} ${m[2]} × ${c[1]}`).join(', ')}`, () => { i++; draw(); }, ok ? 1600 : 0);
      };
    };
    ctx.exam ? draw() : intro();
  }

  /* ==================== 9. Рынок ==================== */
  function market(ctx) {
    const n = ctx.rounds || 6;
    let i = 0, mis = 0;
    const intro = () => {
      A.shell('Рынок: плати вонами', ctx.back, `
        <div class="learn"><div class="qbox"><div class="q-m">💴 Корейские деньги — воны (원)</div>
          <div class="wlist">
            <button class="witem" data-k="오백 원"><b class="kor">오백 원</b><small>обэк вон</small><span>500 (백 = 100)</span></button>
            <button class="witem" data-k="천 원"><b class="kor">천 원</b><small>чхон вон</small><span>1000 (천 = 1000)</span></button>
            <button class="witem" data-k="삼천 원"><b class="kor">삼천 원</b><small>самчхон вон</small><span>3000 = 3 × 1000</span></button>
            <button class="witem" data-k="사천오백 원"><b class="kor">사천오백 원</b><small>сачхон обэк вон</small><span>4500</span></button></div>
          <div class="q-hint">Продавец назовёт цену — отсчитай купюры по 1000 и монетки по 500. Сдачи нет, плати точно!</div></div>
          <div class="btnrow"><button class="btn primary big" id="go">🛍️ На рынок!</button></div></div>`, 'focus');
      $$('.witem').forEach(b => b.onclick = () => A.say(b.dataset.k));
      $('#go').onclick = draw;
    };
    const draw = () => {
      if (i >= n) return finish(ctx, mis, n);
      const won = (1 + Math.floor(Math.random() * 18)) * 500;
      const text = D.priceKo(won);
      const g = rnd(D.GOODS);
      const hide = ctx.exam || i >= 2;
      let paid = 0, bills = [];
      A.shell(title(ctx, 'Рынок'), ctx.back, `
        <div class="quiz">
          ${steps(n, i)}
          <div class="qbox"><div class="scene-emo">${g[0]}</div><div class="q-hint">«${g[1]}» стоит…</div>
            <div class="q-ko kor price ${hide ? 'blur' : ''}" id="pr">${text}</div><button class="btn ghost small" id="again">🔊 Сколько?</button></div>
          <div class="counter" id="counter"><small>Положи деньги сюда</small></div>
          <div class="wallet"><button class="money bill" data-v="1000">1000 원</button><button class="money coin" data-v="500">500</button></div>
          <div class="btnrow"><button class="btn ghost" id="back1">↩ Забрать</button><button class="btn primary big" id="pay">💳 Оплатить</button></div>
          <div class="qfb" id="qfb"></div>
        </div>`, 'focus');
      const dc = () => { $('#counter').innerHTML = bills.length ? bills.map(v => `<span class="money ${v === 1000 ? 'bill' : 'coin'} mini">${v === 1000 ? '1000' : '500'}</span>`).join('') + `<b>${paid} 원</b>` : '<small>Положи деньги сюда</small>'; };
      A.later(() => A.say(text), 400);
      $('#again').onclick = () => A.say(text);
      $('#pr').onclick = () => $('#pr').classList.remove('blur');
      $$('.wallet .money').forEach(b => b.onclick = () => { A.sound('coin'); const v = +b.dataset.v; bills.push(v); paid += v; dc(); });
      $('#back1').onclick = () => { const v = bills.pop(); if (v) { paid -= v; dc(); } };
      let done = false;
      $('#pay').onclick = () => {
        if (done || !paid) return; done = true;
        const ok = paid === won;
        $('#pr').classList.remove('blur');
        if (ok) good($('#counter')); else { mis++; bad($('#counter')); }
        feedback(ok, ok ? `감사합니다! Ровно <b>${won} 원</b>.` : `Нужно было <b class="kor">${text}</b> = ${won} 원, а ты дала ${paid} 원.`, () => { i++; draw(); }, ok ? 1600 : 0);
      };
    };
    ctx.exam ? draw() : intro();
  }

  /* ==================== 10. Чат ==================== */
  function chat(ctx) {
    const C = D.CHATS[ctx.chat || 0], who = C.who, c = CH[who];
    let i = 0, mis = 0, peeks = 0;
    A.shell(title(ctx, C.title), ctx.back, `
      <div class="phone" style="--c:${c.color}">
        <div class="ph-top"><div class="ph-ava">${Avatar.render(who, { size: 40 })}</div><b>${c.name}</b><small>в сети</small></div>
        <div class="ph-msgs" id="msgs"></div>
        <div class="ph-opts" id="popts"></div>
      </div>
      <p class="center muted small">Нажми на сообщение, чтобы увидеть перевод. Чем меньше подсказок — тем круче!</p>`, 'focus');
    const box = $('#msgs');
    const add = (html, me, ru, ko) => {
      const m = document.createElement('div'); m.className = 'msg ' + (me ? 'me' : 'them');
      m.innerHTML = `<span class="kor">${html}</span>${ru ? `<small class="tr">${ru}</small>` : ''}`;
      if (!me && ru) m.onclick = () => { if (!m.classList.contains('show')) { m.classList.add('show'); peeks++; } if (ko) A.say(ko); };
      box.appendChild(m); box.scrollTop = box.scrollHeight;
      return m;
    };
    const typing = cb => { const t = add('<i class="dots"><b></b><b></b><b></b></i>', false); A.later(() => { t.remove(); cb(); }, 900); };
    const step = () => {
      if (i >= C.lines.length) {
        typing(() => { add(C.end, false, C.endRu, C.end); A.sound('ach'); A.later(() => finish(ctx, mis, C.lines.length), 1500); });
        return;
      }
      const L = C.lines[i];
      typing(() => {
        add(L.ko, false, L.ru, L.ko); A.sound('flip'); A.say(L.ko);
        const opts = shuffle(L.opts.map((o, k) => ({ ko: o[0], ru: o[1], ok: k === 0 })));
        $('#popts').innerHTML = opts.map((o, k) => `<button class="popt" data-k="${k}"><span class="kor">${o.ko}</span></button>`).join('');
        let tried = false;
        $$('.popt').forEach(b => b.onclick = () => {
          const o = opts[+b.dataset.k];
          A.say(o.ko);
          if (o.ok) {
            $('#popts').innerHTML = '';
            add(o.ko, true); A.sound('good');
            i++; A.later(step, 600);
          } else {
            if (!tried) { mis++; tried = true; }
            b.disabled = true; A.sound('bad');
            const sent = add(o.ko, true); sent.classList.add('oops');
            A.later(() => typing(() => add(rnd(D.CHAT_LOL), false, `Она не поняла 😅 («${o.ru}»). Попробуй другой ответ!`.replace('Она', c.name), null)), 400);
          }
        });
      });
    };
    step();
  }

  /* ==================== экзамен ==================== */
  const ENGINES = { morph, ear, decode, myname, signs, detective, polite, order, market, chat };
  function exam(ctx, lesson, level) {
    const parts = lesson.parts.map(p => { const [t, a] = p.split(':'); return { t, a }; });
    let k = 0, mis = 0, total = 0;
    const next = () => {
      if (k >= parts.length) return result();
      const p = parts[k++];
      const sub = { exam: true, back: ctx.back, rounds: p.t === 'chat' ? undefined : 3, done: r => { mis += r.mistakes; total += r.total; next(); } };
      if (p.t === 'ear') sub.set = p.a; else if (p.t === 'decode') sub.set = +p.a; else if (p.t === 'chat') sub.chat = +p.a;
      A.toast(`🎓 Часть ${k} из ${parts.length} · ошибок: ${mis}`);
      ENGINES[p.t](sub);
    };
    const limit = Math.max(3, Math.round(parts.length * 1.2));
    const result = () => {
      const ok = mis <= limit;
      if (ok) {
        A.sound('win'); A.confetti(); A.bigSplash('합격!');
        A.later(() => A.modal(`<div class="diploma" style="--c:${level.color}">
            <small class="kor">수료증</small><b>Диплом</b>
            <p>${esc(S().koName || S().name)} успешно прошла</p><h3>Уровень ${LV().indexOf(level) + 1} · ${level.title}</h3>
            <p class="muted">Ошибок: ${mis} из ${total}</p><div class="stamp kor">합격</div></div>`,
          [{ text: 'Ура! ✓', primary: true, fn: () => { A.say('합격'); ctx.done({ mistakes: mis, stars: stars(Math.max(0, mis - 1)), exam: true }); } }]), 1200);
      } else {
        A.sound('lose');
        A.modal(`<div class="stars-big">📚</div><h2>Почти!</h2><p>Ошибок: ${mis}, а можно не больше ${limit}.</p><p class="muted">Повтори уроки уровня и попробуй снова — у тебя получится!</p>`,
          [{ text: 'Назад', fn: ctx.back }, { text: '↻ Ещё раз', primary: true, fn: () => exam(ctx, lesson, level) }]);
      }
    };
    A.modal(`<div class="stars-big">🎓</div><h2>Экзамен: ${level.title}</h2><p>${parts.length} части подряд. Можно ошибиться не больше ${limit} раз.</p>`,
      [{ text: 'Начать!', primary: true, fn: next }]);
  }

  /* ==================== экран уровней ==================== */
  const LV = () => D.LEVELS;
  const done = id => !!(S().lv && S().lv[id]);
  const levelOpen = li => li === 0 || done(LV()[li - 1].lessons.slice(-1)[0].id);
  const lessonOpen = (li, k) => levelOpen(li) && (k === 0 || done(LV()[li].lessons[k - 1].id) || done(LV()[li].lessons[k].id));
  function show() {
    S().lv = S().lv || {};
    A.shell('🏆 Уровни', A.showHome, `
      <p class="center muted">Каждый уровень — новые необычные задания. Сдай экзамен, получи диплом и открой следующий!</p>
      <div class="levels">${LV().map((L, li) => {
        const open = levelOpen(li), got = L.lessons.filter(x => done(x.id)).length;
        return `<section class="level ${open ? '' : 'locked'}" style="--c:${L.color}">
          <div class="lv-head"><div class="lv-num">${li + 1}</div><div class="lv-ico">${L.icon}</div>
            <div><h2>${L.title}</h2><p>${L.desc}</p><div class="ch-prog"><i style="width:${got / L.lessons.length * 100}%"></i></div></div>
            ${open ? (done(L.lessons.slice(-1)[0].id) ? '<div class="lv-badge">🎓</div>' : `<small class="muted">${got}/${L.lessons.length}</small>`) : '<div class="lock">🔒</div>'}</div>
          <div class="path">${L.lessons.map((x, k) => {
            const d = done(x.id), o = lessonOpen(li, k);
            return `${k ? '<i class="link"></i>' : ''}<button class="node ${d ? 'done' : ''} ${o && !d ? 'open' : ''} ${o ? '' : 'locked'} ${x.type === 'exam' ? 'battle' : ''}" data-l="${li}" data-k="${k}">
              ${d ? '<span class="ok">✓</span>' : ''}<span class="ni">${x.icon}</span><span class="nl">${x.title}</span></button>`;
          }).join('')}</div></section>`;
      }).join('')}</div>`);
    $$('.levels .node').forEach(b => b.onclick = () => {
      const li = +b.dataset.l, k = +b.dataset.k;
      if (!lessonOpen(li, k)) { A.toast(levelOpen(li) ? '🔒 Сначала пройди предыдущий урок' : '🔒 Сначала сдай экзамен прошлого уровня'); return; }
      open(li, k);
    });
    const cur = $('.levels .node.open'); if (cur) cur.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function open(li, k) {
    const L = LV()[li], x = L.lessons[k];
    const s = S(); s.lvIntro = s.lvIntro || {};
    const back = show;
    const fin = res => {
      const first = !done(x.id);
      s.lv[x.id] = Math.max(s.lv[x.id] || 0, res.stars || 1); A.save();
      A.addXP(first ? (x.type === 'exam' ? 80 : 30) : 10, x.title);
      A.feedPet(x.type === 'exam' ? 5 : 2); A.markActiveDay(); A.dailyDone('story');
      if (x.type === 'exam' && first) { A.unlock('lvl' + (li + 1)); A.later(() => A.giveCard(), 1200); }
      show();
    };
    const run = () => {
      const ctx = { back, done: fin, set: x.set, chat: x.chat };
      if (x.type === 'exam') exam(ctx, x, L); else ENGINES[x.type](ctx);
    };
    if (!s.lvIntro[L.id]) { s.lvIntro[L.id] = 1; A.save(); A.dialogue(L.intro, run); } else run();
  }

  window.Levels = { show, ruToHangul };
})();
