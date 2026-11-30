// STUB — art agent replaces this file.
const COL = {orrin:'#c9793a',hal:'#7d8ea6',jas:'#c0392b',ilyas:'#4b4fa8',lucan:'#e8d9a0'};
export function drawFigure(ctx, who, x, y, scale = 1, o = {}) {
  const h = 150 * scale, bob = o.pose === 'walk' ? Math.sin((o.t || 0) * 10) * 3 : 0;
  ctx.save(); ctx.fillStyle = COL[who] || '#999'; ctx.fillRect(x - 18 * scale, y - h * 0.8 + bob, 36 * scale, h * 0.8);
  ctx.fillStyle = '#f1d3b3'; ctx.beginPath(); ctx.arc(x, y - h * 0.88 + bob, 16 * scale, 0, 7); ctx.fill(); ctx.restore();
}
export function enemySize(look) { return { w: 120, h: 140 }; }
export function drawEnemy(ctx, look, x, y, scale = 1, o = {}) {
  const s = enemySize(look); ctx.save(); ctx.fillStyle = '#5a3d6b';
  ctx.beginPath(); ctx.ellipse(x, y - s.h * scale / 2, s.w * scale / 2, s.h * scale / 2, 0, 0, 7); ctx.fill(); ctx.restore();
}
export function drawProp(ctx, kind, x, y, scale = 1, t = 0) {
  ctx.save(); ctx.fillStyle = '#d9b45a'; ctx.fillRect(x - 15 * scale, y - 30 * scale, 30 * scale, 30 * scale);
  ctx.fillStyle = '#000'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(kind, x, y - 34 * scale); ctx.restore();
}
