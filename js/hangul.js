/* Хангыль: сборка слогов из букв, разбор слога и чтение русскими буквами */
(function (global) {
  'use strict';
  const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('');
  const V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('');
  const T = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  const RU_L = { 'ㄱ': 'к', 'ㄲ': 'кк', 'ㄴ': 'н', 'ㄷ': 'т', 'ㄸ': 'тт', 'ㄹ': 'р', 'ㅁ': 'м', 'ㅂ': 'п', 'ㅃ': 'пп', 'ㅅ': 'с', 'ㅆ': 'сс', 'ㅇ': '', 'ㅈ': 'ч', 'ㅉ': 'чч', 'ㅊ': 'чх', 'ㅋ': 'кх', 'ㅌ': 'тх', 'ㅍ': 'пх', 'ㅎ': 'х' };
  const RU_V = { 'ㅏ': 'а', 'ㅐ': 'э', 'ㅑ': 'я', 'ㅒ': 'йэ', 'ㅓ': 'о', 'ㅔ': 'е', 'ㅕ': 'ё', 'ㅖ': 'йе', 'ㅗ': 'о', 'ㅘ': 'ва', 'ㅙ': 'вэ', 'ㅚ': 'вэ', 'ㅛ': 'ё', 'ㅜ': 'у', 'ㅝ': 'во', 'ㅞ': 'ве', 'ㅟ': 'ви', 'ㅠ': 'ю', 'ㅡ': 'ы', 'ㅢ': 'ый', 'ㅣ': 'и' };
  const RU_T = { '': '', 'ㄱ': 'к', 'ㄲ': 'к', 'ㄴ': 'н', 'ㄷ': 'т', 'ㄹ': 'ль', 'ㅁ': 'м', 'ㅂ': 'п', 'ㅅ': 'т', 'ㅆ': 'т', 'ㅇ': 'н', 'ㅈ': 'т', 'ㅊ': 'т', 'ㅋ': 'к', 'ㅌ': 'т', 'ㅍ': 'п', 'ㅎ': 'т' };

  function compose(l, v, t) {
    const li = L.indexOf(l), vi = V.indexOf(v), ti = T.indexOf(t || '');
    if (li < 0 || vi < 0 || ti < 0) return null;
    return String.fromCharCode(0xAC00 + (li * 21 + vi) * 28 + ti);
  }
  function decompose(ch) {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return null;
    return { l: L[Math.floor(c / 588)], v: V[Math.floor((c % 588) / 28)], t: T[c % 28] };
  }
  // чтение одного слога (без правил соединения слогов)
  function readSyl(ch) {
    const d = decompose(ch);
    if (!d) return ch;
    let v = RU_V[d.v];
    // после согласной «йотированные» звучат мягко: 냐 = «ня»
    return (RU_L[d.l] || '') + v + (RU_T[d.t] != null ? RU_T[d.t] : '');
  }
  const isSyl = ch => { const c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3; };

  global.Hangul = { L, V, T, compose, decompose, readSyl, isSyl, RU_L, RU_V, RU_T };
})(window);
