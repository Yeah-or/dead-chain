// Optional local diagnostics. No GPU queries in ?profile=frames. Count
// intervals between submitted frames, including slow ones. Keep the latency
// of Play (or Resume) to the first submission separate from frame pacing.
export function createOpeningProfile() {
  const intervals = new Float64Array(4096);
  let start, first, last, n, width, height, resized, resumed;
  return {
    reset(now, resume = false) {
      start = now;
      first = last = null;
      n = 0;
      resized = false;
      resumed = resume;
    },
    frame(now, canvas) {
      if (n === intervals.length || last - first >= 5000 || now < start) return;
      if (last === null) {
        first = now;
        width = canvas.width;
        height = canvas.height;
      } else {
        if (now <= last) return;
        intervals[n++] = now - last;
        resized ||= width !== canvas.width || height !== canvas.height;
      }
      last = now;
    },
    report() {
      if (first == null) return '';
      const size = resized ? 'size changed' : width + '×' + height;
      const latency = (resumed ? 'Resume' : 'Play') + ' → first submit ' + (first - start).toFixed(1) + ' ms · ' + size;
      if (!n) return latency;
      const sorted = intervals.slice(0, n).sort();
      const span = last - first;
      return latency + '\nFirst ' + (span / 1000).toFixed(2) + ' s · ' + (n * 1000 / span).toFixed(1) +
        ' FPS · p95 ' + sorted[Math.ceil(n * .95) - 1].toFixed(1) + ' ms · worst ' + sorted[n - 1].toFixed(1) + ' ms';
    },
  };
}
