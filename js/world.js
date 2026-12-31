// 3D 화면: 판, 건물, 펫, 주사위, 카메라. 규칙은 몰라요
import * as THREE from 'three';
import { MAPS, COLORS } from './data.js';
import { stage } from './stage.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '"Apple SD Gothic Neo","Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
const TOP = 2.4; // 칸 윗면 높이
const lin = new Uint16Array(256); // sRGB 색을 선형으로
for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = 65535 * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); }
const near = a => Math.atan2(Math.sin(a), Math.cos(a)); // 가까운 쪽으로 돌기
const ease = { out: t => 1 - (1 - t) ** 3, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, inout: t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2 };

async function inflate(b, size) { // 눌러 담은 자료 펴기. 옛 휴대폰에는 푸는 도구가 없어서 그때만 하나 받아 와요
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
  catch { const { inflateSync } = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/libs/fflate.module.js'); return inflateSync(b, { out: new Uint8Array(size) }); }
}
class Pack { // 블렌더에서 구운 모형 묶음
  constructor(index, bin) { this.index = index; this.bin = bin; this.made = {}; }
  static async load(name, tick) { // 모형 자료는 글자(base64)로 담겨 있어요
    const r = await fetch('m/' + name + '.json'); if (!r.ok) throw new Error(name + ' ' + r.status); let j;
    if (r.body && tick) {
      const guess = { daegu: 3.84e6, dune: 1.39e6, hive: 1.28e6 }[name] || 8e5, dec = new TextDecoder(), parts = [], rd = r.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(dec.decode(value, { stream: true })); n += value.length; tick(Math.min(1, n / guess)); }
      j = JSON.parse(parts.join('') + dec.decode());
    } else j = await r.json();
    const t = atob(j.bin), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
    return new Pack(j.index, await inflate(b, j.size));
  }
  geo(name) {
    if (this.made[name]) return this.made[name];
    const e = this.index[name]; if (!e) return null; const out = {};
    for (const g in e.g) {
      const [off, nv, ni, wide] = e.g[g], B = this.bin, p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint16Array(nv * 4); let o = off; // 앞 점과의 차이만 적혀 있어요
      for (let k = 0; k < 3; k++) { let v = 0; for (let i = 0; i < nv; i++) { const d = B[o + i] | B[o + nv + i] << 8; v += d & 1 ? -(d + 1) / 2 : d / 2; p[i * 3 + k] = v * e.k + e.c[k]; } o += nv * 2; }
      for (let k = 0; k < 3; k++) { let v = 0; for (let i = 0; i < nv; i++) { v = v + B[o + i] & 255; n[i * 4 + k] = (v << 24 >> 24) * 2; } o += nv; }
      for (let k = 0; k < 4; k++) { let v = 0; for (let i = 0; i < nv; i++) { v = v + B[o + i] & 255; c[i * 4 + k] = k < 3 ? lin[v] : v * 257; } o += nv; }
      const ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let top = -1; for (let i = 0; i < ni; i++) { let d = B[o + i] | B[o + ni + i] << 8; if (wide > 2) d |= B[o + ni * 2 + i] << 16; const v = top + 1 - d; ix[i] = v; if (v > top) top = v; }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); q.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
      q.setIndex(new THREE.BufferAttribute(ix, 1)); out[g] = q;
    }
    return this.made[name] = out;
  }
  free() { for (const m in this.made) for (const g in this.made[m]) this.made[m][g].dispose(); this.made = {}; }
}

