// 게임 규칙. 그림은 하나도 모르고, 화면(view)에게 "보여 줘 / 물어봐 줘"만 부탁해요.
// 상태(this.s)는 JSON 이라 차례마다 저장했다가 이어서 할 수 있어요
import { MAPS, PETS, HAND, ZONES, LANDS, FAIRS, FAIR_ACT, SHELTERS, won, ro, eun } from './data.js';
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const any = list => list[Math.floor(Math.random() * list.length)];
const LOTS = 3, VISIT = 2;
export const STOP = { stop: true };
const MOODS = [{ name: '구두쇠', keep: 1.7, take: .6 }, { name: '욕심쟁이', keep: .4, take: 1.6 }, { name: '느긋이', keep: 1, take: .9 }, { name: '모험가', keep: .8, take: 1.2, wild: true }];

export class Game {
  constructor(view, setup, saved) {
    this.v = view; this.dead = false;
    if (saved) this.s = saved;
    else {
      const m = MAPS[setup.map];
      this.s = {
        map: setup.map, span: setup.minutes * 60, left: setup.minutes * 60, round: 1, turn: 0, pot: 20, owned: {}, events: [], fest: null, night: false, over: false,
        seats: setup.seats.map((p, i) => ({ i, name: p.name, pet: p.pet, cpu: !!p.cpu, cell: 0, money: 200, hand: [], gifts: [], visited: {}, sets: {}, tickets: 0, perkUsed: 0, spice: 0, n: { toll: 0, build: 0, paid: 0, card: 0 }, mood: any(MOODS) })),
      };
      for (const x of this.s.seats) {
        const k = this.perk(x);
        if (k === 'start') x.money += 15;
      }
      Object.assign(this.s, { v: 6, hidden: {}, trouble: {}, bugs: {}, trip: null, home: null, visits: [] });
    }
    this.bind();
  }
  bind() { // 지금 있는 세상의 판을 펴기
    this.m = MAPS[this.s.map]; this.board = this.m.board; this.t = this.m.tune; this.size = this.board.length;    this.markets = this.m.markets || {};
  }
  // ---------------------------------------------------------------- 작은 도구
  get seats() { return this.s.seats; }
  perk(s) { return PETS.find(p => p.id === s.pet)?.perk; }
  async wait(t) { if (this.dead) throw STOP; await this.v.wait(t); if (this.dead) throw STOP; }
  say(t) { this.v.say(t); }
  async tell(icon, title, text, o = {}) { if (this.dead) throw STOP; await this.v.tell(icon, title, text, o); if (this.dead) throw STOP; }
  async ask(n, q, best, away) { if (this.dead) throw STOP; const r = this.seats[n].cpu ? (await this.v.think(n, q), best) : await this.v.ask(n, q, away ?? best); if (this.dead) throw STOP; return r; }
  choose(n, title, text, options, best) { return this.ask(n, { kind: 'choose', title, text, options }, best); }
  push() { this.v.refresh(this); }
  money(n, v) { v = Math.round(v); if (!v) return; const s = this.seats[n]; s.money = Math.max(0, s.money + v); this.v.money(n, v); this.push(); }
  // ---------------------------------------------------------------- 땅 계산
  types(cell) {
    const own = this.m.spots?.[cell.name]; if (own) return [...own.map(([name, icon], k) => ({ id: 'ab'[k], name, icon, rank: 2 + k * 2 })), { id: 'mark', name: cell.landmark, icon: '🏆', rank: 6 }];
    const y = this.m.types, extra = this.m.shops?.[cell.name] || [], one = (id, rank) => ({ id, name: y[id][0], icon: y[id][1], rank });
    const park = extra.find(t => t.rank === 5) || one('park', 5), market = one('market', 1);
    if (this.markets[cell.name]) market.name = this.markets[cell.name];
    const list = [market, one('house', 2), ...extra.filter(t => t.rank === 2), one('tower', 3), one('hotel', 4), park, { ...one('mark', 6), name: cell.landmark }];
    return list;
  }
  price(cell, t) { return (t.rank + this.m.tier[cell.region]) * 10; }
  worth(cell, b, m = this.m) { return (b.rank + m.tier[cell.region]) * 10 * (1 + .5 * (b.level - 1)); }
  lots(i) { return this.s.owned[i] || []; }
  mine(i, n) { return this.lots(i).filter(b => b.seat === n).length; }
  owner(i) { const l = this.lots(i); return l.length >= LOTS && l.every(b => b.seat === l[0].seat) ? l[0].seat : null; }
  lands(n, r) { return Object.keys(this.s.owned).filter(i => this.owner(i) === n && (!r || this.board[i].region === r)).length; }
  boss(n, r) { return this.lands(n, r) >= 2; }
  setOf(n, key) { let f = 1; for (const x of this.m.sets) if (this.seats[n].sets[x.name] && x[key]) f *= x[key]; return f; }
  power(spice) { return 1 + Math.min(1, spice * .05); }
  spicePrice() { return 5 + Math.floor(this.s.green / 10); }
  digs(v) { return Math.max(1, Math.round(v * (1 - this.s.green / 100))); }
  get fair() { return this.s.map === 'daegu' && this.s.fair ? FAIRS[this.s.fair.k] : null; }
  toll(i, n) {
    const cell = this.board[i]; let v = 0, extra = 0;
    for (const b of this.lots(i)) if (b.seat === n) {
      const p = this.price(cell, b); v += p / 2 * (this.s.night && b.id === 'market' ? 2 : 1);
      extra += (this.worth(cell, b) - p) / 2 + (LANDS[b.id]?.[1] || 0);
    }
    if (!v) return 0;
    if (this.boss(n, cell.region)) v *= 2;
    if (this.s.fest && this.s.fest.cell == i && this.s.fest.seat === n) v *= 2;
    if (this.fair && this.s.fair.cell == i) v *= 2;
    v = v * this.setOf(n, 'toll') + extra;
    for (const e of this.s.events) if (e.toll && (!e.water || this.m.water.includes(cell.name))) v *= e.toll;
    if (this.s.trouble?.[i]) v *= .5;
    if (this.s.map === 'dune') { v *= this.power(this.seats[n].spice); if (this.s.reign) v *= this.t.reignToll; }
    return Math.round(v);
  }
  due(n, i) { let v = 0; for (const x of this.seats) if (x.i !== n) v += this.toll(i, x.i); return v; }
  wealth(n) {
    const s = this.seats[n]; let w = s.money;
    for (const i in this.s.owned) for (const b of this.lots(i)) if (b.seat === n) w += this.worth(this.board[i], b);
    if (this.s.map === 'dune') w += s.spice * this.spicePrice();
    if (this.s.home) for (const i in this.s.home.owned) for (const b of this.s.home.owned[i]) if (b.seat === n) w += this.worth(MAPS.daegu.board[i], b, MAPS.daegu);
    return Math.max(0, w - (s.loan || 0));
  }
  rank(n) { const w = this.wealth(n); return 1 + this.seats.filter(x => x.i !== n && this.wealth(x.i) > w).length; }
  last() { return this.seats.reduce((a, b) => this.wealth(b.i) < this.wealth(a.i) ? b : a).i; }
  find(act) { return this.board.findIndex(c => c.act === act); }
  tagged(tag) { return this.board.map((c, i) => c.tags.includes(tag) ? i : -1).filter(i => i >= 0); }
  near(a, b) { const d = Math.abs(a - b) % this.size; return Math.min(d, this.size - d); }
  nextEmpty(n) {
    let second = null;
    for (let k = 1; k < this.size; k++) {
      const i = (this.seats[n].cell + k) % this.size; if (this.board[i].kind !== 'city') continue;
      if (!this.lots(i).length) return k; if (second === null && this.lots(i).length < LOTS) second = k;
    }
    return second;
  }
  // ---------------------------------------------------------------- 돈 내기
  async pay(n, amount, to) {
    amount = Math.round(amount); if (amount <= 0) return; const s = this.seats[n];
    if (s.money < amount && s.revive) { s.revive = false; s.slow = true; await this.tell('🔮', s.name + ' 되살아났어요!', '+150만원! 다음 이동은 절반만'); this.money(n, 150); }
    while (s.money < amount) {
      const need = amount - s.money, options = [], owns = [];
      if (!s.loan && need <= 100) options.push({ id: 'loan', icon: '🏦', label: '은행에서 빌리기', sub: `월급날 ${won(Math.round(need * 1.2 / 5) * 5)} 갚기` });
      for (const i in this.s.owned) this.lots(i).forEach((b, k) => { if (b.seat === n) owns.push({ i, k, v: this.worth(this.board[i], b) / 2, b }); });
      owns.sort((a, b) => a.v - b.v);
      const enough = owns.filter(o => o.v >= need), show = [...enough.slice(0, 3), ...owns.filter(o => o.v < need).slice(-3)].slice(0, 5);
      for (const o of show) options.push({ id: o.i + ':' + o.k, icon: o.b.icon, label: this.board[o.i].name + ' ' + o.b.name, sub: '팔면 +' + won(o.v) });
      if (!options.length) break;
      const pick = await this.choose(n, '돈이 ' + won(need) + ' 모자라요!', '무엇으로 채울까요?', options, options[0].id);
      if (pick === 'loan') { s.loan = Math.round(need * 1.2 / 5) * 5; this.say('🏦 ' + s.name + ': 은행에서 빌렸어요'); this.money(n, need); }
      else {
        const [i, k] = pick.split(':'), b = this.lots(i)[k], v = this.worth(this.board[i], b) / 2;
        this.lots(i).splice(k, 1); if (!this.lots(i).length) delete this.s.owned[i];
        if (this.s.fest?.cell == i && !this.mine(i, this.s.fest.seat)) this.s.fest = null;
        this.v.land(i); this.say(`🏦 ${s.name}: ${this.board[i].name} ${b.name} 팔았어요`); this.money(n, v); await this.wait(.8);
      }
    }
    const got = Math.min(amount, s.money);
    this.v.coins(n, to, got); this.money(n, -got);
    if (to === 'pot') this.s.pot += got; else if (typeof to === 'number') this.money(to, got);
    this.push(); await this.wait(.7);
  }
  async salary(n, exact) {
    const s = this.seats[n]; let v = this.m.salary + (exact ? 20 : 0); if (this.s.left < this.s.span / 3) v *= 2;
    for (const i in this.s.owned) for (const b of this.lots(i)) if (b.seat === n && b.id === 'market') v += 5;
    v = Math.round(v * this.setOf(n, 'salary')) + (this.perk(s) === 'salary' ? 5 : 0);
    this.v.sound('salary'); this.say(`🏁 ${s.name}: 월급 +${won(v)}`); this.money(n, v);
    if (this.s.map === 'dune') this.spice(n, this.t.spicePass + this.digs(2));
    if (s.loan) { const back = Math.min(s.loan, v); s.loan -= back; this.money(n, -back); this.say(`🏦 ${s.name}: 빌린 돈 ${won(back)} 갚기`); }
    this.give(n);
  }
  give(n, id) {
    const s = this.seats[n]; id ||= any(Object.keys(HAND));
    if (s.hand.length >= 2) { this.money(n, 5); return; }
    s.hand.push(id); this.v.gain(n, HAND[id].icon, HAND[id].name); this.push();
  }
  spend(n, id) { const h = this.seats[n].hand, k = h.indexOf(id); if (k < 0) return false; h.splice(k, 1); this.v.sound('card'); this.say(`🃏 ${this.seats[n].name}: ${HAND[id].name}!`); this.push(); return true; }
  // ---------------------------------------------------------------- 움직이기
  async move(n, steps, back) {
    const s = this.seats[n];
    for (let k = 0; k < steps; k++) {
      const from = s.cell; s.cell = (s.cell + (back ? this.size - 1 : 1)) % this.size;
      await this.v.hop(n, from, s.cell, k, steps); if (this.dead) throw STOP;
      if (s.cell === 0 && !back) await this.salary(n, k === steps - 1);
    }
    this.push();
  }
  async fly(n, to, pay) {
    const s = this.seats[n], from = s.cell; if (from === to) return; s.cell = to;
    await this.v.fly(n, from, to); if (this.dead) throw STOP; if (pay && to <= from) await this.salary(n, to === 0); this.push();
  }
  trip(n) { // 갈 만한 곳
    const s = this.seats[n], list = [];
    this.board.forEach((c, i) => {
      if (c.kind !== 'city' || i === s.cell || this.owner(i) !== null) return;
      const have = this.mine(i, n), l = this.lots(i).length; if (l && !have) return;
      list.push({ id: String(i), icon: c.icon, label: c.name, sub: have ? `내 건물 ${have}/3` : '빈 도시', p: 40 + have * 25 + this.m.tier[c.region] * 5 + this.lands(n, c.region) * 12 });
    });
    list.sort((a, b) => b.p - a.p); list.length = Math.min(list.length, 5);
    list.push({ id: '0', icon: this.board[0].icon, label: this.board[0].name, sub: '월급 받기', p: 0 });
    return list;
  }
  async travel(n, title) { const l = this.trip(n); const to = +await this.choose(n, title, '', l, l[0].id); await this.fly(n, to, true); if (to) await this.land(n, true); }
  // ---------------------------------------------------------------- 도시
  async city(n, i) {
    const s = this.seats[n], cell = this.board[i];
    if (this.mine(i, n)) {
      const h = this.lots(i).filter(b => b.seat === n && (b.id === 'house' || b.id === 'a')).length * 10 + (this.perk(s) === 'home' ? 5 : 0);
      if (h) { this.say(`🏠 ${s.name}: 내 도시에 왔어요! +${won(h)}`); this.money(n, h); await this.wait(.6); }
    }
    let bought = 0;
    if (this.due(n, i) > 0) bought = await this.toll_(n, i);
    while (bought < VISIT && this.lots(i).length < LOTS) { if (!await this.build(n, i, bought)) break; bought++; }
    if (this.mine(i, n) && !bought) await this.grow(n, i);
    if (this.mine(i, n) && s.hand.includes('party') && this.s.fest?.seat !== n) {
      if (await this.choose(n, '🎉 축제를 열까요?', '', [{ id: 'y', icon: '🎉', label: '축제 열기', sub: '통행료 2배' }, { id: 'n', icon: '✋', label: '아껴 두기', sub: '다음에' }], 'y') === 'y') { this.spend(n, 'party'); this.s.fest = { cell: i, seat: n }; this.v.land(i); this.push(); }
    }
  }
  async toll_(n, i) {
    const s = this.seats[n], cell = this.board[i]; let bought = 0, total = this.due(n, i);
    if (s.mask && total >= 10 && await this.choose(n, '🎭 주인인 척 지나갈까?', '통행료 ' + won(total), [{ id: 'y', icon: '🎭', label: '얼굴 변신!', sub: '5만원만' }, { id: 'n', icon: '✋', label: '아껴 두기', sub: '-' + won(total) }], total >= 20 ? 'y' : 'n') === 'y') { s.mask = false; await this.tell('🎭', '어서 오세요, 주인님!', '5만원만 냈어요'); await this.pay(n, 5, 'pot'); return 0; }
    if (s.pass === undefined && s.hand.includes('shield') && await this.choose(n, '통행료 ' + won(total) + '!', '방패로 막을까요?', [{ id: 'y', icon: '🛡️', label: '방패 쓰기', sub: '0원!' }, { id: 'n', icon: '💰', label: '아껴 두고 내기', sub: '-' + won(total) }], total >= 20 ? 'y' : 'n') === 'y') { this.spend(n, 'shield'); s.pass = 0; }
    while (this.owner(i) === null && bought < VISIT) {
      const now = s.pass ?? 1; total = this.due(n, i); if (!total) return bought;
      const options = [{ id: 'pay', icon: '💰', label: '통행료 내기', price: Math.round(total * now) }]; let can = false, best = 'pay', low = 1e9;
      this.lots(i).forEach((b, k) => {
        if (b.seat === n) return; const p = this.worth(cell, b) * 2, old = b.seat; b.seat = n; const rest = this.due(n, i); b.seat = old;
        const ok = s.money >= p; can ||= ok; options.push({ id: 't' + k, b, from: old, icon: b.icon, label: b.name + ' 사기', price: p, sub: rest ? '남는 통행료 ' + won(rest * now) : '통행료 0원', off: !ok });
        const keep = (this.mine(i, n) === 2 ? 15 : 60) * s.mood.keep;
        if ((this.mine(i, n) || p <= (total - rest) * 2.5 * s.mood.take) && p < low && s.money - p - rest >= keep) { best = 't' + k; low = p; }
      });
      if (!can) break;
      const pick = await this.ask(n, { kind: 'toll', cell: i, title: cell.name + ' 통행료', options }, best, 'pay');
      if (pick === 'pay') break;
      const b = this.lots(i)[+pick.slice(1)], p = this.worth(cell, b) * 2, from = b.seat;
      this.v.coins(n, from, p); this.money(n, -p); this.money(from, p); b.seat = n; bought++; s.n.build++;
      this.v.land(i, true); this.v.sound('build'); this.say(`🤝 ${s.name}: ${this.seats[from].name}의 ${b.name} 샀어요!`); await this.wait(1.4); await this.check(n, i);
    }
    const f = s.pass ?? 1, bill = this.seats.filter(x => x.i !== n).map(x => [x.i, Math.round(this.toll(i, x.i) * f)]).filter(x => x[1] > 0);
    if (s.pass !== undefined) { if (!s.pass) await (s.guest ? this.tell('🎪', '통행료 0원!', '축제 손님은 공짜예요') : this.tell('🛡️', '통행료 0원!', s.name + '의 방패가 막았어요')); delete s.pass; }
    for (const [to, v] of bill) {
      this.v.sound('toll'); await this.tell('🚩', '통행료 ' + won(v), `${s.name} → ${this.seats[to].name}`, { color: to, t: 1.5 });
      if (this.s.reign && v >= 10) { const half = Math.floor(v / 10) * 5; await this.pay(n, v - half, to); await this.pay(n, half, 'pot'); } else await this.pay(n, v, to);
      this.seats[to].n.toll += v; s.n.paid += v;
    }
    return bought;
  }
  cut() { let f = 1; for (const e of this.s.events) f *= e.build || 1; return f; }
  async build(n, i, nth) {
    const s = this.seats[n], cell = this.board[i], have = new Set(this.lots(i).map(b => b.id)), off = this.perk(s) === 'build' && s.perkUsed < 4 ? 5 : 0;
    const make = () => this.types(cell).filter(t => !have.has(t.id)).map(t => { const full = this.price(cell, t); return { id: t.id, t, full, price: Math.max(1, Math.round(full * this.cut()) - off), toll: full / 2 + (LANDS[t.id]?.[1] || 0) }; });
    let options = make();
    if (!s.hammer && s.hand.includes('hammer')) {
      const top = options.filter(o => o.price / 2 <= s.money).pop();
      if (top && await this.choose(n, '🔨 반값 망치를 쓸까요?', '', [{ id: 'y', icon: top.t.icon, label: top.t.name + ' 반값에!', sub: `${won(top.price)} → ${won(top.price / 2)}` }, { id: 'n', icon: '✋', label: '아껴 두기', sub: '다음에' }], top.price >= 30 ? 'y' : 'n') === 'y') { this.spend(n, 'hammer'); s.hammer = true; }
    }
    if (s.hammer) { const top = options.filter(o => o.price / 2 <= s.money).pop(); if (top) { top.price = Math.round(top.price / 2); top.sale = true; } }
    for (const o of options) o.off = o.price > s.money;
    if (options.every(o => o.off)) { if (!nth && !s.cpu) await this.tell('💸', '돈이 조금 모자라요', '다음에 다시 와요', { t: 1.2 }); return false; }
    const keep = (this.mine(i, n) === 2 ? 15 : nth ? 70 : 35) * s.mood.keep; let best = 'pass', bp = 0;
    for (const o of options) if (!o.off && s.money - o.price >= keep) {
      if ((o.price <= s.money / 2 || o.id === 'market' || o.sale) && o.price > bp) { best = o.id; bp = o.price; }
      if (/^[en]_/.test(o.id) && Math.random() < (s.mood.wild ? .6 : .3)) { best = o.id; bp = 1e9; }
    }
    const pick = await this.ask(n, { kind: 'build', cell: i, nth, options }, best, 'pass'), o = options.find(x => x.id === pick);
    if (!o || o.off) return false;
    if (off) s.perkUsed++; if (o.sale) s.hammer = false;
    this.money(n, -o.price); (this.s.owned[i] ||= []).push({ id: o.id, name: o.t.name, icon: o.t.icon, rank: o.t.rank, seat: n, level: 1 }); s.n.build++;
    this.say(`🏗️ ${s.name}: ${cell.name}에 ${o.t.name}!`); this.push(); await this.v.raise(i, this.lots(i).length - 1); if (this.dead) throw STOP;
    if (o.t.rank === 5 || o.id === 'b') this.give(n);
    await this.check(n, i); return true;
  }
  async grow(n, i) {
    const s = this.seats[n], cell = this.board[i], list = this.lots(i).map((b, k) => ({ b, k })).filter(x => x.b.seat === n && x.b.level < 3);
    const options = list.map(({ b, k }) => ({ id: String(k), icon: b.icon, label: b.name + ' ' + '⭐'.repeat(b.level), price: this.price(cell, b) / 2, sub: '통행료 +' + won(this.price(cell, b) / 4), off: s.money < this.price(cell, b) / 2 }));
    if (!options.some(o => !o.off)) return;
    const best = options.filter(o => !o.off && s.money - o.price >= 50 * s.mood.keep).pop()?.id || 'pass';
    const pick = await this.ask(n, { kind: 'grow', cell: i, title: '건물을 키울까요?', options: [...options, { id: 'pass', icon: '✋', label: '안 키울래' }] }, best, 'pass');
    if (pick !== 'pass') { this.money(n, -options.find(o => o.id === pick).price); await this.lift(i, +pick); }
  }
  async lift(i, k) { const b = this.lots(i)[k]; b.level++; this.say(`⬆️ ${this.board[i].name} ${b.name} ${'⭐'.repeat(b.level - 1)}`); this.push(); await this.v.raise(i, k); }
  tops(n) { const l = []; for (const i in this.s.owned) this.lots(i).forEach((b, k) => { if (b.seat === n && b.level < 3) l.push({ i: +i, k, v: this.price(this.board[i], b) }); }); return l.sort((a, b) => b.v - a.v); }
  async check(n, i) {
    const s = this.seats[n], c = this.board[i];
    if (this.owner(i) === n && !(s.stamps ||= {})[c.name]) {
      s.stamps[c.name] = 1; this.v.sound('win'); await this.tell('👑', eun(c.name) + ' 내 땅!', s.name + ' 건물 셋을 다 모았어요', { party: true, color: n, cell: i });
      if (this.boss(n, c.region) && !(s.boss ||= {})[c.region]) { s.boss[c.region] = 1; await this.tell(this.m.regions[c.region].icon, this.m.regions[c.region].name + ' 대장!', '이 지역 통행료 2배', { party: true, color: n }); }
    }
    await this.sets(n);
  }
  async sets(n) {
    const s = this.seats[n], has = x => s.visited[x] || Object.keys(this.s.owned).some(i => this.board[i].name === x && this.mine(i, n));
    for (const x of this.m.sets) if (!s.sets[x.name] && x.need.every(has)) { s.sets[x.name] = 1; s.tickets += x.ticket || 0; await this.tell(x.icon, x.name + ' 완성!', x.text, { party: true, color: n }); }
  }
  // ---------------------------------------------------------------- 도착
  async land(n, quiet) {
    const s = this.seats[n], c = this.board[s.cell], here = this.s.map; this.v.arrive(n, s.cell); this.say(`${c.icon} ${s.name} → ${c.name}`); await this.wait(.5);
    if (c.kind === 'city') {
      if (c.name === '갓바위') { await this.tell('🙏', '갓바위 소원!', s.name + ' 손 카드 1장', { t: 1.4 }); this.give(n); }
      if (await this.arriveSpecial(n, s.cell)) return;
      if (this.fair && this.s.fair.cell === s.cell) await this.fairGift(n);
      await this.city(n, s.cell);
    } else if (c.kind === 'town') {
      const g = any(c.gifts); s.gifts.push(g); s.visited[c.name] = 1; this.v.sound('gift'); await this.tell('🎁', g, `${c.name} 특산물! +${won(5)}`, { t: 1.3 });
      this.money(n, 5 + (this.perk(s) === 'gift' ? 5 : 0));
      if (s.gifts.length % 3 === 0) { await this.tell('🎁', '선물 셋 모음!', '+30만원', { t: 1.3 }); this.money(n, 30); }
      await this.sets(n);
    } else {
      if (this.s.map === 'hive') await this.missionMove(n);
      await this.act(c.act, n, quiet); if (this.s.map !== here) return; // 차원문으로 떠났어요
      if (this.s.map === 'hive' && !s.trapped) { await this.meet(n); await this.eject(n); }
    }
    this.push(); await this.wait(.3);
  }
  async act(a, n, quiet) {
    const s = this.seats[n], c = this.board[s.cell], t = this.t;
    switch (a) {
      case 'start': break;
      case 'key': if (!quiet) { if (this.perk(s) === 'key') this.money(n, 10); await this.card(n); } break;
      case 'jail': s.trapped = true;
        if (this.m.escape.rest) { let k; do k = rnd(0, SHELTERS.length - 1); while (k === this.s.lastRest); this.s.lastRest = k; const h = SHELTERS[k]; this.v.sound('gift'); await this.tell(h[0], h[1] + '에서 쉬어 가요', h[2] + ' +10만원', { t: 2.4 }); this.money(n, 10); break; }
        this.v.sound('bad'); await this.tell(this.m.escape.lock, c.name + '!', '다음 차례에 탈출해요'); break;
      case 'fest': await this.corner(n); break;
      case 'door': await this.door(n); break;
      case 'train': { const k = this.nextEmpty(n); if (k) { await this.tell('🚝', '하늘열차 슝!', ro(this.board[(s.cell + k) % this.size].name), { t: 1.2 }); await this.fly(n, (s.cell + k) % this.size, true); await this.land(n, true); } break; }
      case 'travel': s.travel = true; await this.tell('✈️', '여행 가자!', '다음 차례에 원하는 곳으로!'); break;
      case 'tax': { let h = 0; for (const i in this.s.owned) h += this.mine(i, n); const v = Math.min(30, h * 5); await this.tell('🧾', '세금 ' + won(v), '저금통에 쏙!', { t: 1.4 }); await this.pay(n, v, 'pot'); break; }
      case 'fund': { this.v.sound('salary'); const v = this.s.pot; this.s.pot = 20; await this.tell('🐷', '저금통 와르르!', '+' + won(v), { party: true }); this.money(n, v); break; }
      // 사막별
      case 'vision': case 'price': case 'signal': if (this.perk(s) === 'key') this.money(n, 10); await this.deck(n, a); break;
      case 'field': {
        if (this.s.worm.warn && this.s.worm.cells.includes(s.cell)) { await this.wormHit(n, s.cell); break; }
        const dig = this.digs(t.spiceField), have = s.spice, p = this.spicePrice();
        const pick = have ? await this.choose(n, '✨ 스파이스 밭이다!', '들고 있으면 하나마다 통행료 +5%', [{ id: 'dig', icon: '⛏️', label: '캐서 모으기', sub: `+${dig}개` }, { id: 'sell', icon: '💰', label: '모두 팔기', sub: `${have}개 → +${won(have * p)}` }], s.money < 40 ? 'sell' : 'dig') : 'dig';
        if (pick === 'sell') { this.spice(n, -have); this.money(n, have * p); } else { this.spice(n, dig); this.say(`⛏️ ${s.name}: 스파이스 +${dig}!`); }
        await this.wait(.8); break;
      }
      case 'blind': this.s.hidden[n] = 1; this.spice(n, 2); await this.tell('🌫️', '안개 속으로 쏙!', '다음 차례까지 친구 카드가 안 통해요. 스파이스 +2'); break;
      case 'council':
        if (this.s.phase === 'council') {
          if (await this.choose(n, '👑 황금의 길을 선언할까?', '모두에게 세금을 받아요', [{ id: 'y', icon: '👑', label: '내가 신황제!', sub: '통행료 2배' }, { id: 'n', icon: '🙅', label: '안 할래', sub: '+30만원' }], 'y') === 'y') {
            this.s.phase = 'reign'; this.s.reign = { seat: n, left: Math.min(t.reignRounds, Math.max(1, this.s.trip.rounds - this.s.trip.done)) }; await this.tell('👑', s.name + ' 신황제!', '모든 통행료 2배, 절반은 금고로', { party: true, color: n, t: 2.6 });
          } else this.money(n, 30);
        } else { this.spice(n, 2); this.money(n, 15); await this.tell('👑', '의회의 선물', '스파이스 +2, +15만원', { t: 1.4 }); } break;
      // 꼬물 우주선
      case 'vent':
        if (Math.random() < .4 && !this.s.bugs[n]) { await this.tell('🕳️', '부스럭…', '환풍구에서 뭔가 톡!', { t: 1.3 }); await this.infect(n); break; }
        { const l = this.board.map((x, i) => x.act === 'vent' && i !== s.cell ? i : -1).filter(i => i >= 0); this.money(n, 10); await this.tell('🕳️', '환풍구 지름길!', '엉금엉금… 뿅! +10만원', { t: 1.3 }); await this.fly(n, any(l)); } break;
      case 'lab':
        if (s.mission) { this.money(n, 10); break; }
        if (await this.choose(n, '🧫 비밀 임무: 표본 회수', t.missionTurns + '차례 안에 초록 둥지에 가기!', [{ id: 'y', icon: '🧫', label: '해 볼래!', sub: '성공 +' + won(t.missionPay) }, { id: 'n', icon: '🙅', label: '안 할래', sub: '+10만원' }], 'y') === 'y') { s.mission = t.missionTurns + 1; await this.tell('🧫', '쉿! 비밀 임무 시작', '친구와 같은 칸에서 만나면 들켜요', { cells: this.tagged('nest') }); } else this.money(n, 10); break;
      case 'pod':
        if (this.s.phase === 'countdown' && !s.saved) { s.saved = true; await this.tell('🛟', s.name + ' 탈출 포드 탑승!', '이제 살았다! +50만원', { party: true }); this.money(n, 50); } else { this.money(n, 15); await this.tell('🛟', '탈출 포드 점검', '+15만원', { t: 1.2 }); } break;
      case 'safe': { this.s.hidden[n] = 1; const had = this.s.bugs[n]; delete this.s.bugs[n]; this.money(n, 20); await this.tell('⛑️', had ? '꼬물이를 떼어 냈어요!' : '여기는 안전해요!', '+20만원, 다음 차례까지 사출 금지'); break; }
      case 'control': this.s.radar = 2; this.money(n, 20); this.push(); await this.tell('🎛️', '중앙 통제실', '레이더가 켜졌어요! +20만원', { cells: [this.s.prowl] }); break;
    }
  }
  // ---------------------------------------------------------------- 축제 달력: 바퀴마다 진짜 대구 축제가 하나씩
  plan() { // 한 판 동안 2월부터 12월까지 흘러가게 고르기
    const want = this.s.span <= 600 ? 8 : this.s.span <= 1200 ? 16 : FAIRS.length, must = ['tteok', 'chimac'], all = FAIRS.map((f, k) => k), rest = all.filter(k => !must.includes(FAIRS[k].id)).sort(() => Math.random() - .5);
    const first = new Set([...all.filter(k => must.includes(FAIRS[k].id)), ...rest.slice(0, want - must.length)]); return [...all.filter(k => first.has(k)), ...all.filter(k => !first.has(k))];
  }
  async openFair() {
    const s = this.s; s.plan ||= this.plan(); s.fk = (s.fk ?? -1) + 1; const k = s.plan[s.fk % s.plan.length], f = FAIRS[k], cell = this.board.findIndex(c => c.name === f.city);
    s.fair = { k, cell }; (s.fairs ||= {})[f.id] = 1; s.night = !!f.night;
    await this.v.fair(f, cell, FAIR_ACT[f.act]); if (this.dead) throw STOP; this.push();
    const own = [...new Set(this.lots(cell).map(b => b.seat))];
    if (f.act === 'feast') { const l = this.last(); this.seats.forEach(x => this.money(x.i, x.i === l ? 40 : 10)); }
    else if (f.act === 'shoes') this.seats.forEach(x => this.give(x.i, 'shoes'));
    else if (f.act === 'card') this.seats.forEach(x => this.give(x.i));
    else if (f.act === 'show') own.forEach(n => this.money(n, 30));
    else if (f.act === 'heat') s.events.push({ icon: '🔥', name: '대프리카 더위', toll: 2, water: true, left: 1 });
    else if (f.act === 'grow') { const b = this.lots(cell).map((b, k) => ({ b, k })).filter(x => x.b.level < 3).sort((a, b) => a.b.level - b.b.level)[0]; if (b) await this.lift(cell, b.k); }
    this.push(); await this.wait(own.length || f.act !== 'grow' ? 1.6 : .4); await this.v.fairEnd(); if (this.dead) throw STOP;
  }
  async fairGift(n) { // 축제에 놀러 온 손님 선물과 도장
    const s = this.seats[n], f = this.fair, got = s.fs ||= {}; if (got[f.id]) return; got[f.id] = 1; const c = Object.keys(got).length;
    await this.tell(f.icon, f.name + ' 도장 꾹!', '축제 선물 +20만원', { party: true, color: n, t: 1.9 }); this.money(n, 20);
    if (c % 3 === 0) { await this.tell('🎪', `축제 도장 ${c}개!`, '+60만원', { party: true, color: n, t: 1.7 }); this.money(n, 60); }
  }
  async corner(n) { // 축제 칸: 이달의 축제에 놀러 가거나 내 도시에 축제 열기
    const s = this.seats[n], f = this.fair, own = Object.keys(this.s.owned).some(i => this.mine(i, n)); if (!f) return this.festival(n); const fresh = !s.fs?.[f.id];
    const p = await this.choose(n, '🎉 어떤 축제로 갈까?', '', [{ id: 'go', icon: f.icon, label: f.name, sub: fresh ? '슝! 선물 +20만원' : '슝! 놀러 가기' }, own ? { id: 'my', icon: '🎉', label: '내 도시에 축제 열기', sub: '통행료 2배' } : { id: 'my', icon: '💵', label: '여기서 구경하기', sub: '+10만원' }], fresh && this.owner(this.s.fair.cell) === null ? 'go' : own ? 'my' : 'go');
    if (p === 'my') return this.festival(n);
    const old = s.pass; s.pass = 0; s.guest = true; await this.fly(n, this.s.fair.cell, true); await this.land(n, true); delete s.guest; if (old === undefined) delete s.pass; else s.pass = old;
  }
  async festival(n) {
    let best = null; for (const i in this.s.owned) if (this.mine(i, n) && (best === null || this.toll(i, n) > this.toll(best, n))) best = +i;
    if (best === null) { this.money(n, 10); await this.tell('🎉', '축제 구경!', '+10만원', { t: 1.3 }); return; }
    this.s.fest = { cell: best, seat: n }; this.v.land(best); await this.tell('🎉', this.board[best].name + ' 축제!', '통행료 2배', { cells: [best], party: true }); this.push();
  }
  async wheel(n, title, list) { const w = [5, 4, 2, 1], t = w.reduce((a, b) => a + b); let r = Math.random() * t, k = 0; while ((r -= w[k]) > 0) k++; await this.v.wheel(n, title, list.map(won), k); if (this.dead) throw STOP; this.money(n, list[k]); await this.wait(.5); }
  // ---------------------------------------------------------------- 행운카드 (대구)
  async card(n) {
    const g = this, s = this.seats[n], all = this.seats;
    const cards = [
      ['💎', '보물 상자 발견', '+80만원!', () => g.money(n, 80)],
      ['🎆', '깜짝 폭죽 파티', '모두 30~100만원!', () => all.forEach(x => g.money(x.i, rnd(3, 10) * 10))],
      ['🎂', '생일 축하해!', '친구마다 20만원씩 받기', async () => { for (const x of all) if (x.i !== n) await g.pay(x.i, 20, n); }],
      ['🛡️', '무료 통행권', '다음 통행료 0원!', () => { s.pass = 0; }], ['🎟️', '반값 통행권', '다음 통행료 반값!', () => { s.pass = Math.min(s.pass ?? 1, .5); }],
      ['🌱', '쑥쑥 마법 콩', '내 건물이 쑥 커져요!', async () => { const t = g.tops(n)[0]; if (t) await g.lift(t.i, t.k); else g.money(n, 60); }],
      ['🎯', '두근두근 도전', '50만원? 150만원에 도전?', async () => { if (await g.choose(n, '🎯 도전할까?', '', [{ id: 'safe', icon: '💵', label: '그냥 받기', sub: '+50만원' }, { id: 'dare', icon: '🔥', label: '도전하기!', sub: '+150 아니면 +10' }], any(['safe', 'dare'])) === 'safe') g.money(n, 50); else { const w = Math.random() < .5; await g.tell(w ? '🎉' : '😅', w ? '성공! +150만원' : '앗, +10만원', '', { party: w }); g.money(n, w ? 150 : 10); } }],
      ['⚡', '번개 자리 바꾸기', '친구와 자리가 뿅!', async () => { const m = any(all.filter(x => x.i !== n && !x.trapped && x.cell !== s.cell)); if (!m) { g.money(n, 50); return; } const a = s.cell, b = m.cell; await g.fly(m.i, a); await g.fly(n, b); await g.land(n, true); }],
      ['🌪️', '빙글 회오리', '아무 칸으로 슝!', async () => { let to; do to = rnd(1, g.size - 1); while (to === s.cell || g.board[to].act === 'jail'); await g.fly(n, to); await g.land(n, true); }],
      ['🎩', '부자의 선물', '제일 부자가 모두에게 20만원씩!', async () => { const t = all.reduce((a, b) => b.money > a.money ? b : a).i; for (const x of all) if (x.i !== t) await g.pay(t, 20, x.i); }],
      ['🏁', '집으로!', '출발로 슝! 월급 받기', async () => { await g.fly(n, 0, true); }], ['🍧', '꿀사과 빙수', '쉼터에서 바로 출발!', () => { s.tickets++; }],
      ['🎁', '카드 폭탄', '손 카드 2장!', () => { g.give(n); g.give(n); }], ['🎉', '우리 동네 축제', '내 도시 통행료 2배', () => g.festival(n)],
      ['💝', '꼴찌의 대역전', '돈이 가장 적은 친구 +100만원!', () => g.money(all.reduce((a, b) => b.money < a.money ? b : a).i, 100)],
      ['🌬️', '팔공산 칼바람', '모두 한 칸 뒤로!', async () => { for (const x of all) if (!x.trapped) await g.move(x.i, 1, true); for (const x of all) if (g.board[x.cell].kind === 'city' && g.due(x.i, x.cell)) await g.toll_(x.i, x.cell); }],
      ['🍗', '치킨 한 마리 더!', '2바퀴 동안 통행료 반값!', () => { g.s.events.push({ icon: '🍗', name: '통행료 반값', toll: .5, left: 2 }); }],
      ['🚝', '하늘열차 승차권', '원하는 도시로!', () => g.travel(n, '🚝 어디로 갈까?')],
      ['🐟', '황금 잉어', '+120만원!', () => g.money(n, 120)], ['🤑', '돈이 두 배!', '최대 +200만원', () => g.money(n, Math.max(60, Math.min(200, s.money)))],
    ];
    let k; do k = rnd(0, cards.length - 1); while (k === this.s.lastCard); this.s.lastCard = k; const c = cards[k]; s.n.card++;
    await this.v.card(n, c[0], c[1], c[2], '행운카드'); if (this.dead) throw STOP; await c[3](); this.push();
  }
  // ---------------------------------------------------------------- 특별맵 카드
  async deck(n, name) {
    const g = this, s = this.seats[n], t = this.t, others = () => this.seats.filter(x => x.i !== n && !x.trapped && !x.travel && !this.s.hidden[x.i]);
    const D = {
      vision: [['👁️', '미래 보기', '다음 주사위를 미리 봐요', async () => {
        for (let k = 0; k < 2; k++) { const a = rnd(1, 6), b = rnd(1, 6), to = g.board[(s.cell + a + b) % g.size]; s.fate = [a, b]; await g.tell('👁️', `다음에 ${a + b}칸!`, to.name + ' 도착', { cells: [(s.cell + a + b) % g.size] }); if (k || await g.choose(n, '이 미래가 좋아?', to.name + ' 도착', [{ id: 'y', icon: '👍', label: '이대로!' }, { id: 'n', icon: '🔄', label: '다른 미래', sub: '한 번만' }], to.act === 'jail' || g.due(n, (s.cell + a + b) % g.size) ? 'n' : 'y') === 'y') break; }
      }], ['🔀', '자리 바꾸기', '친구와 자리를 바꿔요', async () => { const l = others(); if (!l.length) { g.money(n, 15); return; } const o = l.map(x => ({ id: String(x.i), icon: g.board[x.cell].icon, label: x.name, sub: g.board[x.cell].name })); const p = await g.choose(n, '🔀 누구와 바꿀까?', '', [...o, { id: 'n', icon: '✋', label: '안 바꿀래', sub: '+10만원' }], any(o).id); if (p === 'n') g.money(n, 10); else { const a = s.cell, b = g.seats[p].cell; await g.fly(+p, a); await g.fly(n, b); } }],
      ['🛡️', '통행료 면제', '다음 통행료 0원!', () => { s.pass = 0; }], ['✨', '스파이스 광맥', '스파이스 +4', () => g.spice(n, 4)], ['🐪', '황금 낙타 행렬', '룰렛! 최대 150만원', () => g.wheel(n, '황금 낙타 행렬', [30, 50, 80, 150])]],
      price: [['🔮', '되살이 약속', '돈이 모자랄 때 한 번 되살아나요', () => { s.revive = true; }], ['🎭', '얼굴 변신', '통행료 한 번 5만원', () => { s.mask = true; }], ['🌧️', '비밀의 물', '모두 +30만원, 사막이 초록으로', async () => { g.seats.forEach(x => g.money(x.i, 30)); await g.greener(t.greenEvent); }], ['🌪️', '모래바람', '스파이스 2개 날리고 +60만원', () => { g.spice(n, -2); g.money(n, 60); }], ['🎲', '사막의 내기', '스파이스가 두 배! 아니면 절반…', async () => { const w = Math.random() < .6; await g.tell(w ? '✨' : '😅', w ? '두 배!' : '앗, 절반', '', { party: w }); g.spice(n, w ? Math.min(12, Math.max(4, s.spice)) : -Math.floor(s.spice / 2)); }]],
      signal: [['🤧', '꼬물이가 착!', '어… 등이 간질간질해요', () => g.infect(n)], ['🚀', '에어락 사출권', '앞에 있는 친구를 슝! 한 번', () => { s.eject = true; }], ['📟', '비상 레이더', '꼬물이가 어디 있는지 보여요', () => { g.s.radar = 2; }], ['🧴', '간질간질 약', '꼬물이를 떼고 +50만원', () => { delete g.s.bugs[n]; g.money(n, 50); }], ['📦', '떠다니는 보급품', '+80만원!', () => g.money(n, 80)], ['🐈', '야옹! 고양이였어', '깜짝이야… +40만원', () => g.money(n, 40)], ['🧰', '선장의 비밀 금고', '룰렛! 최대 150만원', () => g.wheel(n, '비밀 금고', [30, 50, 80, 150])]],
    }[name];
    let k; do k = rnd(0, D.length - 1); while (k === (this.s.lastDeck ||= {})[name]); this.s.lastDeck[name] = k; const c = D[k]; s.n.card++;
    await this.v.card(n, c[0], c[1], c[2], this.board[s.cell].name); if (this.dead) throw STOP; await c[3](); this.push();
  }
  spice(n, v) { const s = this.seats[n]; s.spice = Math.max(0, s.spice + v); this.v.gain(n, '✨', (v > 0 ? '+' : '') + v); this.push(); }
  async greener(v) { const was = this.s.green; this.s.green = Math.min(100, was + v); for (const [k, x] of [[25, '사막에 싹이 났어요!'], [50, '초록이 번져요!'], [75, '오아시스가 생겼어요!'], [100, '사막에 바다가 왔어요!']]) if (was < k && this.s.green >= k) await this.tell('🌱', x, '스파이스 하나에 ' + won(this.spicePrice())); this.push(); }
  async wormHit(n, i) {
    await this.v.worm([i]); this.hurt(i); const to = (i + rnd(3, 7)) % this.size; await this.tell('🐛', '꿀꺽… 퉤!', '모래벌레가 ' + ro(this.board[to].name) + ' 던졌어요', { t: 1.5 }); this.s.worm.cells = []; await this.fly(n, to);
  }
  hurt(i) { const l = this.lots(i); if (!l.length) return false; for (const b of l) if (b.level > 1) b.level--; this.s.trouble[i] = 2; this.v.land(i); return true; }
  async arriveSpecial(n, i) {
    if (this.s.map === 'dune') {
      if (this.s.worm.warn && this.s.worm.cells.includes(i)) { await this.wormHit(n, i); return true; }
      if (this.board[i].tags.includes('water')) { this.say('💧 사막이 조금 더 초록으로'); await this.greener(this.t.greenWater); }
    }
    if (this.s.map === 'hive') { await this.missionMove(n); await this.meet(n); await this.eject(n); }
    return false;
  }
  async infect(n) { if (this.s.bugs[n]) return; this.s.bugs[n] = this.t.bugTurns; await this.v.secret(n, '🤧', '꼬물이가 붙었어요!', this.t.bugTurns + '차례 뒤에 뿅! 대피소에서 떼요'); }
  async meet(n) { const s = this.seats[n]; if (s.cell !== this.s.prowl || this.s.bugs[n]) return; await this.tell('👾', '악! 꼬물이다!', '여기 숨어 있었어요', { cells: [s.cell], t: 1.4 }); await this.infect(n); this.s.prowl = (this.s.prowl + rnd(8, 14)) % this.size; this.push(); }
  async missionMove(n) {
    const s = this.seats[n];
    for (const x of this.seats) if (x.mission && x.i !== n && x.cell === s.cell) { x.mission = 0; await this.tell('🔦', '비밀 임무를 들켰다!', '모두 10만원씩 내요'); for (const y of this.seats) await this.pay(y.i, this.t.missionFine, 'pot'); }
    if (s.mission && this.board[s.cell].tags.includes('nest')) { s.mission = 0; await this.tell('🧫', '표본 회수 성공!', '+' + won(this.t.missionPay), { party: true }); this.money(n, this.t.missionPay); }
  }
  async eject(n) {
    const s = this.seats[n]; if (!s.eject) return; const l = this.seats.filter(x => x.i !== n && !x.trapped && !this.s.hidden[x.i] && (x.cell - s.cell + this.size) % this.size <= 1); if (!l.length) return;
    const p = await this.choose(n, '🚪 에어락 문을 열까?', '', [...l.map(x => ({ id: String(x.i), icon: '🚀', label: x.name + ' 슝!', sub: '우주로 날려요' })), { id: 'n', icon: '✋', label: '아껴 두기' }], String(l[0].i));
    if (p === 'n') return; s.eject = false; const to = Math.random() < .5 ? this.m.jail : 0; await this.tell('🚪', '슈우웅! 우주로!', this.seats[p].name + ' → ' + this.board[to].name, { t: 1.4 }); await this.fly(+p, to); this.seats[p].trapped = to === this.m.jail;
  }
  async burst(n) {
    const s = this.seats[n]; await this.tell('👾', s.name + ': 에… 에취!', '꼬물이가 뿅!', { t: 1.6 });
    for (const x of this.seats) if (x.i !== n && !this.s.hidden[x.i] && this.near(x.cell, s.cell) <= this.t.burstRange) await this.pay(x.i, this.t.burstTake, n);
    this.money(n, 30); s.trapped = false; await this.fly(n, 0); await this.tell('🚿', '깨끗이 씻고 새 출발!', '+30만원', { t: 1.3 });
  }
  // ---------------------------------------------------------------- 차례
  roll(zone) { let a, b; const z = ZONES[zone], aim = Math.random() < .62; do { a = rnd(1, 6); b = rnd(1, 6); } while (aim && (a + b < z.range[0] || a + b > z.range[1])); return [a, b, a + b >= z.range[0] && a + b <= z.range[1]]; }
  handBest(n) { // 컴퓨터가 굴리기 전에 쓸 카드
    const s = this.seats[n]; if (s.trapped) return null;
    if (s.hand.includes('pouch')) return 'pouch'; if (s.hand.includes('train') && this.nextEmpty(n) && s.money > 40) return 'train';
    if (s.hand.includes('pick')) for (let k = 1; k <= 6; k++) { const i = (s.cell + k) % this.size; if (this.board[i].kind === 'city' && !this.lots(i).length) return 'pick'; }
    return Math.random() < .3 && s.hand.includes('shoes') ? 'shoes' : null;
  }
  async turn(n) {
    const s = this.seats[n]; await this.v.turn(n); if (this.dead) throw STOP; this.push(); if (this.s.hidden[n] !== undefined) { if (--this.s.hidden[n] < 0) delete this.s.hidden[n]; }
    if (this.s.map === 'hive') {
      if (s.mission && --s.mission <= 0) { await this.tell('🧫', '표본을 놓쳤어요!', '모두 청소비 10만원'); for (const x of this.seats) await this.pay(x.i, this.t.missionFine, 'pot'); }
      if (this.s.bugs[n] && --this.s.bugs[n] <= 0) { delete this.s.bugs[n]; await this.burst(n); return; }
      if (Object.keys(this.s.owned).some(i => this.board[i].region === 'C' && this.mine(i, n))) { this.s.radar = Math.max(1, this.s.radar); const f = this.seats.filter(x => x.i !== n && this.near(x.cell, s.cell) <= 3).length; if (f) { this.say(`📟 ${s.name}: 레이더에 ${f}명!`); this.money(n, f * this.t.trackGift); } }
    }
    let doubles = 0, used = false;
    for (;;) {
      if (s.travel) { s.travel = false; await this.travel(n, '✈️ 어디로 갈까?'); return; }
      if (s.trapped && s.tickets > 0) { s.tickets--; s.trapped = false; this.say(this.m.escape.pass || '🎫 탈출권 사용!'); await this.wait(.8); }
      if (s.trapped && s.money >= 10 && await this.choose(n, this.m.escape.title, '', [{ id: 'pay', icon: this.m.escape.icon, label: this.m.escape.label, sub: '-10만원' }, this.m.escape.rest ? { id: 'roll', icon: '🥤', label: this.m.escape.rest, sub: '+20만원 (더블이면 출발)' } : { id: 'roll', icon: '🎲', label: '주사위 도전', sub: '더블이면 탈출' }], s.money >= 50 ? 'pay' : 'roll') === 'pay') { await this.pay(n, 10, 'pot'); s.trapped = false; }
      const act = await this.v.roll(n, { cpu: s.cpu, card: s.cpu && !used ? this.handBest(n) : null, can: !used && !s.trapped, zone: s.cpu ? rnd(0, 2) : 1 }); if (this.dead) throw STOP;
      if (act.card) {
        used = true; const c = act.card; if (!this.spend(n, c)) continue;
        if (c === 'pouch') { this.money(n, 15); await this.wait(.6); continue; }
        if (c === 'shoes') { s.extra = 3; await this.wait(.4); continue; }
        if (c === 'train') { const k = this.nextEmpty(n); if (!k) { this.money(n, 10); continue; } await this.fly(n, (s.cell + k) % this.size, true); await this.land(n, true); return; }
        if (c === 'pick') { const o = [1, 2, 3, 4, 5, 6].map(k => { const x = this.board[(s.cell + k) % this.size]; return { id: String(k), icon: x.icon, label: k + '칸', sub: x.name, v: x.kind === 'city' ? this.due(n, (s.cell + k) % this.size) ? -5 : this.lots((s.cell + k) % this.size).length < 3 ? 5 + this.m.tier[x.region] : 1 : x.act === 'jail' ? -9 : 2 }; }); const k = +await this.choose(n, '🎯 몇 칸 갈까?', '', o, [...o].sort((a, b) => b.v - a.v)[0].id); await this.move(n, k); await this.land(n); return; }
      }
      let [a, b, hit] = s.fate ? [...s.fate, false] : this.roll(act.zone); delete s.fate;
      if (this.force) { // 시험용: 정한 칸으로
        const d = (this.force - s.cell + this.size) % this.size; a = Math.min(6, d - 1); b = d - a; delete this.force; }
      await this.v.dice(n, a, b, act.zone); if (this.dead) throw STOP;
      let steps = a + b + (s.extra || 0); s.extra = 0; if (s.slow) { s.slow = false; steps = Math.ceil(steps / 2); this.say('🐢 아직 어질어질… 반만 가요'); await this.wait(.7); }
      if (hit && this.perk(s) === 'aim') this.money(n, 2);
      if (s.trapped) { s.trapped = false; const rest = this.m.escape.rest; if (a !== b) { if (rest) { await this.tell('🥤', '푹 쉬었어요!', '+20만원, 다음 차례에 출발', { t: 1.7 }); this.money(n, 20); } else await this.tell(this.m.escape.lock, '아쉽다!', '다음 차례에 나가요', { t: 1.2 }); return; } await this.tell('🎉', rest ? '더블! 힘이 불끈!' : '더블! 탈출!', '', { t: 1 }); }
      await this.move(n, steps); const here = this.s.map; await this.land(n); if (this.s.map !== here) return;
      if (a !== b || doubles >= 2 || s.trapped || s.travel) return;
      doubles++; this.v.sound('double'); if (this.perk(s) === 'double') this.money(n, 6); await this.tell('✨', '더블!', s.name + ' 한 번 더!', { t: 1.1, color: n });
    }
  }
  async roundEnd() {
    const s = this.s, left = s.left / s.span; s.round++;
    s.events = s.events.filter(e => --e.left > 0); for (const i in s.trouble || {}) if (--s.trouble[i] <= 0) delete s.trouble[i];
    if (!s.late && left < 1 / 3) { s.late = true; await this.tell('⏰', '이제 막바지!', '월급이 두 배로 늘어요'); }
    if (s.map === 'daegu') {
      await this.openFair();
    }
    this.push();
  }
  // ---------------------------------------------------------------- 차원문: 다 함께 다른 세상에 다녀오기
  async door(n, turns = -1) { // turns: 지금 차례는 세지 않아요
    const s = this.s, open = ['dune', 'hive'].filter(x => !s.visits.includes(x)); if (s.trip) return;
    if (!open.length || s.left < 75) { await this.tell('🌀', '차원문이 쿨쿨 자요', '대신 선물! +30만원', { t: 1.5 }); this.money(n, 30); return; }
    const id = open.length > 1 ? await this.choose(n, '🌀 어디로 가 볼까?', '모두 함께 떠나요!', open.map(x => ({ id: x, icon: MAPS[x].icon, label: MAPS[x].short, sub: x === 'dune' ? '모래벌레 조심!' : '꼬물이 조심!' })), any(open)) : open[0];
    if (await this.v.ready(id) === false) { await this.tell('🌀', '차원문이 흔들려요', '인터넷이 약해요. 대신 +30만원', { t: 1.8 }); this.money(n, 30); return; }
    await this.warp(id, turns);
  }
  async warp(id, turns) {
    const s = this.s, rounds = s.span <= 600 ? 3 : 4; s.visits.push(id);
    s.home = { owned: s.owned, events: s.events, fest: s.fest, fair: s.fair, night: s.night, seats: this.seats.map(x => ({ cell: x.cell, trapped: !!x.trapped, travel: !!x.travel, boss: x.boss })) };
    Object.assign(s, { map: id, owned: {}, events: [], fest: null, fair: null, night: false, hidden: {}, trouble: {}, bugs: {}, reign: null, count: 0, radar: 0, phase: 'open', trip: { rounds, done: 0, turns } });
    if (id === 'dune') Object.assign(s, { green: MAPS.dune.tune.greenStart, worm: { warn: false, rest: 1, cells: [] } }); else s.prowl = rnd(18, 30);
    for (const x of this.seats) Object.assign(x, { cell: 0, trapped: false, travel: false, boss: {}, spice: 0, mission: 0, eject: false, saved: false, mask: false, revive: false, slow: false, extra: 0, fate: undefined });
    this.bind(); await this.v.world(id, rounds); if (this.dead) throw STOP; if (id === 'dune') this.seats.forEach(x => this.spice(x.i, this.t.spiceStart)); this.push();
  }
  async back() { // 집으로: 여기서 지은 건물은 제값에 팔려요
    const s = this.s, h = s.home, got = this.seats.map(x => { let v = s.map === 'dune' ? x.spice * this.spicePrice() : 0; for (const i in s.owned) for (const b of this.lots(i)) if (b.seat === x.i) v += this.worth(this.board[i], b); return v; });
    await this.tell('🏠', '대구로 돌아가요!', '지은 건물은 제값에 팔려요', { t: 2, party: true }); got.forEach((v, n) => this.money(n, v)); await this.wait(1.2);
    Object.assign(s, { map: 'daegu', owned: h.owned, events: h.events, fest: h.fest, fair: h.fair || null, night: h.night, trip: null, home: null, worm: null, reign: null, count: 0, radar: 0, phase: null, hidden: {}, trouble: {}, bugs: {} });
    this.seats.forEach((x, n) => Object.assign(x, h.seats[n], { spice: 0, mission: 0, eject: false, saved: false, mask: false, revive: false, slow: false, extra: 0, fate: undefined }));
    this.bind(); await this.v.world('daegu'); if (this.dead) throw STOP; this.push();
  }
  async duneRound(rest) { // rest: 남은 바퀴
    const s = this.s, t = this.t, w = s.worm;
    if (s.reign) {
      this.say('👑 신황제에게 세금 10만원씩'); for (const x of this.seats) if (x.i !== s.reign.seat) await this.pay(x.i, t.tax, s.reign.seat);
      if (--s.reign.left <= 0 || !rest) {
        s.reign = null; s.phase = 'after'; await this.tell('💫', '황금의 길이 열렸어요!', '금고를 활짝! 꼴찌가 절반을 받아요', { party: true });
        const pot = s.pot + 40, low = this.last(); s.pot = 20; for (const x of this.seats) this.money(x.i, Math.round((x.i === low ? pot / 2 : pot / 2 / (this.seats.length - 1)) / 5) * 5);
      }
    }
    if (!rest) return;
    if (s.phase === 'open') { s.phase = 'council'; await this.tell('👑', '황금의 길 의회가 열렸어요!', '의회 칸에 먼저 가면 신황제!', { cells: [this.find('council')], t: 2.4 }); }
    else if (s.phase === 'council' && rest === 1) await this.act('council', this.last());
    if (w.warn) { w.warn = false; w.rest = 1; if (w.cells.length) { await this.v.worm(w.cells); let broke = false; for (const i of w.cells) broke = this.hurt(i) || broke; if (broke) await this.tell('🔧', '건물이 흔들렸어요', '두 바퀴 동안 통행료 절반', { t: 1.6 }); w.cells = []; } }
    else if (--w.rest <= 0) { const l = this.tagged('sand').sort(() => Math.random() - .5); w.warn = true; w.cells = l.slice(0, t.wormCells); this.push(); await this.tell('⚠️', '모래가 들썩들썩!', '반짝이는 칸을 피해요!', { cells: w.cells, t: 2.2 }); }
  }
  async hiveRound(rest) {
    const s = this.s, t = this.t; s.radar = Math.max(0, s.radar - 1); s.prowl = (s.prowl + rnd(...t.prowl)) % this.size; if (s.prowl === 0 || this.board[s.prowl].act === 'safe') s.prowl++;
    s.count = rest;
    if (s.phase === 'open') { s.phase = 'countdown'; this.v.sound('bad'); await this.tell('🚨', '자폭 시퀀스 가동!', rest + '바퀴 안에 탈출 포드(🛟)를 밟아요!', { cells: this.tagged('pod'), t: 2.8 }); }
    else if (rest) await this.tell('🚨', `자폭까지 ${rest}바퀴!`, '탈출 포드로 달려요!', { cells: this.tagged('pod') });
    else {
      const rich = this.seats.reduce((a, b) => this.wealth(b.i) > this.wealth(a.i) ? b : a); rich.saved = true;
      await this.tell('🚀', '탈출 성공!', this.seats.filter(x => x.saved).map(x => x.name).join(', ') + ' +100만원', { party: true, t: 2.6 }); for (const x of this.seats) this.money(x.i, x.saved ? t.survive : -Math.min(t.lost, x.money));
    }
  }
  async worldRound() {
    const s = this.s, rest = s.trip.rounds - ++s.trip.done; s.trip.turns = 0; for (const i in s.trouble) if (--s.trouble[i] <= 0) delete s.trouble[i];
    await this[s.map === 'dune' ? 'duneRound' : 'hiveRound'](rest); this.push(); if (!rest) await this.back();
  }
  async run() {
    try {
      if (!this.s.opened) { await this.v.intro(this); if (this.dead) return; this.s.opened = true; }
      if (!this.s.fair && !this.s.trip && !this.s.plan) await this.openFair();
      while (!this.s.over) {
        this.v.save(this.s); await this.turn(this.s.turn); if (this.dead) return;
        this.s.turn = (this.s.turn + 1) % this.seats.length;
        if (this.s.trip && ++this.s.trip.turns >= this.seats.length) await this.worldRound();
        if (this.s.turn === 0 && !this.s.trip) { if (this.s.left <= 0) this.s.over = true; else await this.roundEnd(); }
      }
      this.v.save(null); await this.v.finish(this);
    } catch (e) { if (e !== STOP) { this.v.fail(e); throw e; } }
  }  stop() { this.dead = true; }
}
