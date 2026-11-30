#!/bin/bash
# A close-up of every prop in the lineup, then one sheet of them all:
#   tools/prop-lineup.sh <prefix> [page query, e.g. "?low"]
# Writes shots/<prefix>-<name>.png and shots/<prefix>-sheet.png.
p=${1:-l}
q=${2:-}
names=(barrel crate pile cart haystack bale boulder rock spire skeleton watchtower barricade tepee hut totem drum campfire weaponRack dummy torch tiki lanternPost well stall mushrooms bramble spikyHut thornWall boat roost fencePost stump pebbles bones brazier skullPole sacks spikeRow hideWall tusks bannerLine pavilion woodpile grave banner)
args=()
files=()
for n in "${names[@]}"; do
  args+=(--js "document.getElementById('names').style.display = 'none'; const i = list.findIndex(l => l[0] === '$n'); if (i < 0) return; const s = (list[i][1] - (i ? list[i - 1][1] : 0)) / 2; look(list[i][1], Math.max(3, s * 1.7), 0.6, 0.3, Math.min(s * 0.45, 5));" --out "shots/$p-$n.png")
  files+=("shots/$p-$n.png")
done
node tools/shot.js --page "tools/props.html$q" --title --size 480x360 "${args[@]}" | grep -v "^saved"
montage "${files[@]}" -tile 9x -geometry 240x180+2+2 "shots/$p-sheet.png"
echo "sheet: shots/$p-sheet.png"
