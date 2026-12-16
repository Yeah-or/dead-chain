// Real pictures from the collections that hang on the planet: Cult of Anons
// (0 to 3), Premier Ninjas (4 to 7, where 7 is the portrait in the shrine),
// Injective Quants (8 to 13), and Pip (14). Sixteen squares on one sheet.
import url from './nft.webp';

const sheet = new Image(); sheet.src = url;
const ready = await sheet.decode().then(() => true, () => false);
export const PORTRAIT = 7, PIP = 14;
export const nameOf = (i) => (i < 4 ? 'CULT OF ANONS' : i < 8 ? 'PREMIER NINJAS' : i < 14 ? 'INJECTIVE QUANTS' : 'PIP');
export function nft(x, i, X, Y, size) {
  const n = sheet.naturalWidth / 4;
  if (!ready) { x.fillStyle = '#4d3dff'; x.fillRect(X, Y, size, size); return; }
  x.imageSmoothingQuality = 'high';
  x.drawImage(sheet, (i % 4) * n + 1, Math.floor(i / 4) * n + 1, n - 2, n - 2, X, Y, size, size);
}
