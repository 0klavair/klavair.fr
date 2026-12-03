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
  constructor(canvas, selfId) {
    this.canvas = canvas; this.selfId = selfId; this.members = []; this.videos = new Map();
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
        if (member.id === this.selfId && !member.sharing) { g.translate(x + w, y); g.scale(-1, 1); g.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh); g.setTransform(1, 0, 0, 1, 0, 0); }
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
    const { ctx: g, canvas: c, video } = this;
    if (!video || video.readyState < 2 || !video.videoWidth) { g.drawImage(this.group, 0, 0, c.width, c.height); return; }
    g.fillStyle = '#0c0e0e'; g.fillRect(0, 0, c.width, c.height);
    const half = c.width / 2, ratio = Math.min(half / video.videoWidth, c.height / video.videoHeight);
    const w = video.videoWidth * ratio, h = video.videoHeight * ratio;
    g.drawImage(video, (half - w) / 2, (c.height - h) / 2, w, h);
    g.drawImage(this.group, half, c.height / 4, half, c.height / 2);
    g.fillStyle = '#000a'; g.fillRect(10, c.height - 39, 90, 29);
    g.fillStyle = '#fff'; g.font = '500 16px system-ui'; g.textBaseline = 'middle'; g.fillText('OmeTV', 17, c.height - 24);
  }
  close() { clearInterval(this.timer); this.setStranger(null); this.stream.getTracks().forEach(track => track.stop()); }
}
