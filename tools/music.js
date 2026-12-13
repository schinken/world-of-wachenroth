// Renders the music to WAV files and prints how loud it is:
//   node tools/music.js   → shots/music-village.wav, shots/music-wild.wav
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const out = execFileSync(
  'node',
  [
    'tools/shot.js',
    '--title',
    '--js',
    `
  const m = await import('/src/audio/music.js');
  const res = {};
  for (const mood of ['village', 'wild']) {
    const b = await m.render(40, mood);
    const L = b.getChannelData(0), R = b.getChannelData(1);
    let peak = 0, sum = 0;
    const pcm = new Int16Array(L.length * 2);
    for (let i = 0; i < L.length; i++) {
      peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
      sum += L[i] * L[i] + R[i] * R[i];
      pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767;
      pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
    }
    let s = '';
    const bytes = new Uint8Array(pcm.buffer);
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    res[mood] = {peakDb: Math.round(20 * Math.log10(peak) * 10) / 10, rmsDb: Math.round(10 * Math.log10(sum / L.length / 2) * 10) / 10, pcm: btoa(s)};
  }
  return res;`,
    '--out',
    'shots/music-title.png',
  ],
  {encoding: 'utf8', maxBuffer: 1 << 30},
);
const res = JSON.parse(out.split('\n').find(l => l.startsWith('{')));
for (const [mood, r] of Object.entries(res)) {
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
  fs.writeFileSync(`shots/music-${mood}.wav`, Buffer.concat([head, pcm]));
  console.log(`${mood}: peak ${r.peakDb} dBFS, average ${r.rmsDb} dBFS → shots/music-${mood}.wav`);
}
