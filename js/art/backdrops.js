// STUB — art agent replaces this file.
export const BACKDROP_IDS = ['caldmere','caldmere_square','foundry','fens','fens_shrine','lanthorn','archive','stair','highchoir','hushed','mouth','lastbell','camp','title'];
export const GROUND_Y = h => h * 0.78;
export function drawBackdrop(ctx, id, camX, w, h, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2140'); g.addColorStop(1, '#c97b5a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2a2438'; for (let i = -1; i < w / 200 + 2; i++) { const x = i * 200 - (camX * 0.3) % 200; ctx.beginPath(); ctx.moveTo(x, h * 0.78); ctx.lineTo(x + 100, h * 0.45); ctx.lineTo(x + 200, h * 0.78); ctx.fill(); }
  ctx.fillStyle = '#15121f'; ctx.fillRect(0, GROUND_Y(h), w, h);
}
