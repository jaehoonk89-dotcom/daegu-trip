// 화면 크기와 방향. 휴대폰을 세로로 들고 있으면 게임을 옆으로 눕혀서 넓게 보여 줘요
export const stage = { w: innerWidth, h: innerHeight, turn: false, land: true, phone: false };
const coarse = matchMedia('(pointer: coarse)');
export function fit() {
  const w = innerWidth, h = innerHeight, s = stage; s.phone = Math.min(w, h) <= 620 && (coarse.matches || location.hash === '#test');
  s.turn = s.phone && s.land && h > w; s.w = s.turn ? h : w; s.h = s.turn ? w : h;
  const b = document.body, c = b.classList, r = document.documentElement.style, L = s.w > s.h;
  b.style.width = s.w + 'px'; b.style.height = s.h + 'px'; b.style.transform = s.turn ? `translateX(${w}px) rotate(90deg)` : '';
  r.setProperty('--vw', s.w / 100 + 'px'); r.setProperty('--vh', s.h / 100 + 'px'); r.setProperty('--vmax', Math.max(w, h) / 100 + 'px');
  c.toggle('turned', s.turn); c.toggle('short', L && s.h <= 620); c.toggle('slim', s.w <= 480); c.toggle('flat', s.w / s.h >= 1.1);
}
export const spot = (x, y) => stage.turn ? [y, innerWidth - x] : [x, y]; // 누른 곳을 눕힌 화면의 자리로
export const size = e => { const r = e.getBoundingClientRect(); return stage.turn ? [r.height, r.width] : [r.width, r.height]; };
fit(); addEventListener('resize', fit);
