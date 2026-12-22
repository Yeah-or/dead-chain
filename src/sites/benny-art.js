// The same drawing is baked into the city and roadside sheets at build time.
// A missing image must not block the rest of the locations from loading.
async function loadPortrait() {
  if (typeof Image === 'undefined') return null;
  try {
    const img = new Image();
    img.src = new URL('./benny-electric.jpg', import.meta.url).href;
    await img.decode();
    return img.naturalWidth && img.naturalHeight ? img : null;
  } catch { return null; }
}
export const electricBenny = await loadPortrait();

// The small centre frame needs a close-up. Crop around the hair, eyes and
// tie and leave the two neighbouring collection portraits untouched.
export function paintBennyPortrait(g, w, h, art = electricBenny) {
  g.save();
  if (art) {
    const side = Math.round(art.naturalWidth * .68);
    g.imageSmoothingQuality = 'high';
    g.drawImage(art, art.naturalWidth - side, Math.round(art.naturalHeight * .022),
      side, side, 0, 0, w, h);
  } else {
    g.fillStyle = '#112438';
    g.fillRect(0, 0, w, h);
    quntCoin(g, w / 2, h * .48, w * .36, -.14);
  }
  g.restore();
}

// A coin with his mark on it
export function quntCoin(g, x, y, r, tilt = 0) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(1, 0.94);
  const gold = g.createLinearGradient(-r, -r, r, r); gold?.addColorStop(0, '#fff1a6'); gold?.addColorStop(0.5, '#f0b93a'); gold?.addColorStop(1, '#a9681a');
  g.fillStyle = '#7a4a10'; g.beginPath(); g.arc(0, r * 0.1, r, 0, 7); g.fill();
  g.fillStyle = gold || '#f0b93a'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.strokeStyle = '#8a5514'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(0, 0, r * 0.78, 0, 7); g.stroke();
  g.fillStyle = '#6b3f0c'; g.font = `800 ${r * 1.05}px "Helvetica Neue", Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Q', 0, r * 0.05);
  g.restore(); g.textBaseline = 'alphabetic';
}
