// 화면 글씨와 단추, 그리고 규칙(engine)과 그림(world)을 이어 주는 곳
import { MAPS, PETS, HAND, ZONES, COLORS, TOUR, FAIRS, FAIR_ACT, FAIR_SHOW, won } from './data.js';
import { Game } from './engine.js';
import { World } from './world.js';
import { unlock, play, music, setSound } from './sound.js';
import { stage, fit, spot, size } from './stage.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const opt = Object.assign({ sfx: true, bgm: true, fast: false, land: true }, store.get('kk-opt')); stage.land = opt.land; fit();
const setup = Object.assign({ minutes: 20, seats: [{ pet: 'dodal', who: 1 }, { pet: 'ddubi', who: 2 }, { pet: 'buki', who: 2 }, { pet: 'geundae', who: 0 }] }, store.get('kk-setup2'), { map: 'daegu' }); // who: 0 없음, 1 사람, 2 컴퓨터
let world, photo = {}, game = null, paused = false, loading = null, began = false;
const pet = id => PETS.find(p => p.id === id);
function known(seats) { for (const s of seats) if (!pet(s.pet)) { const p = PETS.find(x => !seats.some(q => q.pet === x.id)); s.pet = p.id; if (s.name) s.name = p.name; } return seats; } // 옛 말은 새 캐릭터로
known(setup.seats);
addEventListener('pointerdown', unlock, true); addEventListener('contextmenu', e => e.preventDefault());

// ---------------------------------------------------------------- 고르기 판
function dock(node) { const d = $('dock'), old = d.querySelector('.sheet:not(.bye)'); if (node || !old) d.replaceChildren(...(node ? [node] : [])); else { old.inert = true; leave(old); } document.body.classList.toggle('has-dock', !!node); if (world) { world.cover = node ? size(node) : null; world.offset(); } }
function leave(e, ms = 260) { if (!e?.isConnected || e.classList.contains('bye')) return; e.classList.add('bye'); setTimeout(() => e.remove(), ms); } // 뚝 사라지지 않고 스르르
function sheet(s, title, text, extra = '') { const e = el('div', 'sheet'); e.style.setProperty('--c', COLORS[s.i]); e.append(el('div', 'head', `<img src="${photo[s.pet]}" alt=""><div class="grow"><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</div>${extra}`)); return e; }
function button(cls, html, fn) { const b = el('button', cls, html); b.onclick = () => { play('tap'); fn(); }; return b; }
let tipTimer; function say(t) { const s = $('say'); s.textContent = t; s.classList.add('on'); clearTimeout(tipTimer); tipTimer = setTimeout(() => s.classList.remove('on'), 2600); }

