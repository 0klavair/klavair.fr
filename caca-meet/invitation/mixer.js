// Each recipient hears all sources except their own microphone (mix-minus).
// Original implementation for Caca Meet; no site interception or recording.
export class AudioMixer {
  constructor(context) { this.context = context; this.sources = new Map(); this.outputs = new Map(); }
  setSource(id, track) {
    this.removeSource(id);
    if (!track || track.readyState === 'ended') return;
    const node = this.context.createMediaStreamSource(new MediaStream([track]));
    this.sources.set(id, node);
    for (const [recipient, output] of this.outputs) if (recipient !== id) node.connect(output);
  }
  removeSource(id) { const node = this.sources.get(id); if (node) node.disconnect(); this.sources.delete(id); }
  forRecipient(id) {
    if (!this.outputs.has(id)) {
      const output = this.context.createMediaStreamDestination();
      this.outputs.set(id, output);
      for (const [sourceId, node] of this.sources) if (sourceId !== id) node.connect(output);
    }
    return this.outputs.get(id).stream;
  }
  removeRecipient(id) {
    const output = this.outputs.get(id); if (!output) return;
    for (const [sourceId, node] of this.sources) if (sourceId !== id) { try { node.disconnect(output); } catch {} }
    output.stream.getTracks().forEach(track => track.stop()); this.outputs.delete(id);
  }
  close() {
    for (const id of [...this.sources.keys()]) this.removeSource(id);
    for (const id of [...this.outputs.keys()]) this.removeRecipient(id);
  }
}

// Picks the number of columns that shows 4:3 cameras as large as possible.
export function gridCells(count, width, height) {
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new RangeError('1 à 12 personnes');
  let cols = 1, best = 0;
  for (let n = 1; n <= count; n++) {
    const size = Math.min(width / n / 4, height / Math.ceil(count / n) / 3);
    if (size > best * 1.001) { best = size; cols = n; }
  }
  const rows = Math.ceil(count / cols);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, count - row * cols);
    const w = width / cols, h = height / rows;
    return { x: (width - inRow * w) / 2 + i % cols * w, y: row * h, width: w, height: h };
  });
}

// Where a camera goes in its tile: fills it, but never cuts more than a quarter of the
// picture, and cuts around face height rather than the middle.
export function frameVideo(vw, vh, x, y, w, h, whole = false) {
  const contain = Math.min(w / vw, h / vh);
  const ratio = whole ? contain : Math.min(Math.max(w / vw, h / vh), contain * 4 / 3);
  const dw = vw * ratio, dh = vh * ratio;
  const dy = dh > h ? y - Math.min(dh - h, Math.max(0, dh * .4 - h / 2)) : y + (h - dh) / 2;
  return { x: x + (w - dw) / 2, y: dy, width: dw, height: dh };
}

// A timer that keeps its pace when the tab is in the background (page timers slow down).
function every(ms, run) {
  let stop;
  const fallback = () => { const timer = setInterval(run, ms); stop = () => clearInterval(timer); };
  try {
    const worker = new Worker(new URL('./clock.js', import.meta.url));
    worker.onmessage = run; worker.onerror = () => { worker.terminate(); fallback(); };
    stop = () => worker.terminate(); worker.postMessage(ms);
  } catch { fallback(); }
  return () => stop();
}

const COLORS = ['#d5e789', '#f4cc76', '#b6d9ce', '#d2c8e9'];