export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    
    const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, 2, 2600);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#c9b79a', 1.7); this.sun = new THREE.DirectionalLight('#fff1d6', 2.4); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .6; s.add(this.hemi, this.sun, this.sun.target);
    this.mat = {
      s: new THREE.MeshLambertMaterial({ vertexColors: true }), g: new THREE.MeshBasicMaterial({ vertexColors: true }), t: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
      own: COLORS.map(c => new THREE.MeshLambertMaterial({ color: c })),
    };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying float h; void main(){ h=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying float h; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-.02,.5,h)),1.);\n#include <colorspace_fragment>\n}' }));
    s.add(this.sky); this.tweens = new Set(); this.pets = []; this.look = { t: V(0, 0, 0), yaw: 0, pitch: .8, dist: 400 }; this.want = { t: V(0, 0, 0), yaw: 0, pitch: .8, dist: 400 }; this.vel = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 0 }; this.shift = 0; this.speed = 1; this.spin = 0; this.packs = {};
    this.fx = new THREE.Group(); s.add(this.fx); this.marks = []; this.clock = performance.now(); this.makeDice(); this.makeConfetti(); this.makeDust(); this.resize(); addEventListener('resize', () => this.resize());
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    const loop = now => { requestAnimationFrame(loop); if (!document.hidden) this.tick(now); }; requestAnimationFrame(loop);
  }
  resize() { const { w, h } = stage; this.w = w; this.h = h; this.sharp(); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.offset(); if (this.over) this.overview(true); this.slow = .012; this.rest = performance.now(); }
  sharp() { this.budget ||= 2.1e6; this.ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(this.budget / (this.w * this.h))); this.r.setPixelRatio(this.ratio); } // 화면이 커져도 그리는 점의 수에는 한도가 있어요
  busy() { // 움직이는 것이 있나? 없으면 천천히 그려요
    for (const t of this.tweens) if (!t.quiet) return true; const L = this.look, W = this.want; if (this.conf.life > 0 || this.dst.live > 0 || this.parade) return true;
    return !this.spin && (L.t.distanceToSquared(W.t) > .02 || Math.abs(L.dist - W.dist) > .3 || Math.abs(L.pitch - W.pitch) > .002 || Math.abs(Math.sin((L.yaw - W.yaw) / 2)) > .001);
  }
  tick(now) {
    if (this.sleep) { this.clock = now; return; } // 첫 화면은 그림이라 쉬어요
    const gap = now - this.clock, live = this.busy(); if (gap < (live ? 13 : 30)) return;
    if (live && this.live && gap < 200) { this.slow = this.slow * .95 + gap / 1000 * .05; if (this.slow > .025 && now - this.rest > 2500) { this.rest = now; this.slow = .012; if (this.budget > 6e5) { this.budget = Math.max(5.5e5, Math.min(this.budget, this.w * this.h * this.ratio ** 2) * .68); this.sharp(); } else if (this.sun.castShadow) this.sun.castShadow = false; } }
    this.live = live; this.frame(now);
  }  offset() { const { w, h } = this, land = w > h && h <= 620; const c = this.cover; this.cam.setViewOffset(w, h, land && c ? c[0] * .5 : 0, land ? h * .02 * this.shift : c ? c[1] * .45 - h * .03 : h * .02 * this.shift, w, h); this.cam.updateProjectionMatrix(); }
  reach(d) { const a = this.w / this.h; return d * (a < 1 ? Math.min(1.75, .78 / a + .12) : a > 1.5 ? .84 : 1); } // 세로 화면은 조금 멀리
  frame(now) {
    const dt = Math.min(.1, (now - this.clock) / 1000); this.clock = now; this.time = now / 1000;
    for (const t of this.tweens) { t.p += dt * this.speed / t.d; const k = Math.min(1, t.p); t.f(t.e(k), k); if (k >= 1) { this.tweens.delete(t); t.done(); } }
    const L = this.look, W = this.want; if (this.spin) W.yaw += dt * this.spin;
    const T = this.fast || .62, U = this.vel, om = 2 / T, x = om * dt, ex = 1 / (1 + x + .48 * x * x + .235 * x * x * x), glide = (now, to, key) => { const c = now - to, q = (U[key] + om * c) * dt; U[key] = (U[key] - om * q) * ex; return to + (c + q) * ex; }; for (const a of 'xyz') L.t[a] = glide(L.t[a], W.t[a], a); let dy = (W.yaw - L.yaw) % (Math.PI * 2); if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; L.yaw = glide(L.yaw, L.yaw + dy, 'yaw'); L.pitch = glide(L.pitch, W.pitch, 'pitch'); L.dist = glide(L.dist, W.dist, 'dist');
    const c = Math.cos(L.pitch) * L.dist; this.cam.position.set(L.t.x + Math.sin(L.yaw) * c, L.t.y + Math.sin(L.pitch) * L.dist, L.t.z + Math.cos(L.yaw) * c); this.cam.lookAt(L.t); if (this.scene.fog) { this.scene.fog.near = L.dist + 380; this.scene.fog.far = L.dist + 1500; }
    for (const m of this.marks) { const w = .5 + .5 * Math.sin(this.time * 5); if (m.ring) { m.ring.material.opacity = .25 + w * .5; } if (m.bob) m.bob.position.y = m.y + w * 2.2; }
    if (!calm) for (const p of this.pets) if (p && !p.busy && !p.flex) { const me = p.n === this.who ? 1.7 : 1, q = Math.sin(this.time * 2.6 + p.n * 1.7) * .02 * me; this.squash(p, q); p.body.rotation.z = Math.sin(this.time * 1.3 + p.n * 1.7) * .022 * me; } // 숨쉬기와 살랑살랑
    const H = this.halo, P = this.pets[this.who]; H.visible = !!P && !this.over; if (H.visible) { const w = .5 + .5 * Math.sin(this.time * 3.2), up = Math.max(0, P.g.position.y - TOP), s = P.g.scale.x * (1 + w * .07) * Math.max(.01, 1 - up / 40); H.position.set(P.g.position.x, TOP + .3, P.g.position.z); H.scale.set(s, s, 1); H.material.opacity = .85 - w * .35; }
    if (this.gate) this.gate.rotation.z -= dt * 1.1;
    if (this.fan && !calm) this.fan.rotation.z -= dt * 5;
    if (this.conf.life > 0) this.stepConfetti(dt); if (this.dst.live > 0) this.stepDust(dt);
    if (this.fairG) this.stepFair(dt); if (this.parade) this.stepParade(dt);
    this.r.render(this.scene, this.cam);
  }
  anim(d, f, e = ease.inout) { return new Promise(done => this.tweens.add({ p: 0, d, f, e, done })); }
  wait(t) { return new Promise(done => this.tweens.add({ p: 0, d: t, f: () => { }, e: x => x, done, quiet: true })); }
  // -------------------------------------------------------------- 맵 만들기
  async loadPets() { this.packs.pets ||= await Pack.load('pets'); }
  pull(id, tick) { this.cache ||= {}; return this.cache[id] ||= Pack.load(id, tick).catch(e => { delete this.cache[id]; throw e; }); } // 한 번 받은 맵은 다시 받지 않아요
  async loadMap(id, tick) {
    if (this.map === id) return; const token = this.token = {}, pack = await this.pull(id, tick), home = await this.pull('daegu'); if (token !== this.token) return; // 건물은 어느 세상에서나 대구 것
    if (this.pack && this.pack !== home) this.pack.free(); this.base = home; if (this.set) { this.scene.remove(this.set); this.set.traverse(o => { if (o.userData.own) { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); } }); }
    this.fairKey = this.fairG = null; if (this.rain) this.rain.visible = false; this.pack = pack; this.map = id; const m = this.m = MAPS[id], set = this.set = new THREE.Group(); this.scene.add(set); this.clearMarks();
    this.n = m.board.length / 4; this.step = m.h * 2 / this.n; this.k = m.size / 33.4; this.night(false);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(1700, 40), new THREE.MeshLambertMaterial({ color: m.ground })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.4; ground.receiveShadow = true; ground.userData.own = 1; set.add(ground);
    const out = m.h + m.size / 2 + 2, base = new THREE.Mesh(new THREE.BoxGeometry(out * 2, 1.2, out * 2), new THREE.MeshLambertMaterial({ color: m.center })); base.position.y = .1; base.receiveShadow = true; base.userData.own = 1; set.add(base);
    for (const n of ['Theme', 'Decor', 'Map']) { const g = this.model(`M|${id}|${n}`, 0, n !== 'Decor'); if (g) { if (m.skin) g.scale.setScalar(out / m.skin); if (n === 'Map') g.position.y = .2; set.add(g); } }
    this.makeBoard(); this.tagSig = null; this.tags = new THREE.Group(); this.tags.visible = false; set.add(this.tags);
    this.land = m.board.map(() => []); this.lots = m.board.map(() => null); this.r.shadowMap.needsUpdate = true;
  }
  warm() { // 쉬는 틈에 미리 준비해 두면 놀 때 멈칫하지 않아요
    this.r.compile(this.scene, this.cam); for (const l of this.dieMats) for (const m of l) this.r.initTexture(m.map); for (const e of ['🎉', '🔧', '⚠️', '👑', '⭐', '🌟', '🛟']) this.r.initTexture(this.emoji(e).material.map);
    const pack = this.pack, list = Object.keys(pack.index).filter(k => !this.m.skin || !/^[SL]\|/.test(k)), step = () => { if (this.pack !== pack || !list.length) return; pack.geo(list.pop()); setTimeout(step, 30); }; step();
  }
  model(name, seat = 0, shadow = true, pack) {
    const g = pack ? pack.geo(name) : this.pack.geo(name) || this.base.geo(name); if (!g) return null; const o = new THREE.Group();
    for (const k in g) { const m = new THREE.Mesh(g[k], k === 'o' ? this.mat.own[seat] : this.mat[k]); m.castShadow = shadow && k !== 't'; m.receiveShadow = k !== 'g'; o.add(m); }
    return o;
  }
  at(i) { // 칸 가운데와 방향. 바깥이 -z, 앞(판 안쪽)이 +z
    const s = Math.floor(i / this.n), a = Math.PI - s * Math.PI / 2, along = (i % this.n) * this.step - this.m.h;
    return { a, p: V(-Math.sin(a) * this.m.h + Math.cos(a) * along, TOP, -Math.cos(a) * this.m.h - Math.sin(a) * along) };
  }
  put(o, i, x, y, z) { const { a, p } = this.at(i); o.position.set(p.x + Math.cos(a) * x + Math.sin(a) * z, p.y + y, p.z - Math.sin(a) * x + Math.cos(a) * z); o.rotation.y = a; return o; }
  join(list) { // 여러 조각을 한 덩어리로: 한 번에 그리면 가벼워요
    const out = new THREE.BufferGeometry(), idx = []; let base = 0; for (const g of list) { for (const k of g.index.array) idx.push(k + base); base += g.attributes.position.count; }
    for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { if (!list[0].attributes[n]) continue; const a = new Float32Array(base * size); let o = 0; for (const g of list) { a.set(g.attributes[n].array, o); o += g.attributes[n].array.length; g; } out.setAttribute(n, new THREE.BufferAttribute(a, size)); }
    out.setIndex(idx); for (const g of list) g.dispose(); return out;
  }
  sheet() { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1280; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { cv, t }; }
  tile(g, i, tall = 1) { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (i % 8 + .004 + u.getX(k) * .992) / 8, 1 - ((i >> 3) + .004 + (1 - u.getY(k)) * .992 * tall) / 5); return g; }
  makeBoard() { // 칸 서른둘과 빈터를 세 덩어리로
    const m = this.m, s = m.size - 1.2, k = m.size / 23.6, sides = [], faces = [], plots = [], A = this.atlas = this.sheet(), B = this.sheet(), o = new THREE.Object3D(), col = new THREE.Color();
    const set = (g, i, x, y, z) => { this.put(o, i, x, y, z); o.updateMatrix(); return g.applyMatrix4(o.matrix); };
    this.cells = m.board.map((c, i) => {
      const b = new THREE.BoxGeometry(s, 2, s), n = b.attributes.position.count, a = new Float32Array(n * 3); col.set(c.kind === 'city' ? m.regions[c.region].color : c.color || '#e7b7a2'); for (let j = 0; j < n; j++) col.toArray(a, j * 3); b.setAttribute('color', new THREE.BufferAttribute(a, 3)); sides.push(set(b, i, 0, -1, 0));
      faces.push(this.tile(set(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), i, 0, .02, 0), i)); if (c.kind === 'city') { this.plot(c, i, B.cv); plots.push(this.tile(set(new THREE.PlaneGeometry(22.6 * k, 20.6 * k).rotateX(-Math.PI / 2), i, 0, -1.75, -m.size / 2 - 11.5 * k), i, 232 / 256)); }
      const cell = { c, i, own: null }; this.paint(cell); return cell;
    });
    for (const [g, mat] of [[sides, new THREE.MeshLambertMaterial({ vertexColors: true })], [faces, new THREE.MeshLambertMaterial({ map: A.t })], [plots, new THREE.MeshLambertMaterial({ map: B.t })]]) { const e = new THREE.Mesh(this.join(g), mat); e.receiveShadow = true; e.userData.own = 1; this.set.add(e); }
    A.t.needsUpdate = B.t.needsUpdate = true; this.r.initTexture(A.t); this.r.initTexture(B.t); A.on = true;
    this.gate = null; const d = m.board.findIndex(c => c.act === 'door'); if (d >= 0) this.makeGate(d);
    this.fan = null; if (m.id === 'daegu') { this.makeShelter(m.board.findIndex(c => c.act === 'jail')); this.makeFire(m.board.findIndex(c => c.place)); }
  }
  makeShelter(i) { // 무더위쉼터: 건물, 간판, 옥상의 큰 선풍기
    const g = new THREE.Group(), s = this.m.size / 23.6, own = o => { o.userData.own = 1; return o; }, b = this.model('F|shelter'); if (!b) return; g.add(b);
    const cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = 512; cv.height = 128; q.fillStyle = '#1477c9'; q.beginPath(); q.roundRect(4, 4, 504, 120, 30); q.fill(); q.lineWidth = 8; q.strokeStyle = '#fff'; q.stroke(); q.font = `900 70px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText('무더위쉼터', 256, 68);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const sign = own(new THREE.Mesh(new THREE.PlaneGeometry(13, 3.25), new THREE.MeshBasicMaterial({ map: t, transparent: true }))); sign.position.set(-2.6, 11.2, 1.6); sign.rotation.x = -.25; g.add(sign);
    const w = own(new THREE.MeshLambertMaterial({ color: '#ffffff' })), c = own(new THREE.MeshLambertMaterial({ color: '#4db8ee' })), fan = this.fan = new THREE.Group(), add = (to, geo, mat, x, y, z) => { const o = own(new THREE.Mesh(geo, mat)); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o; };
    add(g, new THREE.CylinderGeometry(.4, .7, 4, 10), w, -2.6, 14, -3.4); fan.position.set(-2.6, 17.4, -2.7); for (let k = 0; k < 4; k++) { const e = add(fan, new THREE.SphereGeometry(1, 12, 8), c, Math.cos(k * 1.571) * 1.9, Math.sin(k * 1.571) * 1.9, 0); e.scale.set(1.7, .95, .22); e.rotation.z = k * 1.571 + .3; } add(fan, new THREE.SphereGeometry(.8, 12, 8), w, 0, 0, .2); add(g, new THREE.TorusGeometry(4, .24, 8, 30), w, -2.6, 17.4, -2.7); g.add(fan);
    g.scale.setScalar(s); this.put(g, i, 0, -2, -this.m.size / 2 - 10.6 * s); this.set.add(g);
  }
  makeFire(i) { // 죽전119안전센터
    const g = this.model('F|fire119'), s = this.m.size / 23.6; if (!g || i < 0) return; const cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = 768; cv.height = 128; q.fillStyle = '#d8232a'; q.beginPath(); q.roundRect(4, 4, 760, 120, 26); q.fill(); q.lineWidth = 8; q.strokeStyle = '#fff'; q.stroke(); q.font = `900 78px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText('죽전119안전센터', 384, 68, 700);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const sign = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.5), new THREE.MeshBasicMaterial({ map: t, transparent: true })); sign.userData.own = 1; sign.position.set(-2.3, 10.6, 1.6); sign.rotation.x = -.2; g.add(sign); g.scale.setScalar(s); this.put(g, i, 0, -2, -this.m.size / 2 - 10.8 * s); this.set.add(g);
  }
  makeGate(i) { // 빙글빙글 차원문
    const cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = cv.height = 256; for (let r = 126; r > 2; r -= 2) { q.fillStyle = `hsl(${250 + r * .7} 90% ${72 - r * .28}%)`; q.beginPath(); q.arc(128, 128, r, 0, 7); q.fill(); } q.lineCap = 'round'; for (let a = 0; a < 5; a++) { q.strokeStyle = a % 2 ? '#fff6' : '#9ff4ffb0'; q.lineWidth = 9; q.beginPath(); for (let t = 0; t < 60; t++) { const r = t * 2, w = a * 1.257 + t * .085; q.lineTo(128 + Math.cos(w) * r, 128 + Math.sin(w) * r); } q.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Group(), k = this.k, own = o => { o.userData.own = 1; return o; }, disc = own(new THREE.Mesh(new THREE.CircleGeometry(8.4 * k, 40), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }))), ring = own(new THREE.Mesh(new THREE.TorusGeometry(8.8 * k, 1.35 * k, 12, 36), new THREE.MeshLambertMaterial({ color: '#7a5be0' })));
    ring.castShadow = true; g.add(disc, ring); for (let a = 0; a < 6; a++) { const e = own(new THREE.Mesh(new THREE.OctahedronGeometry(1.5 * k), new THREE.MeshBasicMaterial({ color: a % 2 ? '#ffd95e' : '#8df2ff' }))); e.position.set(Math.cos(a * 1.047) * 8.8 * k, Math.sin(a * 1.047) * 8.8 * k, 1.4 * k); ring.add(e); }
    this.put(g, i, 0, 9.4 * k, -13.5 * k); this.set.add(g); this.gate = g;
  }
  plot(c, i, cv) { // 랜드마크가 설 빈터
    const g = cv.getContext('2d'), col = this.m.regions[c.region].color; g.save(); g.translate(i % 8 * 256, (i >> 3) * 256); g.fillStyle = this.m.dark ? '#59658f' : this.m.id === 'dune' ? '#f0cb86' : '#bfe89a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = col; g.lineWidth = 7; g.setLineDash([20, 13]); g.strokeRect(12, 12, 232, 208);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `64px ${FONT}`; g.globalAlpha = .75; g.fillStyle = '#000'; g.fillText('🏆', 128, 88); let f = 34; do g.font = `900 ${f}px ${FONT}`; while (g.measureText(c.landmark).width > 214 && --f > 14); g.lineJoin = 'round'; g.setLineDash([]); g.strokeStyle = '#ffffffc0'; g.strokeText(c.landmark, 128, 168); g.fillStyle = '#4a3a30'; g.fillText(c.landmark, 128, 168); g.restore();
  }
  paint(cell, own = null) { // 칸 그림: 안쪽 절반이 이름표, 바깥쪽 절반은 건물 자리
    const { c, i } = cell, g = this.atlas.cv.getContext('2d'), m = this.m, col = c.kind === 'city' ? m.regions[c.region].color : c.color || '#f0a58c', corner = i % this.n === 0;
    g.save(); g.translate(i % 8 * 256, (i >> 3) * 256); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.fillStyle = m.cell; g.fillRect(0, 0, 256, 256);
    if (c.kind === 'city') { g.fillStyle = col; g.globalAlpha = .28; g.fillRect(0, 0, 256, 112); g.globalAlpha = 1; } else { g.fillStyle = col; g.globalAlpha = corner ? .75 : .42; g.fillRect(0, 0, 256, 256); g.globalAlpha = 1; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (c.act !== 'door') { g.font = `${c.kind === 'city' ? 56 : 92}px ${FONT}`; g.fillStyle = '#000'; g.fillText(c.icon, 128, c.kind === 'city' ? 146 : 100); }
    let f = 46; do g.font = `900 ${f}px ${FONT}`; while (g.measureText(c.name).width > (own === null ? 232 : 198) && --f > 20); g.strokeStyle = '#ffffffd0'; g.lineWidth = 8; g.strokeText(c.name, 128, 208); g.fillStyle = '#3a2d28'; g.fillText(c.name, 128, 208);
    g.lineWidth = own === null ? 8 : 22; g.strokeStyle = own === null ? col : COLORS[own]; g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, 256 - g.lineWidth, 256 - g.lineWidth); g.restore(); if (!this.atlas.on) return; // 다 그린 뒤로는 바뀐 한 칸만 보내요
    if (!this.one) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; this.one = new THREE.CanvasTexture(cv); this.one.colorSpace = THREE.SRGBColorSpace; }
    const q = this.one.image.getContext('2d'); q.drawImage(this.atlas.cv, i % 8 * 256, (i >> 3) * 256, 256, 256, 0, 0, 256, 256); this.r.copyTextureToTexture(this.one, this.atlas.t, null, new THREE.Vector2(i % 8 * 256, 1280 - ((i >> 3) + 1) * 256));
  }  text(lines, bg, fg = '#fff') { // 화면을 보는 이름표
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 256; cv.height = 112; g.font = `900 40px ${FONT}`; g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, 248, 104, 34); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; let f = 44; do g.font = `900 ${f}px ${FONT}`; while (g.measureText(lines).width > 226 && --f > 16); g.fillText(lines, 128, 58);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.userData.own = 1; return s;
  }
  emoji(e, size = 9) {
    this.emos ||= {}; let t = this.emos[e]; if (!t) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.font = `96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70); t = this.emos[e] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.setScalar(size); s.renderOrder = 5; return s;
  }
  // -------------------------------------------------------------- 건물
  sync(i, lots, owner, info) { // 이 칸의 건물을 지금 모습대로
    const cell = this.cells[i], sig = JSON.stringify([lots.map(b => [b.id, b.seat, b.level]), owner]);
    if (cell.sig === sig) return; cell.sig = sig; for (const o of this.land[i]) if (o) this.set.remove(o); this.land[i] = [];
    lots.forEach((b, k) => { const o = this.building(i, b, k); if (o) { this.set.add(o); this.land[i].push(o); } });
    if (cell.own !== owner) { cell.own = owner; this.paint(cell, owner); } this.r.shadowMap.needsUpdate = true;
  }
  building(i, b, k) {
    const c = this.m.board[i], big = b.id === 'mark', o = this.model(big ? 'L|' + c.name : `S|${c.name}|${b.id}`, b.seat) || this.model(`S|${c.name}|market`, b.seat); if (!o) return null;
    const two = !!this.m.spots, g = new THREE.Group(), s = big ? this.m.size / 23.6 : this.m.size / 30.6 * (two ? 1.3 : 1); const plate = new THREE.Mesh(this.plate ||= new THREE.BoxGeometry(1, 1, 1), this.mat.own[b.seat]); plate.scale.set(big ? 22.6 : 9.4, .7, big ? 20.6 : 9.4); plate.position.y = .35; plate.receiveShadow = true;
    o.position.y = big ? .6 : .5; o.scale.y = 1 + (b.level - 1) * .22; g.add(plate, o); g.scale.setScalar(s); g.userData = { s, level: b.level, seat: b.seat };
    if (big) this.put(g, i, 0, -1.8, -this.m.size / 2 - 11.5 * s); else this.put(g, i, two ? (b.id === 'a' ? -5.3 : 5.3) * s : (k - 1) * 9.9 * s, 0, -this.m.size / 2 + 5.4 * s);
    if (b.level > 1) { const e = this.emoji(b.level > 2 ? '🌟' : '⭐', big ? 7 : 5); e.position.set(0, (this.base.index[big ? 'L|' + c.name : `S|${c.name}|${b.id}`]?.h || 9) * o.scale.y + 4, 0); g.add(e); }
    return g;
  }
  async rise(i, k) { // 바닥판이 펴지고, 건물이 쑥 자라 말랑하게 출렁이며 자리를 잡아요
    const o = this.land[i][k]; if (!o) return; const { s, level, seat } = o.userData, big = s > this.m.size / 26, from = level > 1 ? .8 : 0, r = (big ? 11 : 5.4) * s; let shade = 0; this.focus(i, k === undefined ? 1 : .92);
    const pose = q => { const S = 1 - Math.exp(-6.2 * q) * Math.cos(10.5 * q) * (1 - q), wide = from ? 1 : Math.min(1, ease.out(Math.min(1, q * 3))), y = from + (1 - from) * S; o.scale.set(s * wide * (1 - (S - 1) * .45 * (q > .2)), Math.max(.01, s * y), s * wide * (1 - (S - 1) * .45 * (q > .2))); };
    if (calm) return; pose(0); await this.wait(.3); this.dust(o.position, big ? 16 : 9, r, big ? 2.6 : 1.7); this.ring(o.position, COLORS[seat], r * 2.3);
    await this.anim(1.25, (t, q) => { pose(q); if (q > .3 + shade * .25 && shade < 2) { shade++; this.r.shadowMap.needsUpdate = true; } }, t => t); o.scale.setScalar(s); this.r.shadowMap.needsUpdate = true; this.confetti(o.position, big ? 80 : 40);
  }
  showcase(on) { // 첫 화면과 끝 화면: 랜드마크가 모두 선 모습
    if (this.show) { for (const o of this.show) this.set.remove(o); this.show = null; } if (on) { this.show = []; this.m.board.forEach((c, i) => { if (c.kind !== 'city' || this.cells[i].sig?.includes('"mark"')) return; const o = this.building(i, { id: 'mark', seat: i % 4, level: 1 }, 0); if (o) { this.set.add(o); this.show.push(o); } }); } this.r.shadowMap.needsUpdate = true;
  }
  tagsFor(list) { const sig = JSON.stringify(list); if (sig === this.tagSig) return; this.tagSig = sig; while (this.tags.children.length) { const o = this.tags.children[0]; this.tags.remove(o); o.material.map.dispose(); o.material.dispose(); } list.forEach((x, i) => { const s = this.text(x.text, x.bg); s.scale.set(33, 14.5, 1); const { p } = this.at(i); s.position.set(p.x, 12, p.z); s.renderOrder = 6; this.tags.add(s); }); }
  // -------------------------------------------------------------- 표시
  clearMarks(key) { this.marks = this.marks.filter(m => { if (key && m.key !== key) return true; if (m.ring) { this.fx.remove(m.ring); m.ring.material.dispose(); } if (m.bob) this.fx.remove(m.bob); return false; }); }
  mark(key, i, color, emo, y = 13) {
    const m = { key }, s = this.m.size; if (color) { m.ring = new THREE.Mesh(this.quad ||= new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.ring.scale.set(s, s, 1); m.ring.rotation.x = -Math.PI / 2; m.ring.position.copy(this.at(i).p); m.ring.position.y += .25; this.fx.add(m.ring); }
    if (emo) { m.bob = this.emoji(emo, 11); this.put(m.bob, i, 0, y, 4); m.y = m.bob.position.y; this.fx.add(m.bob); } this.marks.push(m);
  }
  // -------------------------------------------------------------- 축제: 도시 위에 둥실 뜬 큰 모형, 만국기, 흩날리는 것들
  fair(i, f, lots) {
    const key = f && this.map === 'daegu' ? i + f.id : null, tall = lots?.find(b => b.id === 'mark');
    if (key !== this.fairKey) {
      if (this.fairG) { this.set.remove(this.fairG, this.fairArch); this.fairG = null; } this.fairKey = key; if (this.rain) this.rain.visible = false; if (!key) return;
      const o = this.model('F|' + f.id, 0, false), g = this.fairG = new THREE.Group(), s = this.m.size / 23.6; if (!o) { this.fairG = null; return; } for (const m of o.children) m.receiveShadow = false;
      g.add(o); g.scale.setScalar(s * 1.65); this.put(g, i, 0, 0, -this.m.size / 2 - 10 * s); g.userData = { a: g.rotation.y, y: 0, t: 0 }; this.fairArch = this.put(this.model('F|arch'), i, 0, 0, -this.m.size / 2 - .3); this.fairArch.scale.set(1.12, .9, 1); this.set.add(g, this.fairArch); this.r.shadowMap.needsUpdate = true; this.makeRain(f, g.position);
    }
    if (this.fairG) this.fairG.userData.to = tall ? (this.pack.index['L|' + this.m.board[i].name].h * (1 + (tall.level - 1) * .22) + 2) * this.m.size / 23.6 : 3;
  }
  stepFair(dt) {
    const g = this.fairG, u = g.userData; u.t += dt; u.y += (u.to - u.y) * Math.min(1, dt * 3); g.position.y = u.y + (calm ? 0 : Math.sin(u.t * 1.7) * .9); if (!calm) g.rotation.y = u.a + Math.sin(u.t * .8) * .3;
    const R = this.rain; if (!R?.visible) return; const o = this.conf.o; R.p.forEach((p, k) => { p.y += (R.up ? 7 : -8) * p.v * dt; if (p.y < 0) p.y += 52; if (p.y > 52) p.y -= 52; o.position.set(R.c.x + p.x + Math.sin(u.t * p.v + k) * 3, p.y, R.c.z + p.z + Math.cos(u.t * p.v + k) * 3); o.rotation.set(u.t * p.v + k, u.t * p.v * 1.3, k); o.scale.setScalar(p.s * Math.min(1, p.y / 6, (52 - p.y) / 6)); o.updateMatrix(); R.setMatrixAt(k, o.matrix); }); R.instanceMatrix.needsUpdate = true;
  }
  async fairShow(i, [kind, ...cast]) { // 축제 장면: 큰 모형이 쑥 솟고, 어울리는 것들이 달리고 춤추고 날려요
    this.paradeEnd(); const g = this.fairG, n = kind === 'boom' ? 5 : kind === 'dance' ? 8 : kind === 'run' ? 9 : 15, P = this.parade = { i, kind, t: 0, next: 0, list: [] };
    for (let k = 0; k < n; k++) { const s = this.emoji(cast[k % cast.length], .01); this.fx.add(s); P.list.push(s); }
    if (g) { const s = g.scale.x; this.puff(g.position); await this.anim(1.5, t => { g.scale.setScalar(Math.max(.01, s * t)); }, ease.back); g.scale.setScalar(s); }
  }
  stepParade(dt) {
    const P = this.parade, t = P.t += dt, n = P.list.length, K = this.k, on = Math.min(1, t / .9), z0 = -this.m.size / 2 - 6; const w = calm ? 0 : 1;
    P.list.forEach((s, k) => {
      let x, y, z, e = 1; const u = k / n;
      if (P.kind === 'run') { const L = 84; x = (u * L + t * 13 * w) % L - L / 2; y = 5 + Math.abs(Math.sin(t * 6 * w + k * 1.7)) * 3.4; z = (k % 2 ? 9 : 1); e = Math.min(1, (L / 2 - Math.abs(x)) / 7); }
      else if (P.kind === 'dance') { const a = u * 6.283 + t * .75 * w; x = Math.cos(a) * 23; z = z0 + 4 + Math.sin(a) * 15; y = 7 + Math.abs(Math.sin(t * 3.6 * w + k * 1.3)) * 5; }
      else { const H = 46, q = (u * 1.618 * 3 % 1 + t * (P.kind === 'fall' ? .13 : .1) * w) % 1; x = ((k * 7 % n) / (n - 1) - .5) * 74 + Math.sin(t * 1.3 * w + k) * 3; z = z0 + (k % 3 - 1) * 11 + 6; y = 3 + H * (P.kind === 'fall' ? 1 - q : q); e = Math.min(1, q * 7, (1 - q) * 7); }
      this.put(s, P.i, x * K, y * K, z * K); s.scale.setScalar(Math.max(.01, 9 * K * on * Math.max(0, e)));
    });
    if (P.kind === 'boom' && w && (P.next -= dt) < 0) { P.next = 1.1; const o = this.put(new THREE.Object3D(), P.i, (Math.random() - .5) * 46, 15 + Math.random() * 10, z0); this.confetti(o.position, 110); P.bang?.(); }
  }
  paradeEnd() { if (!this.parade) return; for (const s of this.parade.list) { this.fx.remove(s); s.material.dispose(); } this.parade = null; }
  makeRain(f, at) { // 꽃잎, 눈, 불빛
    if (calm) return; const N = 54; if (!this.rain) { const m = this.rain = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N); m.frustumCulled = false; this.scene.add(m); m.p = Array.from({ length: N }, () => ({ x: (Math.random() - .5) * 58, y: Math.random() * 52, z: (Math.random() - .5) * 58, v: .6 + Math.random() * .8, s: .5 + Math.random() * .5 })); }
    const m = this.rain, c = new THREE.Color(); m.c = at.clone(); m.up = f.up; for (let k = 0; k < N; k++) m.setColorAt(k, c.set(f.rain[k % f.rain.length])); m.instanceColor.needsUpdate = true; m.visible = true;
  }
  // -------------------------------------------------------------- 펫
  setPets(seats) {
    for (const p of this.pets) if (p) this.scene.remove(p.g); this.pets = seats.map((s, n) => {
      const g = new THREE.Group(), body = this.model('P|' + s.pet, 0, false, this.packs.pets), k = 1.9 * this.k; g.add(body);
      const d = new THREE.Mesh(this.disc ||= new THREE.CylinderGeometry(3.3, 3.6, .7, 28), this.mat.own[n]); d.position.y = .35; g.add(d); body.position.y = .6;
      const sh = new THREE.Mesh(this.blob ||= new THREE.CircleGeometry(4.2, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .2, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .12; g.add(sh); g.scale.setScalar(k);
      this.scene.add(g); const p = { g, body, sh, n, cell: s.cell }; return p;
    }); seats.forEach((s, n) => this.place(n, s.cell));
  }
  seat(n, i) { // 같은 칸에 여럿이면 나란히
    const here = this.pets.filter(p => p.cell === i).map(p => p.n).sort(), k = Math.max(0, here.indexOf(n)), c = Math.max(1, here.length), o = new THREE.Object3D(); this.put(o, i, (k - (c - 1) / 2) * (c > 3 ? 8.2 : 10) * this.k, 0, ((this.m.board[i].kind === 'city' ? 1 : -4) + (c > 1 && k % 2 ? 3.5 : 0)) * this.k); return o;
  }
  place(n, i) { const p = this.pets[n]; p.cell = i; for (const q of this.pets) if (q.cell === i && !q.busy) { const o = this.seat(q.n, i); q.g.position.copy(o.position); q.g.rotation.y = o.rotation.y; } }
  squash(p, q) { p.body.scale.set(1 - q * .55, 1 + q, 1 - q * .55); } // 늘어난 만큼 홀쭉하게
  async hop(n, from, to, d = .3, first = true, last = true) { // 웅크렸다가 폴짝, 닿으면 말랑
    const p = this.pets[n]; p.busy = true; p.cell = to; const a = p.g.position.clone(), b = this.seat(n, to), r0 = p.g.rotation.y, turn = near(Math.atan2(b.position.x - a.x, b.position.z - a.z) - r0), high = last ? 9.5 : 7.5; p.body.rotation.z = 0;
    if (first && !calm) await this.anim(.2, t => { this.squash(p, -.2 * t); p.g.rotation.y = r0 + turn * t * .6; }); const r1 = p.g.rotation.y, rest = near(r0 + turn - r1); this.follow(to);
    await this.anim(d * (last ? 1.18 : 1), (t, k) => { p.g.position.lerpVectors(a, b.position, k); const y = 4 * k * (1 - k); p.g.position.y += y * high; p.g.rotation.y = r1 + rest * ease.out(Math.min(1, k * 1.8)); p.sh.position.y = .12 - y * high / p.g.scale.y; p.sh.scale.setScalar(1 - y * .35); if (!calm) this.squash(p, Math.sin(k * Math.PI) * .15 - .2 * (Math.exp(-k * 12) + Math.exp((k - 1) * 12))); }, t => t);
    p.busy = false; this.dust(p.g.position, last ? 9 : 3, 6.5 * this.k, last ? 1.3 : .8); if (last) { this.ring(p.g.position, COLORS[n], 17 * this.k); this.jelly(p); } if (from !== to) this.settle(from);
  }
  jelly(p, q = .22) { if (calm) return; p.flex = (p.flex || 0) + 1; const me = p.flex; this.anim(.75, (t, k) => { if (p.flex === me) this.squash(p, -q * Math.exp(-4.2 * k) * Math.cos(15 * k)); }, t => t).then(() => { if (p.flex === me) { p.flex = 0; this.squash(p, 0); } }); }
  settle(i) { const l = this.pets.find(p => p.cell === i && !p.busy); if (l) this.place(l.n, i); }
  async flyTo(n, from, to) {
    const p = this.pets[n]; p.busy = true; p.cell = to; const a = p.g.position.clone(), b = this.seat(n, to), d = a.distanceTo(b.position); if (!this.pinned) { this.want.dist = this.reach(150); this.want.pitch = .8; }
    await this.anim(.8 + d / 260, (t, k) => { p.g.position.lerpVectors(a, b.position, t); p.g.position.y += Math.sin(k * Math.PI) * (30 + d * .16); p.g.rotation.y = b.rotation.y + k * Math.PI * 4; p.sh.visible = false; if (this.pinned) return; this.want.t.copy(p.g.position); if (k > .35) this.want.yaw = this.at(to).a; });
    p.sh.visible = true; p.busy = false; this.place(n, to); this.settle(from); this.focus(to); this.dust(p.g.position, 12, 8 * this.k, 1.6); this.ring(p.g.position, COLORS[n], 20 * this.k); this.jelly(p, .3);
  }
  cheer(n) { // 폴짝, 그리고 한 바퀴 돌며 폴짝
    const p = this.pets[n]; if (!p || p.busy) return; p.busy = true; const y = p.g.position.y, r = p.g.rotation.y; p.body.rotation.z = 0;
    this.anim(1.15, (t, k) => { const j = k < .45 ? k / .45 : (k - .45) / .55, h = 4 * j * (1 - j); p.g.position.y = y + h * (k < .45 ? 4 : 7.5); p.sh.position.y = .12 - (p.g.position.y - y) / p.g.scale.y; if (k >= .45) p.g.rotation.y = r + ease.inout(j) * Math.PI * 2; if (!calm) this.squash(p, h * .13 - .16 * (Math.exp(-j * 11) + Math.exp((j - 1) * 11))); }, t => t).then(() => { p.g.position.y = y; p.g.rotation.y = r; p.sh.position.y = .12; p.busy = false; this.jelly(p, .16); });
  }
  sad(n) { const p = this.pets[n]; if (!p || p.busy) return; p.busy = true; this.anim(1, (t, k) => { p.body.rotation.z = Math.sin(k * Math.PI * 5) * .13 * (1 - k); if (!calm) this.squash(p, -.12 * Math.sin(k * Math.PI)); }).then(() => { p.body.rotation.z = 0; p.busy = false; }); }
  // -------------------------------------------------------------- 카메라
  focus(i, zoom = 1) { if (this.pinned) return; this.over = false; this.tags.visible = false; this.spin = 0; this.fast = 0; const { a, p } = this.at(i); this.shift = 1; this.offset(); this.want.t.set(p.x, 7 * this.k, p.z); const e = 9 * this.k; this.want.t.x += -Math.sin(a) * 7 + Math.cos(a) * e; this.want.t.z += -Math.cos(a) * 7 - Math.sin(a) * e; this.want.yaw = a; this.want.pitch = .6; this.want.dist = this.reach(128 * this.k) * zoom; }
  follow(i) { if (this.pinned) return; this.focus(i); this.want.dist *= 1.12; this.fast = .46; }
  overview(on) { this.over = on; if (!on) return; this.tags.visible = true; this.spin = 0; this.fast = 0; this.shift = 0; this.offset(); const a = this.w / this.h, h = this.m.h + 26; this.want.t.set(0, 0, 6); this.want.yaw = 0; this.want.pitch = 1.05; this.want.dist = h * 1.12 / Math.tan(this.cam.fov * Math.PI / 360) / Math.min(1, a * 1.02); }
  orbit(up) { this.over = this.pinned = false; if (this.tags) this.tags.visible = false; this.shift = up ?? 0; this.offset(); this.spin = calm ? 0 : .06; this.fast = 1; this.want.t.set(0, 4, 0); this.want.pitch = .42; const a = this.w / this.h; this.want.dist = (this.m.h + 96) / Math.min(1, a * .9 + .28) * 1.35; }
  pick(x, y) { const r = this.ray ||= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); const p = r.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -TOP), V()); if (!p) return null; const i = this.cells.findIndex((c, i) => { const q = this.at(i).p; return Math.max(Math.abs(q.x - p.x), Math.abs(q.z - p.z)) < this.step / 2; }); return i < 0 ? null : i; }  // -------------------------------------------------------------- 낮과 밤
  night(on, soft = false) {
    const m = this.m, d = m.dark, U = this.sky.material.uniforms, S = this.sun, H = this.hemi, low = on && !d ? '#50588f' : m.sky[1]; this.scene.fog ||= new THREE.Fog(low, 520, 1700);
    const col = [[U.a.value, on && !d ? '#16204f' : m.sky[0]], [U.b.value, low], [this.scene.fog.color, low], [H.color, on ? '#9fb0f0' : d ? '#eef0ff' : '#ffffff'], [H.groundColor, on ? '#5a5a88' : d ? '#8a90c0' : m.id === 'dune' ? '#d79a5c' : '#b9cfa0'], [S.color, on ? '#c4d0ff' : d ? '#fff4ea' : m.id === 'dune' ? '#ffd9a0' : '#fff0d2']].map(([c, to]) => [c, c.clone(), new THREE.Color(to)]);
    const h0 = H.intensity, s0 = S.intensity, h1 = on ? 1.35 : d ? 2.3 : 1.75, s1 = on ? 1.1 : d ? 1.9 : 2.5, me = this.dusk = (this.dusk || 0) + 1, put = t => { if (this.dusk !== me) return; for (const [c, a, b] of col) c.lerpColors(a, b, t); H.intensity = h0 + (h1 - h0) * t; S.intensity = s0 + (s1 - s0) * t; };
    if (soft && !calm) { this.anim(1.6, put); return; } put(1); const c = S.shadow.camera, e = m.h + 60; S.position.set(130, 260, 150); c.left = c.bottom = -e; c.right = c.top = e; c.near = 20; c.far = 700; c.updateProjectionMatrix(); this.r.shadowMap.needsUpdate = true;
  }
  // -------------------------------------------------------------- 주사위
  makeDice() {
    const S = 7, g = new THREE.BoxGeometry(S, S, S, 8, 8, 8), P = g.attributes.position, N = g.attributes.normal, r = 1.5, h = S / 2 - r;
    for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)), c = v.clone().clamp(V(-h, -h, -h), V(h, h, h)), d = v.clone().sub(c).normalize(); v.copy(c).addScaledVector(d, r); P.setXYZ(i, v.x, v.y, v.z); N.setXYZ(i, d.x, d.y, d.z); }
    const pips = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
    this.dieMats = COLORS.map(col => [2, 5, 1, 6, 3, 4].map(v => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d'); q.fillStyle = col; q.fillRect(0, 0, 128, 128); for (const [x, y] of pips[v]) { q.fillStyle = v === 1 ? '#ffe066' : '#fff'; q.beginPath(); q.arc(64 + x * 30, 64 + y * 30, v === 1 ? 21 : 12.5, 0, 7); q.fill(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshLambertMaterial({ map: t }); }));
    this.dice = [0, 1].map(() => { const m = new THREE.Mesh(g, this.dieMats[0]); m.visible = false; this.scene.add(m); const s = m.sh = new THREE.Mesh(new THREE.CircleGeometry(5.4, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.visible = false; this.scene.add(s); return m; });
  }
  async roll(n, a, b, power = 1) {
    this.dieT = (this.dieT || 0) + 1; const i = this.pets[n].cell, up = { 1: [0, 0], 6: [Math.PI, 0], 2: [0, Math.PI / 2], 5: [0, -Math.PI / 2], 3: [-Math.PI / 2, 0], 4: [Math.PI / 2, 0] }, k = this.k; this.focus(i); const floor = (d) => 4 * k - .4;
    const runs = [a, b].map((v, j) => {
      const m = this.dice[j], from = this.put(new THREE.Object3D(), i, (j ? 9 : -9) * k, 16 + power * 7, 52 * k).position, to = this.put(new THREE.Object3D(), i, (j ? 6.4 : -6.4) * k, floor(), 27 * k).position; m.material = this.dieMats[n]; m.visible = m.sh.visible = true; m.scale.setScalar(k * 1.25); let hit = 0;
      const yaw = this.at(i).a + (Math.random() - .5) * .7, end = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(up[v][0], 0, up[v][1]))), ax = V(Math.random() - .5, .3, Math.random() - .5).normalize(), turns = 9 + power * 3 + j * 2;
      return this.anim(1.2 + j * .12, (t, q) => { m.position.lerpVectors(from, to, ease.out(q)); const h = q < .5 ? 1 - (q / .5) ** 2 : q < .8 ? .34 * (1 - ((q - .65) / .15) ** 2) : .1 * (1 - ((q - .9) / .1) ** 2); m.position.y = to.y + Math.max(0, h) * (from.y - to.y); m.quaternion.copy(end).premultiply(new THREE.Quaternion().setFromAxisAngle(ax, (1 - ease.out(q)) * turns)); const f = Math.max(0, h); m.sh.position.set(m.position.x, to.y - 4.1 * k, m.position.z); m.sh.scale.setScalar(k * (1.1 - f * .5)); m.sh.material.opacity = .3 - f * .2;
        if (q > [.5, .8, 9][hit]) { this.dust(m.sh.position, hit ? 3 : 6, 6 * k, hit ? .8 : 1.3); hit++; } }, t => t);
    }); await Promise.all(runs); if (a !== b) for (const m of this.dice) this.anim(.45, (t, q) => m.scale.setScalar(k * 1.25 * (1 + Math.sin(q * Math.PI) * .13)), t => t);
  }
  async twin(n) { const at = this.dice[0].position.clone().add(this.dice[1].position).multiplyScalar(.5); this.confetti(at, 160); this.cheer(n); await Promise.all(this.dice.map((m, j) => { const y = m.position.y, s = this.k * 1.25, r = m.rotation.y; return this.anim(.95, (t, k) => { m.position.y = y + Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k * .55) * 13 * this.k; m.scale.setScalar(s * (1 + Math.sin(k * Math.PI) * .28)); m.sh.scale.setScalar(this.k * (1.1 - (m.position.y - y) / this.k * .03)); }, t => t).then(() => { m.position.y = y; m.scale.setScalar(s); }); })); }
  hideDice(soft) { // 뿅 줄어들며 사라져요
    const me = this.dieT = (this.dieT || 0) + 1, off = () => { if (this.dieT === me) for (const d of this.dice) d.visible = d.sh.visible = false; }; if (!soft || !this.dice[0].visible) return off();
    const s = this.dice[0].scale.x; this.anim(.35, t => { if (this.dieT === me) for (const d of this.dice) { d.scale.setScalar(Math.max(.01, s * (1 - t))); d.sh.scale.setScalar(Math.max(.01, s * .9 * (1 - t))); } }).then(off);
  }
  // -------------------------------------------------------------- 반짝이
  makeConfetti() { const N = 160, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N); m.frustumCulled = false; m.visible = false; const c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, c.set(['#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7', '#f783ac', '#ffffff'][i % 6])); this.scene.add(m); this.conf = { m, N, life: 0, p: Array.from({ length: N }, () => ({ x: V(), v: V(), r: 0 })), o: new THREE.Object3D(), n: 0 }; }
  confetti(at, n = 90) { if (calm) return; const c = this.conf; c.n = Math.min(c.N, n); c.life = 1.9; c.m.visible = true; for (let i = 0; i < c.N; i++) { const p = c.p[i], a = Math.random() * 6.3, s = 9 + Math.random() * 22; p.x.copy(at); p.x.y += i < c.n ? 9 : -999; p.v.set(Math.cos(a) * s, 24 + Math.random() * 26, Math.sin(a) * s); p.r = Math.random() * 6; } }
  stepConfetti(dt) { const c = this.conf; c.life -= dt; for (let i = 0; i < c.N; i++) { const p = c.p[i]; p.v.y -= 42 * dt; p.v.multiplyScalar(1 - dt * 1.2); p.x.addScaledVector(p.v, dt); c.o.position.copy(p.x); c.o.rotation.set(p.r + c.life * 7, p.r * 2 + c.life * 5, 0); c.o.scale.setScalar(Math.min(1, c.life * 2)); c.o.updateMatrix(); c.m.setMatrixAt(i, c.o.matrix); } c.m.instanceMatrix.needsUpdate = true; if (c.life <= 0) c.m.visible = false; }
  puff(p) { this.dust(p, 14, 13 * this.k, 2); this.confetti(p, 20); }
  makeDust() { // 몽글몽글 먼지, 바닥에 퍼지는 동그라미, 차례인 말 밑의 빛
    const N = 60, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#6b6259' }), N), o = new THREE.Object3D(); m.frustumCulled = false; m.visible = false; m.setColorAt(0, new THREE.Color('#fff')); o.scale.setScalar(0); o.updateMatrix(); for (let k = 0; k < N; k++) m.setMatrixAt(k, o.matrix); this.scene.add(m); this.dst = { m, N, o, k: 0, live: 0, c: new THREE.Color(), p: Array.from({ length: N }, () => ({ t: 9, d: 1 })) };
    const g = new THREE.RingGeometry(.86, 1, 56); this.rings = Array.from({ length: 6 }, () => { const e = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); e.rotation.x = -Math.PI / 2; e.visible = false; this.scene.add(e); return e; }); this.ringN = 0;
    this.halo = new THREE.Mesh(new THREE.RingGeometry(4.25, 5.2, 48), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); this.halo.rotation.x = -Math.PI / 2; this.halo.visible = false; this.scene.add(this.halo); const s = this.emoji('⭐'); s.visible = false; this.scene.add(s);
  }
  turnOf(n) { this.who = n; if (n >= 0) this.halo.material.color.set(COLORS[n]).lerp(new THREE.Color('#fff'), .25); }
  dust(at, n, r, size = 1) { if (calm) return; const D = this.dst, tint = this.map === 'dune' ? '#f4d9a8' : this.map === 'hive' ? '#dfe3ff' : '#fff7ea', a0 = Math.random() * 6.3; D.c.set(tint); for (let i = 0; i < n; i++) { const k = D.k = (D.k + 1) % D.N, a = a0 + i / n * 6.283 + Math.random() * .4, p = D.p[k]; p.x = at.x; p.y = at.y + .6; p.z = at.z; p.vx = Math.cos(a) * r; p.vz = Math.sin(a) * r; p.s = size * (.7 + Math.random() * .6); p.t = 0; p.d = .6 + Math.random() * .35; D.m.setColorAt(k, D.c); } D.m.instanceColor.needsUpdate = true; D.live = 1; D.m.visible = true; }
  stepDust(dt) { const D = this.dst, o = D.o; D.live -= dt; for (let k = 0; k < D.N; k++) { const p = D.p[k]; if (p.t > p.d) continue; p.t += dt; const q = Math.min(1, p.t / p.d), e = ease.out(q); o.position.set(p.x + p.vx * e, p.y + e * p.s * 1.6, p.z + p.vz * e); o.scale.setScalar(p.s * Math.min(1, q * 6) * (1 - q * q) + .0001); o.updateMatrix(); D.m.setMatrixAt(k, o.matrix); } D.m.instanceMatrix.needsUpdate = true; if (D.live <= 0) D.m.visible = false; }
  ring(at, color, r) { if (calm) return; const e = this.rings[this.ringN = (this.ringN + 1) % 6], me = e.userData.n = (e.userData.n || 0) + 1; e.material.color.set(color); e.position.set(at.x, at.y + .5, at.z); e.visible = true; this.anim(.8, (t, k) => { if (e.userData.n !== me) return; const s = r * (.25 + .75 * ease.out(k)); e.scale.set(s, s, 1); e.material.opacity = .8 * (1 - k); }, t => t).then(() => { if (e.userData.n === me) e.visible = false; }); }
  // -------------------------------------------------------------- 모래벌레와 꼬물이
  makeWorm() {
    const g = new THREE.Group(), skin = new THREE.MeshLambertMaterial({ color: '#b98a5e' }), skin2 = new THREE.MeshLambertMaterial({ color: '#d8ad7c' }), dark = new THREE.MeshBasicMaterial({ color: '#4a1f2a' }), white = new THREE.MeshLambertMaterial({ color: '#fff6e2' }), black = new THREE.MeshBasicMaterial({ color: '#2b1c1c' });
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(6.4, 3.1, 10, 22), i % 2 ? skin : skin2); m.rotation.x = Math.PI / 2; m.position.y = i * 4.6; g.add(m); }
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 5, 2, 22), dark); mouth.position.y = 37.6; g.add(mouth); for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(1, 3.4, 6), white), a = i / 12 * 6.283; t.position.set(Math.cos(a) * 5.6, 40, Math.sin(a) * 5.6); t.rotation.set(Math.sin(a) * -.5, 0, Math.cos(a) * .5); g.add(t); }
    for (const x of [-3.6, 3.6]) { const e = new THREE.Mesh(new THREE.SphereGeometry(2.3, 14, 10), white), q = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8), black); e.position.set(x, 31, 8.4); q.position.set(x, 31, 10.2); g.add(e, q); } return g;
  }
  async worm(cells) { this.focus(cells[0], 1.25); await this.wait(.5); await Promise.all(cells.map(async i => { const w = this.makeWorm(); this.put(w, i, 0, -46, -2); this.scene.add(w); const y = w.position.y; this.dust(this.at(i).p, 14, 13 * this.k, 2.6); await this.anim(1.7, (t, k) => { w.position.y = y + Math.sin(k * Math.PI) * 46 * this.k; w.rotation.y = Math.sin(k * 5) * .35; w.rotation.z = Math.sin(k * 9) * .08; }); this.scene.remove(w); w.traverse(o => o.geometry?.dispose()); })); }
  bug(i) { // 레이더에 보이는 꼬물이
    if (!this.kk) { const g = this.kk = new THREE.Group(), c = new THREE.MeshLambertMaterial({ color: '#7bd65f' }), w = new THREE.MeshLambertMaterial({ color: '#fff' }), k = new THREE.MeshBasicMaterial({ color: '#222' }), s = (r, m, x, y, z) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); o.position.set(x, y, z); g.add(o); }; s(4, c, 0, 3.6, 0); s(3, c, 0, 2.6, -5); s(2.1, c, 0, 1.9, -9); for (const x of [-1.6, 1.6]) { s(1.3, w, x, 5, 3); s(.7, k, x, 5.1, 4); s(.8, c, x * 1.5, 8.6, 0); } this.scene.add(g); }
    this.kk.visible = i !== null; if (i !== null) this.put(this.kk, i, 6 * this.k, 0, -1);
  }
  // -------------------------------------------------------------- 펫 사진 (고르기 화면용)
  photos(ids) {
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, 1, 100), t = new THREE.WebGLRenderTarget(160, 160, { samples: 4, colorSpace: THREE.SRGBColorSpace }), out = {}, px = new Uint8Array(160 * 160 * 4), cv = document.createElement('canvas'), q = cv.getContext('2d'); cv.width = cv.height = 160;
    s.add(new THREE.HemisphereLight('#fff', '#c8b0a0', 1.9)); const d = new THREE.DirectionalLight('#fff', 1.3); d.position.set(4, 8, 9); s.add(d); const old = this.r.getClearAlpha(); this.r.setClearAlpha(0);
    for (const id of ids) { const o = this.model('P|' + id, 0, false, this.packs.pets), h = this.packs.pets.index['P|' + id].h; s.add(o); o.rotation.y = -.35; c.position.set(0, h * .62, h * 2.5); c.lookAt(0, h * .5, 0); this.r.setRenderTarget(t); this.r.clear(); this.r.render(s, c); this.r.readRenderTargetPixels(t, 0, 0, 160, 160, px); const im = q.createImageData(160, 160); for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) { const a = ((159 - y) * 160 + x) * 4, b = (y * 160 + x) * 4; for (let k = 0; k < 3; k++) { const v = px[a + k] / 255; im.data[b + k] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); } im.data[b + 3] = px[a + 3]; } q.putImageData(im, 0, 0); out[id] = cv.toDataURL('image/png'); s.remove(o); }
    this.r.setRenderTarget(null); this.r.setClearAlpha(old); t.dispose(); return out;
  }
}