// ---------------------------------------------------------------- 규칙이 부탁하는 일들
const AUTO = 6; // 이만큼(초) 안 누르면 주사위가 저절로 굴러가요. 카드가 있으면 2초 더
const view = {
  async wait(t) { await world.wait(t); while (paused) await sleep(120); },
  say, sound: play,
  async tell(icon, title, text, o = {}) {
    if (o.cells?.length) { world.clearMarks('tell'); for (const i of o.cells) world.mark('tell', i, '#ffe14d'); if (o.cells.length > 1) world.overview(true); else world.focus(o.cells[0], 1.15); world.fast = 1.05; await this.wait(1); }
    const c = el('div', 'card', `<div class="i">${icon}</div><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}`); if (o.color !== undefined) c.style.borderColor = COLORS[o.color]; $('center').replaceChildren(c);
    if (o.party) { play('win'); const p = game && world.pets[game.s.turn]; if (p) { world.confetti(p.g.position); world.cheer(p.n); } }
    let skip; const tap = new Promise(r => { skip = r; }); c.onclick = skip; await Promise.race([this.wait((o.t || 2) + .5), tap]); leave(c); world.clearMarks('tell'); if (o.cells?.length && game) { world.focus(world.pets[game.s.turn].cell); world.fast = 1.05; await this.wait(.8); } while (paused) await sleep(120);
  },
  async fair(f, cell, act) { // 축제: 이름이 먼저 뜨고, 천천히 그곳으로 가서, 장면이 펼쳐진 다음에 설명이 나와요
    const g = game, on = () => game === g, met = store.get('kk-fair') || {}; met[f.id] = 1; store.set('kk-fair', met); dock(null); document.querySelector('.tour')?.remove(); $('center').replaceChildren(); await this.wait(.6); if (!on()) return;
    const top = el('div', 'gala', `<small>🎪 ${f.month}월에는 축제가 열려요</small><b>${f.icon} ${f.name}</b><span>📍 ${f.where}</span>`), land = stage.w > stage.h; $('center').replaceChildren(top); document.body.classList.add('festa'); play('win'); await this.wait(2.4); if (!on()) return galaEnd();
    world.focus(cell, land ? 1.02 : 1.05); { const { a } = world.at(cell), d = 9 * world.k; world.want.t.x -= Math.sin(a) * d; world.want.t.z -= Math.cos(a) * d; world.want.pitch = .5; } world.want.t.y += land ? 5 : 3; const tall = g.lots(cell).some(b => b.id === 'mark'); if (tall) { world.want.t.y += 9; world.want.dist *= 1.15; } world.fast = 1.35; await this.wait(1.5); if (!on()) return galaEnd(); // 천천히 옮겨 가기
    world.night(!!f.night, true); top.classList.add('here'); await this.wait(1.5); if (!on()) return galaEnd();
    world.fair(cell, f, g.lots(cell)); play(f.night ? 'fly' : 'double'); await world.fairShow(cell, FAIR_SHOW[f.id]); if (!on()) return galaEnd(); if (world.parade) world.parade.bang = () => play('rumble'); play('win'); world.confetti(world.at(cell).p, 110); await this.wait(2.4); if (!on()) return galaEnd();
    const c = el('div', 'fair news', `<div class="grow"><p class="line">${f.line}</p><div class="do"><span>${fairAt(f)}</span><span>${act[0]} ${act[1]}</span></div></div>`), human = g.seats.some(s => !s.cpu); let ok; const tap = new Promise(r => { ok = r; }); c.append(button('go', '알았어요', () => ok())); $('center').append(c);
    await Promise.race([this.wait(human ? 11 : 4), tap]); while (paused) await sleep(120); galaEnd();
  },
  async fairEnd() { if (!game) return; world.paradeEnd(); world.focus(world.pets[game.s.turn].cell); world.fast = 1.2; await this.wait(1.9); }, // 천천히 돌아오기
  async card(n, icon, title, text, kind) { play('card'); const c = el('div', 'card deck flip', `<span class="kind">${kind}</span><div class="i">${icon}</div><h2>${title}</h2><p>${text}</p>`); $('center').replaceChildren(c); let skip; const tap = new Promise(r => { skip = r; }); await this.wait(.75); c.onclick = skip; await Promise.race([this.wait(2.7), tap]); leave(c); },
  async secret(n, icon, title, text) { // 친구 몰래 보는 쪽지
    const s = game.seats[n]; if (s.cpu) { say(`${s.name}: 어… 등이 간질간질?`); return this.wait(1); }
    if (game.seats.filter(x => !x.cpu).length < 2) return this.tell(icon, title, text, { t: 2.6 });
    await new Promise(done => { const e = sheet(s, '쉿! ' + s.name + '만 보세요', '친구들은 눈을 감아요'); e.append(button('go', '몰래 보기 👀', () => { const f = sheet(s, icon + ' ' + title, text); f.append(button('wide', '봤어요', done)); dock(f); })); dock(e); }); dock(null);
  },
  async think() { await this.wait(.55); },
  ask(n, q) {
    const s = game.seats[n], cell = q.cell === undefined ? null : game.board[q.cell]; if (cell) world.focus(q.cell);
    return new Promise(done => {
      const end = id => { dock(null); done(id); }, lots = cell && game.lots(q.cell), dots = cell ? '<div class="lots" aria-hidden="true">' + [0, 1, 2].map(k => `<i style="${lots[k] ? `background:${COLORS[lots[k].seat]};border-color:${COLORS[lots[k].seat]}` : ''}"></i>`).join('') + '</div>' : '';
      const reg = cell && MAPS[game.s.map].regions[cell.region];
      const e = sheet(s, q.kind === 'build' ? `${cell.icon} ${cell.name}` : q.title, q.kind === 'build' ? (q.nth ? '하나 더 지을까요? 🚩는 통행료' : `${reg.icon} ${reg.name} · 🚩는 통행료`) : q.text || '', dots), box = el('div', 'opts' + (q.kind === 'build' ? (q.options.length < 4 ? ' three' : ' four') : q.options.length > 4 ? ' three' : ''));
      if (q.kind === 'choose' && q.options.length === 3) box.classList.add('three');
      for (const o of q.options) {
        if (o.id === 'pass') continue; const t = o.t; let html = `<span class="i">${t ? t.icon : o.icon || ''}</span><b>${t ? t.name : o.label}</b>`;
        if (o.price !== undefined) html += `<em>${won(o.price)}</em>`; if (t) html += `<small>🚩${won(o.toll)}</small>`; else if (o.sub) html += `<small>${o.sub}</small>`;
        const b = button('opt' + (o.off ? ' off' : '') + (o.sale ? ' sale' : ''), html, () => o.off ? say('돈이 조금 모자라요') : end(o.id)); box.append(b);
      }
      e.append(box); if (q.kind === 'build') e.append(button('wide', '✋ 안 지을래', () => end('pass'))); else if (q.kind === 'grow') e.append(button('wide', '✋ 안 키울래', () => end('pass'))); dock(e);
    });
  },
  async turn(n) { // 앞 친구 일이 끝난 걸 보고 나서 천천히 넘어가요
    const s = game.seats[n]; if (began) await this.wait(.7); began = true; $('center').replaceChildren(); world.hideDice(); world.focus(s.cell); world.turnOf(n); this.refresh(game); play('turn');
    const b = el('div', 'banner', `<img src="${photo[s.pet]}" alt="">${s.name} 차례!`); b.style.setProperty('--c', COLORS[n]); $('center').replaceChildren(b); await this.wait(s.cpu ? 1.25 : 1.45); leave(b);
  },
  async roll(n, q) {
    const s = game.seats[n]; world.focus(s.cell); if (q.cpu) { await this.wait(.5); return q.card ? { card: q.card } : { zone: q.zone }; }
    return new Promise(done => {
      const e = sheet(s, s.trapped ? (MAPS[game.s.map].escape.rest ? '더블이면 바로 출발!' : '더블이 나오면 탈출!') : s.name + ', 굴려요!', s.fate ? '👁️ 미리 본 숫자가 나와요' : '막대를 톡 멈춰요!'), z = el('div', 'swing', ZONES.map(x => `<i><b>${x.icon} ${x.name}</b>${x.range[0]}~${x.range[1]}칸</i>`).join('') + '<span class="pin"></span>');
      const pin = z.lastChild, t0 = performance.now() - Math.random() * 900, at = () => .5 - .5 * Math.cos((performance.now() - t0) / 1050 * Math.PI); let over = false, lit = -1; // 막대는 1초 남짓에 한 번 건너가요
      let wide = 0; const show = p => { wide ||= z.clientWidth; pin.style.translate = (.02 + p * .96) * wide + 'px'; const k = Math.min(2, Math.floor(p * 3)); if (k !== lit) { lit = k; [...z.children].forEach((c, i) => c.classList.toggle('on', i === k)); } return k; };
      const swing = () => { if (over || !z.isConnected) return; show(at()); requestAnimationFrame(swing); }; if (!s.fate) requestAnimationFrame(swing);
      const stop = () => { if (over || paused || !e.isConnected) return; over = true; const zone = s.fate ? 1 : show(at()); z.classList.add('hit'); play('gift'); go.disabled = true; go.textContent = s.fate ? '데굴데굴!' : `${ZONES[zone].icon} ${ZONES[zone].name}!`; setTimeout(() => { dock(null); done({ zone }); }, s.fate ? 150 : 480); };
      const go = el('button', 'go roll auto', '🎲 굴리기!'); for (const b of [go, z]) b.addEventListener('pointerdown', x => { x.preventDefault(); stop(); }); go.onclick = stop; // 누르는 순간 바로 멈춰요
      const all = s.hand.length ? AUTO + 2 : AUTO; let left = all, was = performance.now(); const tick = setInterval(() => { // 가만히 있으면 저절로 굴러가요
        const now = performance.now(), d = Math.min(.5, (now - was) / 1000); was = now; if (over || !e.isConnected) return clearInterval(tick); if (paused || document.hidden || $('screen').children.length) return; left -= d;
        go.style.setProperty('--left', Math.max(0, left / all)); if (left <= 3) go.innerHTML = `🎲 굴리기! <small>${Math.max(1, Math.ceil(left))}</small>`; if (left <= 0) stop();
      }, 100); e.addEventListener('pointerdown', () => { if (over) return; left = all; go.textContent = '🎲 굴리기!'; });
      if (s.hand.length) { const h = el('div', 'hand'); s.hand.forEach(id => { const c = HAND[id], use = q.can && !['shield', 'hammer', 'party'].includes(id); h.append(button(use ? '' : 'keep', `<span class="i">${c.icon}</span><span>${c.name}<small>${c.text}</small></span>`, () => { if (over) return; if (!use) { say(q.can ? c.name + ': ' + c.text : '지금은 못 써요'); return; } over = true; dock(null); done({ card: id }); })); }); e.append(h); }
      if (!s.fate) e.append(z); e.append(go); dock(e);
    });
  },
  async dice(n, a, b, zone) { play('dice'); await world.roll(n, a, b, zone); const s = el('div', 'sum', a + b); s.style.setProperty('--c', COLORS[n]); $('center').replaceChildren(s); if (a === b) { play('double'); s.remove(); const d = el('div', 'twin', `<i></i><b>더블!</b><span>${a} + ${b}</span>`); d.style.setProperty('--c', COLORS[n]); $('center').replaceChildren(d); navigator.vibrate?.([60, 50, 90]); await world.twin(n); await this.wait(.8); leave(d); } else await this.wait(1); leave(s); world.hideDice(true); },
  async hop(n, from, to, k, all) { play('hop', k); await world.hop(n, from, to, all > 8 ? .29 : .35, !k, k === all - 1); },
  async fly(n, from, to) { play('fly'); await world.flyTo(n, from, to); },
  arrive(n, i) { world.focus(i); world.place(n, i); play('tap'); const c = game.board[i], seen = game.s.seen ||= {}; if (TOUR[c.name] && !seen[c.name]) { seen[c.name] = 1; tour(c); } },
  async raise(i, k) { this.land(i); play('build'); await world.rise(i, k); await this.wait(.35); },
  land(i, up) { const o = game.owner(i); world.sync(i, game.lots(i), o === null ? null : o); if (up) world.confetti(world.at(i).p, 40); },
  money(n, v) { const c = $('chips').children[n]; if (!c) return; if (v > 0 && performance.now() < (c.wait || 0)) setTimeout(() => this.got(n, v, c), c.wait - performance.now()); else this.got(n, v, c); if (v <= -30) world.sad(n); else if (v >= 50) world.cheer(n); },
  got(n, v, c) { if (!c.isConnected) return; pop(c, (v > 0 ? '+' : '−') + won(Math.abs(v)), v < 0 ? ' minus' : ''); if (v > 0) { play('coin'); c.classList.remove('got'); void c.offsetWidth; c.classList.add('got'); } },
  coins(from, to) { // 동전이 줄지어 날아가요
    const a = $('chips').children[from], b = $('chips').children[to]; play('coin'); if (!a || !b || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const mid = e => { const r = e.getBoundingClientRect(); return spot(r.left + r.width / 2, r.top + r.height / 2); }, [x, y] = mid(a), [X, Y] = mid(b); b.wait = performance.now() + 850;
    for (let i = 0; i < 6; i++) { const e = el('div', 'coin', '🪙'); $('pops').append(e); const up = stage.h * .16 + i * 7, at = (px, py, s, o) => ({ transform: `translate(${px}px,${py}px) translate(-50%,-50%) scale(${s})`, opacity: o }); e.animate([at(x, y, .4, 0), { ...at(x + (X - x) * .12, y + up * .6, 1.15, 1), offset: .18 }, { ...at((x + X) / 2, Math.max(y, Y) + up, 1.25, 1), offset: .5 }, { ...at(X - (X - x) * .1, Y + up * .5, 1.05, 1), offset: .84 }, at(X, Y, .5, .2)], { duration: 850, delay: i * 75, easing: 'cubic-bezier(.45,.1,.5,.95)', fill: 'both' }).onfinish = () => e.remove(); }
  },
  gain(n, icon, text) { const c = $('chips').children[n]; if (!c) return; pop(c, icon + ' ' + text, ' gain'); },
  async wheel(n, title, list, k) {
    const c = el('div', 'card', `<div class="i">🎯</div><h2>${title}</h2><div class="reel"><div>${Array.from({ length: 24 }, (_, i) => `<span>${i === 21 ? list[k] : list[(i * 7 + 3) % list.length]}</span>`).join('')}</div></div>`); $('center').replaceChildren(c); await sleep(60); c.querySelector('.reel div').style.transform = `translateY(-${58 * 21}px)`; for (let i = 0; i < 12; i++) setTimeout(() => play('hop', i), i * i * 13); await this.wait(2.3); play('win'); await this.wait(.9); leave(c);
  },
  async worm(cells) { play('rumble'); await world.worm(cells); }, async night(on) { world.night(on, true); await this.wait(.6); },
  refresh(g) {
    const box = $('chips'); g.seats.forEach((s, n) => { const c = box.children[n]; if (!c) return; c.classList.toggle('now', g.s.turn === n); count(c, s.money); c.querySelector('.ex').textContent = [s.trapped ? MAPS[g.s.map].escape.lock : '', g.s.map === 'dune' ? '✨' + s.spice : '', s.mission ? '🧫' + s.mission : '', s.saved ? '🛟' : '', s.loan ? '🏦' : '', g.s.reign?.seat === n ? '👑' : '', s.hand.length ? '🃏' + s.hand.length : ''].filter(Boolean).join(' '); });
    world.fair(g.s.fair?.cell, g.fair, g.s.fair && g.lots(g.s.fair.cell)); world.clearMarks('state'); const m = g.s; if (m.fest) world.mark('state', m.fest.cell, null, '🎉', 20); for (const i in m.trouble || {}) world.mark('state', +i, null, '🔧', 18);
    if (m.worm?.warn) for (const i of m.worm.cells) world.mark('state', i, '#ff5a2a', '⚠️', 17); if (m.map === 'hive') { world.bug(m.radar > 0 ? m.prowl : null); if (m.count > 0) for (const i of g.tagged('pod')) world.mark('state', i, '#ffd43b', '🛟', 17); } else world.bug(null); if (m.phase === 'council') world.mark('state', g.find('council'), '#ffd43b', '👑', 17);
    const go = m.trip ? '🌀 ' + (m.trip.rounds - m.trip.done) + '바퀴 · ' : '', ev = m.count > 0 ? '🚨 자폭까지 ' + m.count + '바퀴' : m.reign ? go + '👑 통행료 2배' : g.fair ? `${g.fair.icon} ${g.fair.month}월 ${g.fair.short}` : m.map === 'hive' ? go + '👾 꼬물이 조심' : m.map === 'dune' ? `${go}🌱 초록 ${Math.round(m.green)}%` : m.night ? '🌙 야시장 2배' : ''; $('event').textContent = ev; $('event').hidden = !ev; clockText();
  },
  save(s) { store.set('kk-save', s); },
  async ready(id) { try { await world.pull(id); return true; } catch { return false; } },
  async world(id, rounds) { // 차원문이 화면을 덮는 동안 판을 바꿔요
    const w = el('div', 'warp', '<i></i><b></b>'), g = game; w.lastChild.textContent = MAPS[id].icon; document.body.append(w); dock(null); play('fly'); await sleep(900); world.pinned = false; $('mapBtn').textContent = '🗺️';
    try { await world.loadMap(id); world.warm(); paintTheme(id); lay(g); world.night(!!g.s.night); music(id); world.overview(true); await sleep(350); } finally { w.classList.add('out'); setTimeout(() => w.remove(), 700); }
    if (g !== game) return; play('win'); if (id !== 'daegu' && g.seats.some(s => !s.cpu)) { paused = true; await new Promise(r => rules(id, '출발! 🌀', r, '🏠 우리 건물은 그대로 있어요!<br>' + rounds + '바퀴 놀고 대구로 돌아와요')); paused = false; } else await this.wait(1.2);
  },
  async intro(g) { world.overview(true); if (!g.seen) await new Promise(r => rules(g.s.map, '시작! 🎲', r)); },
  async finish(g) {
    document.querySelector('.tour')?.remove(); world.turnOf(-1); world.showcase(true); world.clearMarks(); world.bug(null); await this.tell('🏁', MAPS[g.s.map].made, '', { party: true, t: 2.4 }); $('hud').hidden = true; world.orbit(-.6); play('final');
    const list = [...g.seats].sort((a, b) => g.wealth(b.i) - g.wealth(a.i)), best = k => { const m = Math.max(...g.seats.map(s => s.n[k])); return m > 0 ? g.seats.find(s => s.n[k] === m).i : -1; }, tag = [[best('toll'), '🚩 통행료 왕'], [best('build'), '🏗️ 건축 왕'], [best('card'), '🍀 카드 왕'], [best('paid'), '💝 마음씨 왕']];
    const f = el('div', 'full dim'), p = el('div', 'panel', '<h3 style="text-align:center;font-size:24px">🏆 오늘의 여행 왕</h3>'), e = el('div', 'end');
    list.forEach((s, k) => { const d = el('div', k ? '' : 'first'), late = .35 + (list.length - 1 - k) * .55; d.style.animationDelay = late + 's'; d.innerHTML = ( `<span style="font-size:26px">${['🥇', '🥈', '🥉', '🎖️'][k]}</span><img src="${photo[s.pet]}" alt=""><span><b>${s.name}</b><small>${tag.filter(t => t[0] === s.i).map(t => '<span style="white-space:nowrap">' + t[1] + '</span>').join(' ') || '😊 즐거운 여행'}</small></span><strong>${won(g.wealth(s.i))}</strong>`); if (!k) setTimeout(() => { if (d.isConnected) { play('win'); world.confetti(world.look.t, 160); } }, late * 1000); d.style.setProperty('--c', COLORS[s.i]); e.append(d); });
    const n = Object.keys(g.s.seen || {}).length; p.append(e, el('p', 'hint', `🧭 대구 명소 ${Object.keys(TOUR).length}곳 가운데 <b>${n}곳</b>을 구경했어요<br>🎪 대구 축제 <b>${Object.keys(g.s.fairs || {}).length}개</b>를 만났어요`)); const two = el('div', 'two'); two.append(button('wide', '🏠 처음으로', home), button('wide', '🔁 한 판 더', () => begin())); p.append(two); f.append(p); $('screen').replaceChildren(f); game = null;
  },
  fail(e) { console.error(e); store.set('kk-save', null); $('screen').replaceChildren(); const f = el('div', 'full dim'), p = el('div', 'panel', '<h3>앗, 문제가 생겼어요</h3>'); p.append(button('go', '처음으로', home)); f.append(p); $('screen').append(f); },
};
function galaEnd() { document.body.classList.remove('festa'); document.querySelectorAll('.gala, .news').forEach(e => leave(e, 380)); }
function pop(c, text, cls) { const k = c.querySelectorAll('.float').length, f = el('div', 'float' + cls, text); f.style.setProperty('--k', k); c.append(f); setTimeout(() => f.remove(), 2300); }
function count(c, v) { // 숫자가 주르륵 올라가고 내려가요
  const o = c.querySelector('.mo'), put = x => { o.textContent = won(Math.round(x)).replace('만원', '만'); }; if (c.goal === v) return; const from = c.now, now = performance.now(), start = Math.max(now, from !== undefined && v > from ? c.wait || 0 : 0); c.goal = v; if (from === undefined || document.hidden) { c.now = v; put(v); return; }
  const step = t => { if (c.goal !== v || !c.isConnected) return; const k = Math.max(0, Math.min(1, (t - start) / 800)); c.now = k === 1 ? v : from + (v - from) * (1 - (1 - k) ** 3); put(c.now); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
const fairAt = f => f.city === '축제' ? '🎉 축제 칸에 오면 +20만원' : `🚩 ${f.city} 통행료 2배`;
const poster = (f, act = FAIR_ACT[f.act]) => `<div class="mon"><b>${f.month}</b>월</div><div class="grow"><h2>${f.icon} ${f.name}</h2><p>📍 ${f.where}</p><p class="line">${f.line}</p><div class="do"><span>${fairAt(f)}</span><span>${act[0]} ${act[1]}</span></div></div>`;
function calendar(back) { // 대구 축제 달력
  const met = store.get('kk-fair') || {}, p = el('div', 'panel', '<h3>🎪 대구 축제 달력</h3>'), g = el('div', 'cal'); for (const f of FAIRS) g.append(el('div', met[f.id] ? 'met' : '', `<span class="m">${f.month}월</span><span class="i">${f.icon}</span><span><b>${f.name}</b><small>${f.where}</small></span>`));
  p.append(el('p', 'hint', `게임에서 만난 축제 <b>${FAIRS.filter(f => met[f.id]).length}</b> / ${FAIRS.length}`), g, el('p', 'credit', '2026년에 열린 때예요. 날짜는 해마다 달라요'), button('wide', '닫기', back)); screen('dim', p);
}
let tourTimer; function tour(c) { // 처음 간 명소의 자랑 한 줄
  document.querySelector('.tour')?.remove(); const e = el('div', 'tour', `<span class="i">${c.icon}</span><span><b>${c.name}</b>${TOUR[c.name]}</span>`); document.body.append(e); clearTimeout(tourTimer); tourTimer = setTimeout(() => leave(e), 5000);
}
function clockText() { if (!game) return; const t = Math.max(0, Math.ceil(game.s.left)), old = $('clock').textContent, now = t ? `⏱️ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : game.s.trip ? '🌀 여행 중' : '마지막 바퀴!'; if (now !== old) $('clock').textContent = now; }
let last = performance.now(); setInterval(() => { const now = performance.now(), d = Math.min(1, (now - last) / 1000); last = now; if (game && !paused && !document.hidden && game.s.opened) { game.s.left = Math.max(0, game.s.left - d); clockText(); } }, 250);

// ---------------------------------------------------------------- 화면들
function screen(cls, ...nodes) { if (world) world.sleep = cls.startsWith('title'); const f = el('div', 'full ' + cls), old = $('screen').firstElementChild; f.append(...nodes); if (old?.classList.contains('title') && cls === 'dim') { old.inert = true; $('pops').append(old); leave(old, 480); } else if (old && cls === 'dim') f.classList.add('again'); $('screen').replaceChildren(f); return f; }
function paintTheme(id) { const r = document.documentElement.style, c = MAPS[id].theme; r.setProperty('--pop', c); r.setProperty('--popd', `color-mix(in srgb, ${c} 72%, #000)`); }
async function load(id) {
  const bar = () => document.querySelector('.prog i'), show = v => { const b = bar(); if (b) b.style.width = v * 100 + '%'; }; const me = loading = id; paintTheme(id);
  try { await world.loadMap(id, show); } catch (e) { console.error(e); if (me === loading) { loading = null; say('인터넷을 확인하고 다시 눌러 주세요'); } return false; } if (me !== loading) return false; loading = null; return true;
}
function home() {
  if (game) game.stop(); game = null; paused = false; dock(null); document.querySelector('.warp')?.remove(); document.querySelector('.tour')?.remove(); $('hud').hidden = true; galaEnd(); world.paradeEnd(); $('center').replaceChildren(); world.setPets([]); world.clearMarks(); world.bug(null); world.hideDice(); music(null); title();
}
function turn(back) { opt.land = stage.land = !opt.land; store.set('kk-opt', opt); fit(); world.resize(); back(); if (stage.turn) tilt(); } // 가로로 보기, 세로로 보기
function tilt() { if (!stage.turn || document.querySelector('.tilt')) return; const e = el('div', 'tilt', '<div><i></i><span>휴대폰을 옆으로 돌려 주세요<small>톡 누르면 시작해요</small></span></div>'); const end = () => { e.remove(); removeEventListener('resize', gone); }, gone = () => { if (!stage.turn) end(); }; e.onclick = end; addEventListener('resize', gone); document.body.append(e); setTimeout(end, 6000); }
const head = () => el('div', 'brand', '<h1 class="logo"><span>쿵쿵</span>대구여행</h1><p>주사위로 대구 한 바퀴! <b>3D 보드게임</b></p>');
const STEPS = '<p class="why"><b>💙 대구를 널리 알리려고 만든 공익 게임이에요</b><small>돈을 받지 않아요 · 대구시 공식 게임은 아니에요</small></p><div class="steps"><div><img src="img/step1.webp" alt=""><b>주사위 굴리고</b></div><div><img src="img/step2.webp" alt=""><b>대구 명물 세우고</b></div><div><img src="img/step3.webp" alt=""><b>통행료 받으면 끝!</b></div></div><p class="facts"><span>🙂 1~4명</span><span>⏱️ 10~30분</span><span>🤖 혼자도 돼요</span></p>';
function title() {
  let saved = store.get('kk-save'); if (saved && (saved.v !== 6 || saved.home?.seats)) { store.set('kk-save', null); saved = null; } if (saved) known(saved.seats); // 옛 판은 규칙이 달라요
  const p = el('div', 'start', STEPS), prog = el('div', 'prog', '<i></i>'), go = button('go play', '맵 펼치는 중…', () => seats()); go.disabled = true;
  const ready = () => { prog.hidden = true; go.disabled = false; go.textContent = '▶ 게임 시작!'; world.m.board.forEach((c, i) => world.sync(i, [], null)); world.night(false); world.showcase(false); world.showcase(true); world.orbit(stage.w > stage.h ? 0 : 1.2); setTimeout(() => world.warm(), 60); };
  p.append(prog, go); if (saved) p.append(button('wide', '⏯️ 하던 판 이어서 하기', () => resume(saved))); const two = el('div', 'two'); two.append(button('wide', '📖 놀이 방법', () => rules('daegu', '알겠어요', title)), button('wide', '🎪 축제 달력', () => calendar(title))); if (stage.phone && (stage.turn || !opt.land)) two.append(button('wide', opt.land ? '🔄 세로로' : '🔄 가로로', () => turn(title))); p.append(two); screen('title', head(), el('div', 'grow'), p);
  load('daegu').then(ok => { if (ok) ready(); else if (!loading) { go.disabled = false; go.textContent = '다시 받기'; go.onclick = () => title(); } });
}function seats() {
  const p = el('div', 'panel party', '<h3>누가 놀까요?</h3>'), box = el('div', 'seats'), kinds = ['없음', '🙂 사람', '🤖 컴퓨터'];
  const draw = () => { box.replaceChildren(); setup.seats.forEach((s, n) => { const d = el('div', 'st' + (s.who ? '' : ' none')); d.style.setProperty('--c', COLORS[n]); d.append(button('pet', `<img src="${photo[s.pet]}" alt=""><b>${pet(s.pet).name}</b>`, () => choose(n)), button('who', kinds[s.who], () => { s.who = (s.who + 1) % 3; if (setup.seats.filter(x => x.who).length < 2) s.who = 2; draw(); })); box.append(d); }); };
  draw(); const t = el('div', 'pick3'); for (const m of [10, 20, 30]) { const b = button(setup.minutes === m ? 'on' : '', m + '분', () => { setup.minutes = m; [...t.children].forEach(c => c.classList.toggle('on', c === b)); }); t.append(b); }
  p.append(box, el('p', 'hint', '사람이 여럿이면 휴대폰을 돌려 가며 놀아요'), el('h3', '', '얼마나 놀까요?'), t, button('go', '🎲 출발!', () => begin()), button('wide back', '뒤로', title)); screen('dim', p);
}
function choose(n) {
  const p = el('div', 'panel pick', '<h3>어떤 친구로 할까요?</h3>'), g = el('div', 'pets'); for (const x of PETS) { const b = button(setup.seats[n].pet === x.id ? 'on' : '', `<img src="${photo[x.id]}" alt="">${x.name}${x.from ? '<i>' + x.from + '</i>' : ''}<small>${x.text}</small>`, () => { setup.seats[n].pet = x.id; seats(); }); b.disabled = setup.seats.some((s, i) => i !== n && s.pet === x.id); g.append(b); }
  p.append(g, el('p', 'credit', '캐릭터 ⓒ 대구광역시와 각 구·군'), button('wide', '뒤로', seats)); screen('dim', p);
}
function lay(g) { world.clearMarks(); world.setPets(g.seats); g.board.forEach((c, i) => world.sync(i, g.lots(i), g.owner(i))); tags(); view.refresh(g); }
function rules(map, label, done, note) { const m = MAPS[map], p = el('div', 'panel', `<h3>${m.icon} ${m.title}</h3><div class="rules">${m.rules.map(r => `<div><span class="i">${r[0]}</span>${r[1]}</div>`).join('')}</div>`); if (note) p.append(el('p', 'hint', note)); p.append(button('go', label, () => { $('screen').replaceChildren(); done(); })); screen('dim', p); }
function board(g) {
  game = g; paused = began = false; galaEnd(); world.paradeEnd(); world.pinned = false; $('mapBtn').textContent = '🗺️'; $('screen').replaceChildren(); $('hud').hidden = false; world.showcase(false); world.clearMarks(); world.night(!!g.s.night); world.sleep = false; world.speed = opt.fast ? 1.35 : .9;
  const box = $('chips'); box.style.setProperty('--n', g.seats.length); box.classList.toggle('many', g.seats.length > 3); box.replaceChildren(...g.seats.map((s, n) => { const c = el('div', 'chip', `<img src="${photo[s.pet]}" alt=""><span class="nm">${s.name}</span><span class="mo"></span><span class="ex"></span>`); c.style.setProperty('--c', COLORS[n]); return c; }));
  lay(g); music(g.s.map); g.run(); setTimeout(async () => { for (const id of ['dune', 'hive']) if (game === g) await view.ready(id); }, 7000); // 다음 세상을 미리 받아 두기
}
function tags() { world.tagsFor(game.board.map((c, i) => { const o = game.owner(i), l = game.lots(i); return { text: c.icon + ' ' + c.name, bg: o !== null ? COLORS[o] : l.length ? COLORS[l[0].seat] + 'cc' : c.kind === 'city' ? '#5a4a42' : '#8b7a6d' }; })); }
function begin() { if (game) game.stop(); store.set('kk-setup2', setup); if (world.map !== 'daegu') { home(); return; } const list = setup.seats.filter(s => s.who).map(s => ({ pet: s.pet, cpu: s.who === 2, name: pet(s.pet).name })); board(new Game(view, { map: setup.map, minutes: setup.minutes, seats: list })); }
async function resume(s) { if (world.map !== s.map) { screen('dim', el('div', 'panel', '<h3>맵 펼치는 중…</h3><div class="prog"><i></i></div>')); if (!await load(s.map)) { title(); return; } } board(new Game(view, null, s)); }
function menu() {
  paused = true; const p = el('div', 'panel stop', '<h3>잠깐 멈춤</h3>'), close = () => { paused = false; $('screen').replaceChildren(); store.set('kk-opt', opt); }, line = (on, a, b, f) => { const x = button('wide', on() ? a : b, () => { f(); x.innerHTML = on() ? a : b; }); return x; };
  p.append(button('go', '계속하기', close), line(() => opt.sfx, '🔊 효과음 켜짐', '🔇 효과음 꺼짐', () => { opt.sfx = !opt.sfx; setSound(opt.sfx, opt.bgm); }), line(() => opt.bgm, '🎵 음악 켜짐', '🎵 음악 꺼짐', () => { opt.bgm = !opt.bgm; setSound(opt.sfx, opt.bgm); }), line(() => opt.fast, '🐇 빠르게', '🐢 보통 빠르기', () => { opt.fast = !opt.fast; world.speed = opt.fast ? 1.35 : .9; }), ...(stage.phone && (stage.turn || !opt.land) ? [button('wide', opt.land ? '🔄 화면 세로로 보기' : '🔄 화면 가로로 보기', () => turn(menu))] : []), button('wide', '🎪 축제 달력', () => calendar(menu)), button('wide', '📖 규칙 보기', () => rules(game.s.map, '알겠어요', close)), button('wide', '🏠 처음으로 (차례까지 저장돼요)', () => { store.set('kk-opt', opt); home(); })); screen('dim', p);
}
function info(i) { // 판을 톡 누르면 도시 이야기
  const c = game.board[i], l = game.lots(i), p = el('div', 'panel', `<h3 style="font-size:20px">${c.icon} ${c.name}</h3>`), r = MAPS[game.s.map].regions[c.region], e = el('div', 'rules'), f = game.fair; if (f && game.s.fair.cell === i) p.append(el('div', 'fair', poster(f)));
  if (c.kind === 'city') { e.append(el('div', '', `<span class="i">${r.icon}</span>${TOUR[c.name] || r.name + ' · ' + c.landmark}`)); for (const b of l) { const d = el('div', '', `<span class="i">${b.icon}</span><span>${b.name} ${'⭐'.repeat(b.level - 1)}<br><small style="color:${COLORS[b.seat]}">${game.seats[b.seat].name}</small></span>`); d.style.border = '3px solid ' + COLORS[b.seat]; e.append(d); } for (const s of game.seats) { const t = game.toll(i, s.i); if (t) e.append(el('div', '', `<span class="i">🚩</span>${s.name} 통행료 ${won(t)}`)); } if (!l.length) e.append(el('div', '', '<span class="i">🏗️</span>아직 빈 도시예요')); }
  else e.append(el('div', '', `<span class="i">${c.icon}</span>${c.place ? c.place + '가 동네를 지켜 줘요' : c.kind === 'town' ? '특산물을 받는 동네예요' : c.act === 'jail' && game.s.map === 'daegu' ? '행정복지센터, 도서관, 은행… 더위를 피해 쉬어 가요' : c.act === 'door' ? '사막별이나 꼬물 우주선으로 가요' : '특별한 칸이에요'}`)); paused = true; p.append(e, button('wide', '닫기', () => { paused = false; $('screen').replaceChildren(); })); screen('dim', p);
}
$('menuBtn').onclick = () => { play('tap'); menu(); };
$('mapBtn').onclick = () => { play('tap'); if (!game) return; world.pinned = !world.pinned; $('mapBtn').textContent = world.pinned ? '🔍' : '🗺️'; if (world.pinned) { tags(); world.overview(true); } else world.focus(world.pets[game.s.turn].cell); };
$('event').onclick = () => { if (game?.fair && !$('screen').children.length) { play('tap'); info(game.s.fair.cell); } };
$('view').addEventListener('click', e => { if (!game || $('screen').children.length) return; const i = world.pick(...spot(e.clientX, e.clientY)); if (i !== null && i >= 0 && (world.over || document.body.classList.contains('has-dock'))) info(i); });
addEventListener('pagehide', () => { if (game) { const s = store.get('kk-save'); if (s) { s.left = game.s.left; store.set('kk-save', s); } } });

// ---------------------------------------------------------------- 시작
async function boot() {
  setSound(opt.sfx, opt.bgm); tilt(); screen('title', head(), el('div', 'grow'), el('div', 'start', STEPS + '<button class="go play" disabled>준비하는 중…</button>'));
  try { world = new World($('view')); await world.loadPets(); photo = world.photos(PETS.map(p => p.id)); } catch (e) { console.error(e); screen('dim', el('div', 'panel', '<h3>3D 화면을 켤 수 없어요</h3><p>인터넷을 확인하고 새로고침해 주세요.</p>')); return; }
  title(); if (location.hash === '#test') globalThis.kk = { world, view, get game() { return game; }, begin, setup, MAPS, Game };
}
boot();