export class VideoComposer {
  constructor(canvas, selfId, { mirrorSelf = true } = {}) {
    this.canvas = canvas; this.selfId = selfId; this.mirrorSelf = mirrorSelf; this.members = []; this.videos = new Map();
    canvas.width = 960; canvas.height = 540;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.draw(); this.stream = canvas.captureStream(30);
    this.setRate(15);
  }
  setRate(fps) { this.stopClock?.(); this.stopClock = every(1000 / fps, () => this.draw()); }
  setStream(id, stream) {
    let video = this.videos.get(id);
    if (!video) { video = document.createElement('video'); video.muted = true; video.autoplay = true; video.playsInline = true; this.videos.set(id, video); }
    video.srcObject = stream; video.play().catch(() => {});
  }
  // Same shape as the given camera, at most 960 pixels on the long side.
  resize(width, height) {
    if (!(width > 0 && height > 0)) return;
    const scale = 960 / Math.max(width, height);
    const w = Math.round(width * scale / 2) * 2, h = Math.round(height * scale / 2) * 2;
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w; this.canvas.height = h; this.draw();
  }
  remove(id) { const video = this.videos.get(id); if (video) { video.srcObject = null; this.videos.delete(id); } }
  // Invisible people are left out; people with camera and mic both off get a small chip.
  layout() {
    const shown = this.members.filter(m => !m.invisible);
    let small = shown.filter(m => !m.video && !m.audio && !m.sharing);
    let large = shown.filter(m => !small.includes(m));
    if (!large.length) { large = shown; small = []; }
    return { large, small, unseen: this.members.length - shown.length };
  }
  label(member) { return `${member.audio ? '' : '⊘ '}${member.name}${member.id === this.selfId ? ' · hôte' : ''}`; }
  draw() {
    const { ctx: g, canvas: c } = this;
    g.fillStyle = '#0c0e0e'; g.fillRect(0, 0, c.width, c.height);
    const { large, small, unseen } = this.layout();
    const strip = small.length ? Math.round(c.height * .12) : 0;
    const cells = large.length ? gridCells(large.length, c.width, c.height - strip) : [];
    large.forEach((member, index) => {
      const { x, y, width: w, height: h } = cells[index], video = this.videos.get(member.id);
      g.save(); g.beginPath(); g.rect(x + 3, y + 3, w - 6, h - 6); g.clip();
      g.fillStyle = '#202624'; g.fillRect(x, y, w, h);
      if (member.video && video?.readyState >= 2 && video.videoWidth) {
        const box = frameVideo(video.videoWidth, video.videoHeight, x, y, w, h, member.sharing);
        const mirrored = !member.sharing && ((member.id === this.selfId && this.mirrorSelf) !== !!member.mirror);
        g.save();
        if (mirrored) { g.translate(2 * x + w, 0); g.scale(-1, 1); }
        g.drawImage(video, box.x, box.y, box.width, box.height);
        g.restore();
      } else {
        g.fillStyle = COLORS[index % 4];
        g.beginPath(); g.arc(x + w / 2, y + h / 2 - 8, Math.min(w, h) * .17, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1b231a'; g.font = `700 ${Math.round(Math.min(w, h) * .16)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(member.name.slice(0, 1).toUpperCase(), x + w / 2, y + h / 2 - 7);
      }
      g.fillStyle = '#000a'; g.fillRect(x + 8, y + h - 35, Math.min(w - 16, 230), 27);
      g.fillStyle = '#fff'; g.font = '500 16px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(this.label(member), x + 15, y + h - 21, Math.min(w - 30, 216));
      g.restore();
    });
    const chip = Math.min(200, c.width / (small.length || 1));
    small.forEach((member, index) => {
      const x = (c.width - chip * small.length) / 2 + chip * index, y = c.height - strip, r = strip * .3;
      g.fillStyle = '#202624'; g.fillRect(x + 3, y + 3, chip - 6, strip - 6);
      g.fillStyle = COLORS[index % 4]; g.beginPath(); g.arc(x + 12 + r, y + strip / 2, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = '500 14px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
      if (chip > 3 * r + 30) g.fillText(this.label(member), x + 20 + 2 * r, y + strip / 2, chip - 2 * r - 28);
    });
    // Whoever is on the other side is told that more people are listening than shown.
    if (unseen) {
      g.fillStyle = '#000b'; g.fillRect(c.width - 118, 8, 110, 26);
      g.fillStyle = '#fff'; g.font = '600 14px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`+${unseen} invisible${unseen > 1 ? 's' : ''}`, c.width - 63, 21, 102);
    }
  }
  close() { this.stopClock(); this.stream.getTracks().forEach(track => track.stop()); for (const id of [...this.videos.keys()]) this.remove(id); }
}

// Draws a whole picture inside a box without distorting it.
function fit(g, source, width, height, x, y, w, h) {
  const box = frameVideo(width, height, x, y, w, h, true);
  g.drawImage(source, box.x, box.y, box.width, box.height);
}

// What guests receive during a stranger session: the group alone, or the stranger large
// on the left and the group smaller on the right. The stranger is never sent back.
export class GuestView {
  constructor(group) {
    this.group = group; this.canvas = document.createElement('canvas'); this.canvas.width = 960; this.canvas.height = 540;
    this.ctx = this.canvas.getContext('2d', { alpha: false }); this.video = null; this.share = .25;
    this.draw(); this.stream = this.canvas.captureStream(30);
    this.setRate(15);
  }
  setRate(fps) { this.stopClock?.(); this.stopClock = every(1000 / fps, () => this.draw()); }
  // Part of the width given to the group.
  setShare(share) { this.share = Math.min(.6, Math.max(.15, Number(share) || .25)); this.draw(); }
  setStranger(track) {
    if (this.video) { this.video.srcObject = null; this.video = null; }
    if (!track) return;
    this.video = document.createElement('video'); this.video.muted = true; this.video.playsInline = true;
    this.video.srcObject = new MediaStream([track]); this.video.play().catch(() => {});
  }
  draw() {
    const { ctx: g, canvas: c, video, group } = this;
    g.fillStyle = '#0c0e0e'; g.fillRect(0, 0, c.width, c.height);
    if (!video || video.readyState < 2 || !video.videoWidth) { fit(g, group, group.width, group.height, 0, 0, c.width, c.height); return; }
    const left = Math.round(c.width * (1 - this.share));
    fit(g, video, video.videoWidth, video.videoHeight, 0, 0, left, c.height);
    fit(g, group, group.width, group.height, left, 0, c.width - left, c.height);
    g.fillStyle = '#000a'; g.fillRect(10, c.height - 39, 92, 29);
    g.fillStyle = '#fff'; g.font = '500 16px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Inconnu', 20, c.height - 24);
  }
  close() { this.stopClock(); this.setStranger(null); this.stream.getTracks().forEach(track => track.stop()); }
}
