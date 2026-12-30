// 소리는 모두 그 자리에서 만들어요 (파일 없음)
let ac, sfx, bgm, timer, on = { s: true, m: true };
const f = n => 440 * 2 ** ((n - 69) / 12);
export function unlock() { // 손가락으로 처음 누를 때 켜짐
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); const out = ac.createDynamicsCompressor(); out.connect(ac.destination); sfx = ac.createGain(); sfx.gain.value = .32; sfx.connect(out); bgm = ac.createGain(); bgm.gain.value = .1; bgm.connect(out); apply(); }
  if (ac.state !== 'running') ac.resume().catch(() => { });
}
function apply() { if (ac) { sfx.gain.value = on.s ? .32 : 0; bgm.gain.value = on.m ? .1 : 0; } }
export function setSound(s, m) { on = { s, m }; apply(); }
function note(n, at = 0, len = .18, type = 'triangle', v = .5, bus = sfx, slide = 0) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f(n), t); if (slide) o.frequency.exponentialRampToValueAtTime(f(n + slide), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(bus); o.start(t); o.stop(t + len + .03);
}
function noise(at, len, freq, v = .4, bus = sfx) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime + at, b = ac.createBuffer(1, Math.max(1, ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = freq; g.gain.value = v; s.connect(q).connect(g).connect(bus); s.start(t);
}
const run = (l, gap, len, type, v) => l.forEach((n, i) => note(n, i * gap, len, type, v));
const S = {
  tap: () => note(84, 0, .06, 'sine', .35), hop: k => note(72 + [0, 2, 4, 7, 9][(k || 0) % 5], 0, .1, 'sine', .5), dice: () => { for (let i = 0; i < 7; i++) noise(.08 + i * .1 + i * i * .006, .05, 1500 + Math.random() * 900, .7 - i * .07); },
  salary: () => run([72, 76, 79, 84], .07, .22), coin: () => { note(88, 0, .08, 'square', .16); note(93, .07, .22, 'square', .16); }, toll: () => run([67, 63, 60], .13, .24, 'triangle', .5), build: () => { noise(0, .09, 500, .8); noise(.16, .09, 620, .8); run([72, 79, 84], .09, .2); }, gift: () => run([79, 83, 86], .08, .2, 'sine'),
  card: () => { noise(0, .12, 3000, .3); note(81, .06, .15, 'sine', .4); }, bad: () => note(58, 0, .5, 'sawtooth', .22, sfx, -9), win: () => run([72, 76, 79, 84, 79, 84], .1, .28), double: () => run([84, 88, 91], .06, .18), turn: () => run([76, 83], .09, .16, 'sine', .4), fly: () => note(60, 0, .8, 'sine', .35, sfx, 24), rumble: () => { noise(0, 1.3, 90, 1.6); noise(.4, 1, 130, 1.2); }, final: () => { run([67, 72, 76, 79], .14, .3); [84, 79, 76].forEach(n => note(n, .62, 1.1)); },
};
export function play(name, k) { try { S[name]?.(k); } catch { } }
const TUNES = { // 맵마다 직접 지은 짧은 가락: [한 박 길이, 음색, 가락, 낮은 음]
  daegu: [.21, 'triangle', [72, 0, 76, 79, 81, 0, 79, 76, 74, 0, 76, 72, 69, 0, 67, 0, 69, 72, 74, 0, 76, 0, 79, 76, 74, 72, 74, 0, 72, 0, 0, 0], [48, 55, 53, 57, 50, 57, 55, 55]],
  dune: [.3, 'sine', [64, 0, 65, 68, 69, 0, 68, 65, 64, 0, 0, 62, 64, 0, 0, 0, 69, 0, 71, 72, 71, 0, 68, 69, 65, 0, 64, 0, 0, 0, 0, 0], [40, 40, 41, 40, 45, 41, 40, 40]],
  hive: [.26, 'sine', [69, 0, 0, 76, 0, 74, 0, 0, 72, 0, 71, 0, 67, 0, 0, 0, 69, 0, 0, 72, 0, 77, 0, 76, 74, 0, 71, 0, 69, 0, 0, 0], [45, 45, 41, 43, 45, 41, 43, 45]],
};
export function music(id) {
  clearInterval(timer); timer = 0; if (!id || !ac) return; const [b, w, mel, low] = TUNES[id]; let i = 0, next = ac.currentTime + .1;
  timer = setInterval(() => { if (!ac || ac.state !== 'running' || document.hidden) { next = (ac?.currentTime || 0) + .1; return; } if (next < ac.currentTime) next = ac.currentTime + .05; while (next < ac.currentTime + .4) { const at = next - ac.currentTime, k = i % 32; if (mel[k]) note(mel[k], at, b * 1.9, w, .55, bgm); if (k % 4 === 0) note(low[k / 4], at, b * 3.6, 'triangle', .6, bgm); if (k % 4 === 2) note(low[k >> 2] + 12, at, b * 1.2, 'sine', .3, bgm); i++; next += b; } }, 120);
}
