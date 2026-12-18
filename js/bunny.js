/* Питомец-кролик Токки (토끼): SVG для 5 стадий и 4 окрасов */
(function (global) {
  'use strict';
  const FURS = {
    white: { name: 'Снежный', main: '#ffffff', dark: '#d9d2ee', inner: '#ffc2dc', eye: '#3a2150' },
    pink: { name: 'Клубничный', main: '#ffd1e6', dark: '#f39cc4', inner: '#ff8fc4', eye: '#5a1d40' },
    choco: { name: 'Шоколадный', main: '#c99a78', dark: '#8a5f43', inner: '#ffc2a8', eye: '#2a160c' },
    mint: { name: 'Мятный', main: '#c8f5e4', dark: '#7fd3b5', inner: '#ffc2dc', eye: '#123a2c' }
  };
  const STAGES = [
    { name: 'Малыш', need: 0 }, { name: 'Ученик', need: 20 }, { name: 'Трейни', need: 60 },
    { name: 'Певец', need: 140 }, { name: 'Звезда', need: 260 }
  ];
  function stageOf(food) { let s = 0; STAGES.forEach((st, i) => { if (food >= st.need) s = i; }); return s; }

  function render(fur, stage, mood, size) {
    const c = FURS[fur] || FURS.white;
    const k = [.7, .8, .88, .94, 1][stage];
    const sad = mood === 'sad', happy = mood === 'happy';
    const eyes = sad
      ? `<path d="M78 104 q8 6 14 0 M108 104 q8 6 14 0" stroke="${c.eye}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : happy ? `<path d="M77 106 q8 -10 16 0 M107 106 q8 -10 16 0" stroke="${c.eye}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
        : `<ellipse cx="85" cy="104" rx="8" ry="10" fill="${c.eye}"/><ellipse cx="115" cy="104" rx="8" ry="10" fill="${c.eye}"/>
         <circle cx="88" cy="100" r="3.5" fill="#fff"/><circle cx="118" cy="100" r="3.5" fill="#fff"/>`;
    const mouth = sad ? `<path d="M94 126 q6 -5 12 0" stroke="${c.eye}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      : `<path d="M100 118 v5 M100 123 q-6 6 -10 1 M100 123 q6 6 10 1" stroke="${c.eye}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const bow = stage >= 1 ? `<g transform="translate(128 44) rotate(20)"><path d="M0 0 l-16 -10 v20 z M0 0 l16 -10 v20 z" fill="#ff5a8a"/><circle r="5" fill="#ff2d6f"/></g>` : '';
    const phones = stage >= 2 ? `<path d="M56 98 Q56 40 100 40 Q144 40 144 98" stroke="#2a1640" stroke-width="7" fill="none"/>
      <rect x="46" y="88" width="16" height="28" rx="7" fill="#5ee7ff" stroke="#2a1640" stroke-width="3"/><rect x="138" y="88" width="16" height="28" rx="7" fill="#5ee7ff" stroke="#2a1640" stroke-width="3"/>` : '';
    const mic = stage >= 3 ? `<g transform="translate(150 140) rotate(25)"><rect x="-4" y="0" width="8" height="34" rx="3" fill="#3a2a5c"/><circle cy="-6" r="11" fill="#c9b8e8" stroke="#3a2a5c" stroke-width="3"/></g>` : '';
    const crown = stage >= 4 ? `<path d="M76 46 l8 -22 l16 14 l16 -14 l8 22 z" fill="#ffd166" stroke="#c48a00" stroke-width="3"/><circle cx="100" cy="34" r="4" fill="#ff5a8a"/>` : '';
    const sparkles = stage >= 3 ? `<text x="30" y="60" font-size="20">✨</text><text x="160" y="50" font-size="16">✨</text>` : '';
    return `<svg class="bunny ${happy ? 'happy' : ''}" viewBox="0 0 200 200" width="${size || 160}" height="${size || 160}" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="100" cy="190" rx="${50 * k}" ry="7" fill="#0004"/>
      <g transform="translate(100 190) scale(${k}) translate(-100 -190)">
        <g class="ears">
          <ellipse cx="80" cy="40" rx="15" ry="${sad ? 34 : 42}" fill="${c.main}" stroke="${c.dark}" stroke-width="3" transform="rotate(${sad ? -35 : -10} 80 70)"/>
          <ellipse cx="80" cy="44" rx="7" ry="${sad ? 24 : 30}" fill="${c.inner}" transform="rotate(${sad ? -35 : -10} 80 70)"/>
          <ellipse cx="120" cy="40" rx="15" ry="${sad ? 34 : 42}" fill="${c.main}" stroke="${c.dark}" stroke-width="3" transform="rotate(${sad ? 35 : 10} 120 70)"/>
          <ellipse cx="120" cy="44" rx="7" ry="${sad ? 24 : 30}" fill="${c.inner}" transform="rotate(${sad ? 35 : 10} 120 70)"/>
        </g>
        <ellipse cx="100" cy="160" rx="44" ry="34" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
        <ellipse cx="100" cy="166" rx="24" ry="18" fill="#fff" opacity=".7"/>
        <circle cx="100" cy="106" r="46" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
        <ellipse cx="72" cy="120" rx="9" ry="5" fill="#ff8fab" opacity=".55"/><ellipse cx="128" cy="120" rx="9" ry="5" fill="#ff8fab" opacity=".55"/>
        ${eyes}
        <ellipse cx="100" cy="116" rx="5" ry="4" fill="#ff6b9a"/>
        ${mouth}
        <ellipse cx="74" cy="186" rx="14" ry="8" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/><ellipse cx="126" cy="186" rx="14" ry="8" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
        ${phones}${bow}${crown}${mic}
      </g>
      ${sparkles}
    </svg>`;
  }
  global.Bunny = { FURS, STAGES, stageOf, render };
})(window);
