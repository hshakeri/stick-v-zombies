/** How the page draws its little pictures. Both editions put iconSVG of 3d/js/icons.js here. */
export const looks = { icon: () => '' };

/** A short word in the game's lettering, with an ink line around it so it reads on anything. */
export function label(ctx, text, x, y, color, size = 13) {
  ctx.save();
  ctx.font = `400 ${size}px 'Bungee', Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.38;
  ctx.strokeStyle = '#1a1c2e';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
