import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual sheet callbacks without requiring WebGL or system fonts.
function surface() {
  const draws = [], labels = [];
  const gradient = () => ({addColorStop: n => assert.ok(n >= 0 && n <= 1)});
  return {
    draws, labels, depth: 0,
    save() { this.depth++; }, restore() { this.depth--; },
    createLinearGradient: gradient,
    beginPath() {}, translate() {}, scale() {}, rotate() {}, fillRect() {}, arc() {}, fill() {}, stroke() {},
    measureText(t) { return {width: t.length * parseFloat(this.font.split(' ')[1]) * .66}; },
    fillText(t, x, y) { labels.push({t, x, y, width: this.measureText(t).width}); },
    drawImage(img, ...rect) { draws.push({img, rect}); },
  };
}

test('Benny uses one decoded drawing for the tower, both street formats and the roadside close-up', async t => {
  const previous = {Image: globalThis.Image, Path2D: globalThis.Path2D};
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  let decodes = 0;
  globalThis.Image = class {
    naturalWidth = 1030;
    naturalHeight = 1280;
    async decode() { decodes++; }
  };
  globalThis.Path2D = class {};
  const {paintBenny, paintCampaigns} = await import('../src/sites/marquee.js');
  const {electricBenny, paintBennyPortrait} = await import('../src/sites/benny-art.js');
  assert.match(electricBenny.src, /benny-electric\.jpg$/);

  for (const [format, w, h] of [['tower',600,780], ['street',768,448], ['q1',480,320]]) {
    if (format !== 'q1') {
      const slots = {};
      paintCampaigns({art(name, w, h, paint) { slots[name] = {w, h, paint}; }}, null, format, w, h);
      assert.deepEqual(slots[format + 'Quants'], {w, h, paint:paintBenny});
      assert.ok(slots[format + 'Pip']);
    }
    const g = surface();
    paintBenny(g, w, h);
    assert.equal(g.depth, 0);
    assert.equal(g.draws.length, 1);
    assert.equal(g.draws[0].img, electricBenny);
    const [x, y, width, height] = g.draws[0].rect;
    assert.ok(Math.abs(width / height - 1030 / 1280) < 1e-6);
    // Hair, face, lightning emblem and fingers inside the visible tile.
    for (const [u, v] of [[.71,.07], [.71,.18], [.31,.73], [.31,.81]]) {
      assert.ok(x + u * width > 0 && x + u * width < w && y + v * height < h, format);
    }
    assert.deepEqual(g.labels.map(l => l.t), ['INJECTIVE', '$QUNT', 'BENNY IS BACK']);
    assert.ok(g.labels.every(l => l.x > 0 && l.x + l.width <= w * .50 && l.y > 0 && l.y < h));
  }

  const thumb = surface();
  paintBennyPortrait(thumb, 256, 256);
  assert.equal(thumb.draws[0].img, electricBenny);
  const [left, top, width, height, ...dest] = thumb.draws[0].rect;
  assert.deepEqual(dest, [0, 0, 256, 256]);
  assert.equal(width, height);
  assert.ok(left < 600 && top < 90 && left + width >= 875 && top + height > 600);
  assert.equal(decodes, 1);

  for (const [draw, w, h] of [[paintBenny,600,780], [paintBenny,768,448],
      [paintBenny,480,320], [paintBennyPortrait,256,256]]) {
    const g = surface();
    draw(g, w, h, null);
    assert.equal(g.depth, 0);
    assert.equal(g.draws.length, 0);
    assert.ok(g.labels.some(l => l.t === 'Q'), 'The coin remains if the image is unavailable');
  }
});
