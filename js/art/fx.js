// STUB — art agent replaces this file.
let fx = [];
export function spawnFx(kind, x, y, opts = {}) { fx.push({ kind, x, y, opts, life: 0.6 }); }
export function updateFx(dt) { fx.forEach(f => { f.life -= dt; if (f.kind === 'number') f.y -= 40 * dt; }); fx = fx.filter(f => f.life > 0); }
export function drawFx(ctx) { for (const f of fx) { ctx.save(); ctx.globalAlpha = Math.max(0, f.life / 0.6);
  if (f.kind === 'number') { ctx.fillStyle = f.opts.color || '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(f.opts.text, f.x, f.y); }
  else { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, 40 * (1 - f.life / 0.6) + 5, 0, 7); ctx.stroke(); } ctx.restore(); } }
