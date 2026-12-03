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

export function gridCells(count, width, height) {
  if (!Number.isInteger(count) || count < 1 || count > 12) throw new RangeError('1 à 12 personnes');
  const cols = count === 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, count - row * cols);
    const w = width / cols, h = height / rows;
    return { x: (width - inRow * w) / 2 + i % cols * w, y: row * h, width: w, height: h };
  });
}

export class VideoComposer {
  constructor(canvas, selfId, { mirrorSelf = true } = {}) {
    this.canvas = canvas; this.selfId = selfId; this.mirrorSelf = mirrorSelf; this.members = []; this.videos = new Map();
    canvas.width = 960; canvas.height = 540;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.draw(); this.stream = canvas.captureStream(15);
    this.timer = setInterval(() => this.draw(), 1000 / 15);
  }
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
  draw() {
    const { ctx: g, canvas: c } = this;
    g.fillStyle = '#0c0e0e'; g.fillRect(0, 0, c.width, c.height);
    if (!this.members.length) return;
    const cells = gridCells(this.members.length, c.width, c.height);
    this.members.forEach((member, index) => {
      const { x, y, width: w, height: h } = cells[index], video = this.videos.get(member.id);
      g.save(); g.beginPath(); g.rect(x + 4, y + 4, w - 8, h - 8); g.clip();
      g.fillStyle = '#202624'; g.fillRect(x, y, w, h);
      if (member.video && video?.readyState >= 2 && video.videoWidth) {
        const ratio = member.sharing ? Math.min(w / video.videoWidth, h / video.videoHeight) : Math.max(w / video.videoWidth, h / video.videoHeight);
        const dw = video.videoWidth * ratio, dh = video.videoHeight * ratio;
        if (this.mirrorSelf && member.id === this.selfId && !member.sharing) { g.translate(x + w, y); g.scale(-1, 1); g.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh); g.setTransform(1, 0, 0, 1, 0, 0); }
        else g.drawImage(video, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } else {
        g.fillStyle = ['#d5e789', '#f4cc76', '#b6d9ce', '#d2c8e9'][index % 4];
        g.beginPath(); g.arc(x + w / 2, y + h / 2 - 8, Math.min(w, h) * .17, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1b231a'; g.font = `700 ${Math.round(Math.min(w, h) * .16)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(member.name.slice(0, 1).toUpperCase(), x + w / 2, y + h / 2 - 7);
      }
      g.fillStyle = '#000a'; g.fillRect(x + 10, y + h - 39, Math.min(w - 20, 230), 29);
      g.fillStyle = '#fff'; g.font = '500 16px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
      const label = `${member.audio ? '' : '⊘ '}${member.name}${member.id === this.selfId ? ' · hôte' : ''}`;
      g.fillText(label, x + 17, y + h - 24, w - 38);
      g.restore();
    });
  }
  close() { clearInterval(this.timer); this.stream.getTracks().forEach(track => track.stop()); for (const id of [...this.videos.keys()]) this.remove(id); }
}

// Draws a whole picture inside a box without distorting it.
function fit(g, source, width, height, x, y, w, h) {
  const ratio = Math.min(w / width, h / height), dw = width * ratio, dh = height * ratio;
  g.drawImage(source, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

// What guests receive during an OmeTV session: the group alone, or the stranger
// on the left and the group on the right. The stranger is never sent back to OmeTV.
export class GuestView {
  constructor(group) {
    this.group = group; this.canvas = document.createElement('canvas'); this.canvas.width = 960; this.canvas.height = 540;
    this.ctx = this.canvas.getContext('2d', { alpha: false }); this.video = null;
    this.draw(); this.stream = this.canvas.captureStream(15);
    this.timer = setInterval(() => this.draw(), 1000 / 15);
  }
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
    const half = c.width / 2;
    fit(g, video, video.videoWidth, video.videoHeight, 0, 0, half, c.height);
    fit(g, group, group.width, group.height, half, 0, half, c.height);
    g.fillStyle = '#000a'; g.fillRect(10, c.height - 39, 90, 29);
    g.fillStyle = '#fff'; g.font = '500 16px system-ui'; g.textBaseline = 'middle'; g.fillText('OmeTV', 17, c.height - 24);
  }
  close() { clearInterval(this.timer); this.setStranger(null); this.stream.getTracks().forEach(track => track.stop()); }
}
