// STUB — art agent replaces this file. Interface per docs/architecture.md.
export const PORTRAIT_IDS = ['orrin','hal','jas','ilyas','lucan','ossian','tam','edric','monk','bargeman','elder','guard','scholar','innkeep'];
const COL = {orrin:'#c9793a',hal:'#7d8ea6',jas:'#c0392b',ilyas:'#4b4fa8',lucan:'#e8d9a0'};
export function drawPortrait(ctx, who, expr, x, y, size, opts = {}) {
  ctx.save(); ctx.fillStyle = COL[who] || '#888'; ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#f1d3b3'; ctx.beginPath(); ctx.arc(x + size / 2, y + size * 0.45, size * 0.28, 0, 7); ctx.fill();
  ctx.fillStyle = '#000'; ctx.font = `${size * 0.12}px sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(expr || '', x + size / 2, y + size * 0.95); ctx.restore();
}
