#!/bin/bash
# Озвучка голосом macOS (Yuna) — запасной вариант. Основной: tools/make-audio-melo.py (открытая модель MeloTTS).
#   bash make-audio.sh
# Создаёт audio/<имя>.m4a для каждой строки audio/list.tsv. Уже готовые файлы пропускаются.
cd "$(dirname "$0")"
VOICE="${VOICE:-Yuna}"
if ! say -v '?' | grep -q "^$VOICE "; then
  echo "Голос $VOICE не найден. Установите: Системные настройки → Универсальный доступ → Устный контент → Системный голос → Управлять голосами → Корейский (Yuna)."
  say -v '?' | grep -i ko_KR
  exit 1
fi
n=0
while IFS=$'\t' read -r h t; do
  [ -z "$h" ] && continue
  [ -s "audio/$h.m4a" ] && continue
  say -v "$VOICE" -r 150 -o "audio/$h.m4a" --file-format=m4af --data-format=aac "$t" && n=$((n+1))
done < audio/list.tsv
echo "Готово: создано $n файлов, всего $(ls audio/*.m4a 2>/dev/null | wc -l)."
