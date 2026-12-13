// Renders every sound effect and bed to WAV files and checks their levels:
//   node tools/sfx.js   → shots/sfx-<name>.wav, shots/sfx-waves.png
// Levels are at the default volume sliders, next to the music's. Fails when
// a sound clips (peak above -1 dBFS, also with several at once), is silent or
// is too short or too long.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const out = execFileSync(
  'node',
  [
    'tools/shot.js',
    '--title',
    '--size',
    '1400x1000',
    '--js',
    `
  const s = await import('/src/audio/sfx.js');
  const m = await import('/src/audio/music.js');
  const vol = await import('/src/audio/volume.js');
  // peak and average dBFS of a buffer; the average over where it sounds
  const measure = (b, k = 1) => {
    const L = b.getChannelData(0), R = b.getChannelData(1);
    let peak = 0, sum = 0, first = -1, lastI = 0;
    for (let i = 0; i < L.length; i++) {
      const a = Math.max(Math.abs(L[i]), Math.abs(R[i])) * k;
      peak = Math.max(peak, a);
      if (a > 0.001) {
        if (first < 0) first = i;
        lastI = i;
      }
    }
    for (let i = Math.max(0, first); i <= lastI; i++) sum += (L[i] * L[i] + R[i] * R[i]) * k * k / 2;
    const db = v => Math.round(10 * Math.log10(v || 1e-12) * 10) / 10;
    return {peak: db(peak * peak), avg: db(sum / Math.max(1, lastI - first)), secs: Math.round((lastI - first) / 441) / 100};
  };
  const wav = b => {
    const L = b.getChannelData(0), R = b.getChannelData(1);
    const pcm = new Int16Array(L.length * 2);
    for (let i = 0; i < L.length; i++) {
      pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767;
      pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
    }
    let str = '';
    const bytes = new Uint8Array(pcm.buffer);
    for (let i = 0; i < bytes.length; i += 32768) str += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(str);
  };
  // the waveforms, drawn over the page for the screenshot
  const names = [...s.SOUNDS, ...s.BEDS];
  const cv = document.createElement('canvas');
  cv.width = 1400;
  cv.height = 1000;
  cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#111';
  document.body.append(cv);
  const g = cv.getContext('2d');
  g.font = '11px sans-serif';
  const res = {};
  for (let n = 0; n < names.length; n++) {
    const name = names[n];
    const b = await s.render([name], s.BEDS.includes(name) ? 3 : name === 'wolf-howl' ? 4 : 2.5);
    res[name] = {...measure(b), pcm: wav(b)};
    const [cx, cy, w, h] = [(n % 6) * 233, Math.floor(n / 6) * 110, 225, 100];
    g.fillStyle = '#ccc';
    g.fillText(name, cx + 4, cy + 12);
    g.fillStyle = '#6cf';
    const L = b.getChannelData(0);
    const per = Math.ceil(L.length / w);
    for (let x = 0; x < w; x++) {
      let top = 0;
      for (let i = x * per; i < Math.min(L.length, (x + 1) * per); i++) top = Math.max(top, Math.abs(L[i]));
      g.fillRect(cx + x, cy + 58 - top * 44, 1, Math.max(1, top * 88));
    }
  }
  // a pile-up: the loudest of the fight at once
  const pile = measure(await s.render(['crit', 'hit', 'swing', 'hurt', 'boar-aggro', 'keiler-aggro', 'wolf-bite', 'levelup', 'land', 'quest-done'], 2.5));
  const music = measure(await m.render(20, 'village'), vol.get('music'));
  return {res, pile, music};`,
    '--out',
    'shots/sfx-waves.png',
  ],
  {encoding: 'utf8', maxBuffer: 1 << 30},
);
for (const line of out.split('\n')) {
  if (line.startsWith('PAGE ERROR') || line.startsWith('CONSOLE ERROR')) {
    console.log(line);
  }
}
const {res, pile, music} = JSON.parse(out.split('\n').find(l => l.startsWith('{')));
const bad = [];
for (const [name, r] of Object.entries(res)) {
  const pcm = Buffer.from(r.pcm, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(44100, 24);
  head.writeUInt32LE(44100 * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(`shots/sfx-${name}.wav`, Buffer.concat([head, pcm]));
  console.log(`${name.padEnd(13)} peak ${String(r.peak).padStart(6)}  avg ${String(r.avg).padStart(6)} dBFS  ${r.secs} s`);
  if (r.peak > -1) bad.push(`${name} clips`);
  if (r.peak < -45) bad.push(`${name} is silent`);
  if (r.secs < 0.03 || r.secs > 4) bad.push(`${name} lasts ${r.secs} s`);
}
console.log(`ten at once   peak ${pile.peak}  avg ${pile.avg} dBFS`);
console.log(`music         peak ${music.peak}  avg ${music.avg} dBFS (village, default slider)`);
if (pile.peak > -1) bad.push('the pile-up clips');
console.log(bad.length ? `FAIL: ${bad.join(', ')}` : 'sfx ok → shots/sfx-*.wav, shots/sfx-waves.png');
process.exitCode = bad.length ? 1 : 0;
