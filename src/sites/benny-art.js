// Benny from QUNT, drawn flat for posters and screens: teal skin going off, thick brows, no nose to speak of,
// pink lips, a full head of wavy hair and the dark green suit he was buried in. Colours as in benny.js.
const C = { skin: '#5fbb95', dark: '#357f6b', rot: '#7d9a68', bruise: '#4a4a63', wound: '#4a1520', hair: '#4a4945', hairLight: '#7b7a73', hairDark: '#201f1d', brow: '#2a2a2e',
  lip: '#ee7f88', lipDark: '#b04c57', mouth: '#23090e', tooth: '#d8cf9f', eye: '#eef2e4', blind: '#b9cdd0', ink: '#071410', suit: '#1c5140', suitDark: '#0e3026', lapel: '#26634f', shirt: '#c9dad3', tie: '#cf2a20', tieDark: '#8e1812' };

// r: half the height of his head. mood: 'grin' (teeth), 'smirk', or 'wink'
export function benny(g, cx, cy, r, mood = 'grin') {
  const e = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(cx + x * r, cy + y * r, rx * r, ry * r, rot, 0, 7); };
  g.save(); g.lineJoin = g.lineCap = 'round';
  // Shoulders, the suit, the shirt and what is left of the tie
  g.fillStyle = C.suit; g.beginPath(); g.moveTo(cx - 1.55 * r, cy + 2.1 * r); g.quadraticCurveTo(cx - 1.5 * r, cy + 1.12 * r, cx - 0.5 * r, cy + 0.98 * r); g.lineTo(cx + 0.5 * r, cy + 0.98 * r); g.quadraticCurveTo(cx + 1.5 * r, cy + 1.12 * r, cx + 1.55 * r, cy + 2.1 * r); g.closePath(); g.fill();
  g.fillStyle = C.shirt; g.beginPath(); g.moveTo(cx - 0.42 * r, cy + 0.98 * r); g.lineTo(cx, cy + 1.95 * r); g.lineTo(cx + 0.42 * r, cy + 0.98 * r); g.closePath(); g.fill();
  g.fillStyle = C.tie; g.beginPath(); g.moveTo(cx - 0.11 * r, cy + 1.12 * r); g.lineTo(cx + 0.11 * r, cy + 1.12 * r); g.lineTo(cx + 0.17 * r, cy + 1.8 * r); g.lineTo(cx + 0.03 * r, cy + 2.1 * r); g.lineTo(cx - 0.15 * r, cy + 1.75 * r); g.closePath(); g.fill();
  g.fillStyle = C.tieDark; g.beginPath(); g.moveTo(cx - 0.13 * r, cy + 1.04 * r); g.lineTo(cx + 0.13 * r, cy + 1.04 * r); g.lineTo(cx + 0.09 * r, cy + 1.22 * r); g.lineTo(cx - 0.09 * r, cy + 1.22 * r); g.closePath(); g.fill();
  for (const k of [-1, 1]) { g.fillStyle = C.lapel; g.beginPath(); g.moveTo(cx + k * 0.5 * r, cy + 0.98 * r); g.lineTo(cx + k * 0.86 * r, cy + 1.34 * r); g.lineTo(cx + k * 0.5 * r, cy + 1.5 * r); g.lineTo(cx + k * 0.12 * r, cy + 2.1 * r); g.lineTo(cx + k * 0.02 * r, cy + 1.95 * r); g.closePath(); g.fill(); }
  g.strokeStyle = C.suitDark; g.lineWidth = 0.035 * r; g.beginPath(); g.moveTo(cx + 0.95 * r, cy + 1.5 * r); g.lineTo(cx + 1.12 * r, cy + 1.62 * r); g.lineTo(cx + 1 * r, cy + 1.78 * r); g.stroke(); // a tear in the shoulder
  // Neck and ears
  g.fillStyle = C.dark; g.beginPath(); g.roundRect(cx - 0.3 * r, cy + 0.6 * r, 0.6 * r, 0.5 * r, 0.1 * r); g.fill();
  g.fillStyle = C.skin; for (const k of [-1, 1]) { e(k * 0.8, 0.06, 0.13, 0.2); g.fill(); }
  // The head: wide across the cheekbones, hollow under them
  const skin = g.createRadialGradient(cx - 0.2 * r, cy - 0.3 * r, 0.1 * r, cx, cy, 1.15 * r); skin?.addColorStop(0, '#79d2ac'); skin?.addColorStop(0.6, C.skin); skin?.addColorStop(1, C.dark);
  g.fillStyle = skin || C.skin; // a canvas that cannot shade still gets his colour g.beginPath(); g.moveTo(cx - 0.76 * r, cy - 0.2 * r); g.bezierCurveTo(cx - 0.8 * r, cy - 1.05 * r, cx + 0.8 * r, cy - 1.05 * r, cx + 0.76 * r, cy - 0.2 * r); g.bezierCurveTo(cx + 0.78 * r, cy + 0.42 * r, cx + 0.42 * r, cy + 0.98 * r, cx, cy + 1 * r); g.bezierCurveTo(cx - 0.42 * r, cy + 0.98 * r, cx - 0.78 * r, cy + 0.42 * r, cx - 0.76 * r, cy - 0.2 * r); g.fill();
  g.globalAlpha = 0.55; g.fillStyle = C.rot; e(0.46, 0.42, 0.17, 0.13, 0.5); g.fill(); e(-0.5, -0.52, 0.13, 0.09, -0.4); g.fill(); g.fillStyle = C.bruise; e(-0.52, 0.34, 0.12, 0.16, 0.3); g.fill(); g.globalAlpha = 1;
  g.globalAlpha = 0.3; g.fillStyle = C.dark; for (const k of [-1, 1]) { e(k * 0.5, 0.36, 0.15, 0.26, k * 0.35); g.fill(); } g.globalAlpha = 1; // hollow cheeks
  // Sockets, eyes and the brows over them
  for (const k of [-1, 1]) {
    g.fillStyle = 'rgba(20,50,45,.55)'; e(k * 0.33, -0.1, 0.25, 0.2); g.fill();
    const shut = mood === 'wink' && k > 0;
    if (shut) { g.strokeStyle = C.ink; g.lineWidth = 0.05 * r; g.beginPath(); g.arc(cx + k * 0.33 * r, cy - 0.12 * r, 0.15 * r, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    else { g.fillStyle = k < 0 ? C.eye : C.blind; e(k * 0.33, -0.08, 0.17, 0.135); g.fill(); if (k < 0) { g.fillStyle = C.ink; e(k * 0.33 + 0.03, -0.07, 0.05, 0.055); g.fill(); g.fillStyle = '#fff'; e(k * 0.33 + 0.01, -0.1, 0.018, 0.018); g.fill(); } else { g.fillStyle = 'rgba(120,150,150,.7)'; e(k * 0.33 - 0.02, -0.07, 0.045, 0.05); g.fill(); } }
    g.strokeStyle = C.brow; g.lineWidth = 0.13 * r; g.beginPath(); g.moveTo(cx + k * 0.1 * r, cy - (mood === 'smirk' && k > 0 ? 0.36 : 0.27) * r); g.quadraticCurveTo(cx + k * 0.34 * r, cy - (k > 0 && mood === 'smirk' ? 0.5 : 0.4) * r, cx + k * 0.6 * r, cy - 0.27 * r); g.stroke();
  }
  // No nose: two slits where it was
  g.strokeStyle = C.ink; g.lineWidth = 0.035 * r; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(cx + k * 0.05 * r, cy + 0.2 * r); g.lineTo(cx + k * 0.08 * r, cy + 0.3 * r); g.stroke(); }
  // The mouth
  if (mood === 'grin') {
    g.fillStyle = C.lip; g.beginPath(); g.moveTo(cx - 0.4 * r, cy + 0.5 * r); g.quadraticCurveTo(cx, cy + 0.42 * r, cx + 0.42 * r, cy + 0.46 * r); g.quadraticCurveTo(cx + 0.3 * r, cy + 0.9 * r, cx, cy + 0.86 * r); g.quadraticCurveTo(cx - 0.3 * r, cy + 0.86 * r, cx - 0.4 * r, cy + 0.5 * r); g.fill();
    g.fillStyle = C.mouth; g.beginPath(); g.moveTo(cx - 0.31 * r, cy + 0.54 * r); g.quadraticCurveTo(cx, cy + 0.5 * r, cx + 0.33 * r, cy + 0.52 * r); g.quadraticCurveTo(cx + 0.22 * r, cy + 0.78 * r, cx, cy + 0.76 * r); g.quadraticCurveTo(cx - 0.22 * r, cy + 0.76 * r, cx - 0.31 * r, cy + 0.54 * r); g.fill();
    g.fillStyle = C.tooth; for (const [x, w, h] of [[-0.24, 0.09, 0.1], [-0.13, 0.1, 0.12], [-0.01, 0.1, 0.12], [0.16, 0.09, 0.1]]) { g.beginPath(); g.roundRect(cx + x * r, cy + 0.53 * r, w * r, h * r, 0.02 * r); g.fill(); } // one gone
  } else {
    g.fillStyle = C.lip; g.beginPath(); g.moveTo(cx - 0.36 * r, cy + 0.6 * r); g.quadraticCurveTo(cx - 0.1 * r, cy + 0.5 * r, cx, cy + 0.56 * r); g.quadraticCurveTo(cx + 0.14 * r, cy + 0.5 * r, cx + 0.4 * r, cy + 0.5 * r); g.quadraticCurveTo(cx + 0.14 * r, cy + 0.82 * r, cx - 0.36 * r, cy + 0.6 * r); g.fill();
    g.strokeStyle = C.lipDark; g.lineWidth = 0.035 * r; g.beginPath(); g.moveTo(cx - 0.34 * r, cy + 0.61 * r); g.quadraticCurveTo(cx, cy + 0.66 * r, cx + 0.38 * r, cy + 0.52 * r); g.stroke();
  }
  // A cut on the cheek, sewn up badly
  g.strokeStyle = C.wound; g.lineWidth = 0.04 * r; g.beginPath(); g.moveTo(cx + 0.36 * r, cy + 0.16 * r); g.lineTo(cx + 0.62 * r, cy + 0.3 * r); g.stroke();
  g.strokeStyle = C.ink; g.lineWidth = 0.022 * r; for (let i = 0; i < 4; i++) { const t = 0.12 + i * 0.25, x = cx + (0.36 + 0.26 * t) * r, y = cy + (0.16 + 0.14 * t) * r; g.beginPath(); g.moveTo(x + 0.04 * r, y - 0.07 * r); g.lineTo(x - 0.04 * r, y + 0.07 * r); g.stroke(); }
  // Hair: a full wavy head of it, combed back and a lock come loose
  g.fillStyle = C.hair; g.beginPath(); g.moveTo(cx - 0.84 * r, cy - 0.12 * r);
  g.bezierCurveTo(cx - 1.08 * r, cy - 0.9 * r, cx - 0.6 * r, cy - 1.42 * r, cx + 0.05 * r, cy - 1.36 * r); g.bezierCurveTo(cx + 0.7 * r, cy - 1.42 * r, cx + 1.1 * r, cy - 0.86 * r, cx + 0.84 * r, cy - 0.1 * r);
  g.quadraticCurveTo(cx + 0.82 * r, cy - 0.5 * r, cx + 0.62 * r, cy - 0.62 * r); g.quadraticCurveTo(cx + 0.44 * r, cy - 0.5 * r, cx + 0.24 * r, cy - 0.64 * r); g.quadraticCurveTo(cx + 0.02 * r, cy - 0.5 * r, cx - 0.2 * r, cy - 0.66 * r); g.quadraticCurveTo(cx - 0.36 * r, cy - 0.46 * r, cx - 0.58 * r, cy - 0.6 * r); g.quadraticCurveTo(cx - 0.8 * r, cy - 0.5 * r, cx - 0.84 * r, cy - 0.12 * r); g.fill();
  g.strokeStyle = C.hairLight; g.lineWidth = 0.035 * r; for (let i = 0; i < 6; i++) { const x = -0.62 + i * 0.25; g.beginPath(); g.moveTo(cx + x * r, cy - 0.72 * r); g.bezierCurveTo(cx + (x - 0.1) * r, cy - 0.98 * r, cx + (x + 0.16) * r, cy - 1.08 * r, cx + (x + 0.05) * r, cy - 1.28 * r); g.stroke(); }
  g.strokeStyle = C.hairDark; g.lineWidth = 0.05 * r; g.beginPath(); g.moveTo(cx - 0.3 * r, cy - 0.7 * r); g.quadraticCurveTo(cx - 0.5 * r, cy - 0.44 * r, cx - 0.36 * r, cy - 0.3 * r); g.stroke();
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
