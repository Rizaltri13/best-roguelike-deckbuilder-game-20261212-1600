// Mouse and keyboard input for Dek Lembah Kabut.
// One job: turn raw browser events into game-space clicks, hovers and
// key actions; main.js decides what they mean on each screen.

import { VIEW } from './config.js';

export function createInput(canvas, handlers) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * VIEW.w,
      y: ((ev.clientY - rect.top) / rect.height) * VIEW.h,
    };
  }
  canvas.addEventListener('mousemove', (ev) => {
    const p = toGame(ev);
    handlers.onMove(p.x, p.y);
  });
  canvas.addEventListener('mousedown', (ev) => {
    const p = toGame(ev);
    handlers.onClick(p.x, p.y);
  });
  canvas.addEventListener('touchstart', (ev) => {
    const touch = ev.touches[0];
    if (touch) {
      const p = toGame(touch);
      handlers.onClick(p.x, p.y);
    }
    ev.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', (ev) => {
    const key = ev.key;
    if (key >= '1' && key <= '9') handlers.onKey('card' + key);
    else if (key === 'e' || key === 'E' || key === 'Enter') handlers.onKey('end');
    else if (key === ' ') { handlers.onKey('end'); ev.preventDefault(); }
    else if (key === 'd' || key === 'D') handlers.onKey('deck');
    else if (key === 'h' || key === 'H') handlers.onKey('help');
    else if (key === 'm' || key === 'M') handlers.onKey('mute');
    else if (key === 'r' || key === 'R') handlers.onKey('restart');
    else if (key === 's' || key === 'S') handlers.onKey('skip');
    else if (key === 'Escape') handlers.onKey('escape');
    else if (key === 'ArrowLeft') handlers.onKey('left');
    else if (key === 'ArrowRight') handlers.onKey('right');
  });
  return { toGame };
}

export function hitRect(x, y, rect) {
  return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function hitCircle(x, y, cx, cy, r) {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}
