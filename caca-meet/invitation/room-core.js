import { AudioMixer, VideoComposer, GuestView } from './mixer.js';

// Upload ceilings in bits per second (host to each friend, friend to host) and frames per second.
const QUALITY = { eco: { host: 600000, guest: 250000, fps: 10 }, normal: { host: 1100000, guest: 500000, fps: 15 }, high: { host: 2500000, guest: 1200000, fps: 24 } };

export class RoomClient extends EventTarget {
  constructor({ signalUrl, stream, name, canvas, audioContext, password = '', ome = false }) {
    super(); Object.assign(this, { signalUrl, stream, name, canvas, audioContext, password, ome });
    this.links = new Map(); this.members = []; this.closed = false; this.isHost = false; this.quality = QUALITY.normal; this.deafened = false;
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  send(value) { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(value)); }
  async connect(mode, invitation) {
    const url = new URL(this.signalUrl);
    if (!['ws:', 'wss:'].includes(url.protocol)) throw new Error('Adresse du serveur invalide.');
    if (url.protocol === 'ws:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw new Error('Le serveur doit utiliser WSS (HTTPS) en dehors de localhost.');
    this.socket = new WebSocket(url);
    this.isHost = mode === 'create';
    return new Promise((resolve, reject) => {
      let settled = false;
      const timeout = setTimeout(() => { if (!settled) { settled = true; reject(new Error('Le serveur ne répond pas. Vérifie son adresse et son démarrage.')); this.socket.close(); } }, 12000);
      this.socket.addEventListener('open', () => this.send(mode === 'create' ? { type: 'create', name: this.name, password: this.password } : { type: 'join', name: this.name, room: invitation.room, key: invitation.key }));
      this.socket.addEventListener('error', () => { if (!settled) { settled = true; clearTimeout(timeout); reject(new Error('Connexion au serveur impossible.')); } });
      this.socket.addEventListener('close', () => {
        clearTimeout(timeout);
        if (!settled) { settled = true; reject(new Error('Connexion interrompue.')); }
        if (!this.closed) { this.close(); this.emit('ended', 'La connexion au serveur a été interrompue. Rouvre ton invitation.'); }
      });
      this.socket.addEventListener('message', async event => {
        let m; try { m = JSON.parse(event.data); } catch { return; }
        try {
          if (m.type === 'hello') this.id = m.id;
          if (m.type === 'created') {
            this.id = m.id; this.room = m.room; this.key = m.key; this.rtcConfig = m.rtcConfig;
            this.mixer = new AudioMixer(this.audioContext); this.mixer.setSource(this.id, this.stream.getAudioTracks()[0]);
            // On OmeTV the stranger must see the host the right way round, like a normal camera.
            this.composer = new VideoComposer(this.canvas, this.id, { mirrorSelf: !this.ome }); this.composer.setStream(this.id, this.stream);
            if (this.ome) this.guestView = new GuestView(this.canvas);
            this.emit('joined', { host: true });
          }
          if (m.type === 'waiting') this.emit('waiting');
          if (m.type === 'created' || m.type === 'waiting' || m.type === 'admitted') {
            if (!settled) { settled = true; clearTimeout(timeout); resolve(m); }
          }
          if (m.type === 'admitted') {
            this.id = m.id; this.hostId = m.hostId; this.rtcConfig = m.rtcConfig;
            this.emit('joined', { host: false });
            const link = this.makeLink(this.hostId); await link.ready;
            await link.pc.setLocalDescription(await link.pc.createOffer());
            this.send({ type: 'signal', to: link.id, payload: { description: link.pc.localDescription } });
          }
          if (m.type === 'roster') {
            const present = new Set(m.members.map(member => member.id));
            for (const id of this.links.keys()) if (!present.has(id)) this.dropLink(id);
            this.members = m.members; this.locked = m.locked;
            if (this.composer) this.composer.members = this.members;
            this.emit('roster', m);
          }
          if (m.type === 'pending') this.emit('pending', m.requests);
          if (m.type === 'signal') this.receiveSignal(m.from, m.payload);
          if (m.type === 'left') this.dropLink(m.id);
          if (m.type === 'chat') this.emit('chat', m);
          if (m.type === 'ended') { this.close(); this.emit('ended', m.reason); }
          if (m.type === 'error') {
            if (!settled) { settled = true; clearTimeout(timeout); reject(new Error(m.reason)); this.close(); }
            else this.emit('error', m.reason);
          }
        } catch (error) { this.emit('error', error.message || 'Erreur de connexion vidéo.'); }
      });
    });
  }
  // 'ometv' is both a mix source and a recipient, so the stranger never hears themself.
  groupStream() { return new MediaStream([...this.composer.stream.getVideoTracks(), ...this.mixer.forRecipient('ometv').getAudioTracks()]); }
  setCameraSize(width, height) { if (!this.closed) this.composer?.resize(width, height); }
  setStranger(video, audio) {
    if (this.closed) return;
    this.guestView?.setStranger(video); this.mixer?.setSource('ometv', audio);
  }
  setQuality(name) {
    this.quality = QUALITY[name] || QUALITY.normal;
    this.composer?.setRate(this.quality.fps); this.guestView?.setRate(this.quality.fps);
    for (const link of this.links.values()) this.limitVideo(link);
  }
  setGroupShare(share) { this.guestView?.setShare(share); }
  // Host side: silence the speakers. The microphones keep reaching the mix.
  setDeafened(on) { this.deafened = on; for (const link of this.links.values()) if (link.audio) link.audio.muted = on; }
  makeLink(id) {
    if (this.links.has(id)) return this.links.get(id);
    const pc = new RTCPeerConnection(this.rtcConfig);
    const link = { id, pc, candidates: [], chain: Promise.resolve(), remote: new MediaStream(), audio: null };
    this.links.set(id, link);
    const outgoing = this.isHost ? new MediaStream([...(this.guestView || this.composer).stream.getVideoTracks(), ...this.mixer.forRecipient(id).getAudioTracks()]) : this.stream;
    link.outgoing = outgoing;
    // The answering host must use the transceivers created by the remote offer.
    // Pre-creating its own transceivers would leave those senders unnegotiated.
    link.ready = this.isHost ? Promise.resolve() : Promise.all(['audio', 'video'].map(async kind => {
      const transceiver = pc.addTransceiver(kind, { direction: 'sendrecv', streams: [outgoing] });
      const track = outgoing.getTracks().find(track => track.kind === kind);
      if (track) await transceiver.sender.replaceTrack(track);
    }));
    pc.onicecandidate = event => { if (event.candidate) this.send({ type: 'signal', to: id, payload: { candidate: event.candidate.toJSON() } }); };
    pc.ontrack = event => {
      if (!link.remote.getTracks().includes(event.track)) link.remote.addTrack(event.track);
      if (this.isHost) {
        this.composer.setStream(id, link.remote);
        if (event.track.kind === 'audio') {
          this.mixer.setSource(id, event.track);
          link.audio = document.createElement('audio'); link.audio.autoplay = true; link.audio.muted = this.deafened; link.audio.srcObject = new MediaStream([event.track]);
          link.audio.play().catch(() => this.emit('autoplay'));
        }
      } else this.emit('stream', link.remote);
    };
    pc.onconnectionstatechange = () => {
      this.emit('connection', { id, state: pc.connectionState });
      if (pc.connectionState === 'connected') { clearTimeout(link.failureTimer); this.limitVideo(link); }
      if (pc.connectionState === 'disconnected') {
        clearTimeout(link.failureTimer);
        link.failureTimer = setTimeout(() => { if (!this.closed) this.emit('error', 'Connexion instable avec un participant.'); }, 10000);
      }
      if (pc.connectionState === 'failed') this.emit('error', 'Connexion média impossible. Ce réseau peut nécessiter un relais TURN.');
    };
    return link;
  }
  receiveSignal(id, payload) {
    if (this.closed || !this.rtcConfig) return;
    const link = this.makeLink(id);
    link.chain = link.chain.then(async () => {
      await link.ready;
      if (payload.description) {
        await link.pc.setRemoteDescription(payload.description);
        for (const candidate of link.candidates.splice(0)) await link.pc.addIceCandidate(candidate);
        if (payload.description.type === 'offer') {
          for (const transceiver of link.pc.getTransceivers()) {
            const track = link.outgoing.getTracks().find(track => track.kind === transceiver.receiver.track.kind);
            transceiver.direction = 'sendrecv';
            transceiver.sender.setStreams(link.outgoing);
            await transceiver.sender.replaceTrack(track || null);
          }
          await link.pc.setLocalDescription(await link.pc.createAnswer());
          this.send({ type: 'signal', to: id, payload: { description: link.pc.localDescription } });
        }
      } else if (payload.candidate) {
        if (link.pc.remoteDescription) await link.pc.addIceCandidate(payload.candidate);
        else link.candidates.push(payload.candidate);
      }
    }).catch(error => { if (!this.closed && link.pc.signalingState !== 'closed') this.emit('error', `Connexion vidéo : ${error.message}`); });
  }
  async limitVideo(link) {
    for (const sender of link.pc.getSenders()) {
      if (sender.track?.kind !== 'video') continue;
      try {
        const params = sender.getParameters(); if (!params.encodings?.length) continue;
        params.encodings[0].maxBitrate = this.isHost ? this.quality.host : this.quality.guest;
        params.encodings[0].maxFramerate = this.quality.fps; params.degradationPreference = 'maintain-framerate';
        await sender.setParameters(params);
      } catch { /* Older browsers use their built-in rate control. */ }
    }
  }
  async replaceVideo(track) {
    const previous = this.stream.getVideoTracks()[0];
    if (previous) this.stream.removeTrack(previous);
    if (track) this.stream.addTrack(track);
    if (this.isHost) this.composer.setStream(this.id, this.stream);
    else for (const link of this.links.values()) {
      const sender = link.pc.getTransceivers().find(t => t.receiver.track.kind === 'video')?.sender;
      if (sender) await sender.replaceTrack(track || null);
    }
    return previous;
  }
  dropLink(id) {
    const link = this.links.get(id); if (!link) return;
    this.links.delete(id); clearTimeout(link.failureTimer); link.pc.onconnectionstatechange = null; link.pc.close();
    if (link.audio) { link.audio.pause(); link.audio.srcObject = null; }
    this.composer?.remove(id); this.mixer?.removeSource(id); this.mixer?.removeRecipient(id);
  }
  resumeAudio() { this.audioContext?.resume().catch(() => {}); for (const link of this.links.values()) link.audio?.play().catch(() => {}); }
  async stats() {
    const result = [];
    for (const link of this.links.values()) {
      const stats = await link.pc.getStats();
      const rows = [...stats.values()];
      result.push({ id: link.id, state: link.pc.connectionState, audioIn: rows.filter(s => s.type === 'inbound-rtp' && s.kind === 'audio').map(s => ({ packets: s.packetsReceived, energy: s.totalAudioEnergy || 0, samples: s.totalSamplesReceived || 0 })), videoIn: rows.filter(s => s.type === 'inbound-rtp' && s.kind === 'video').map(s => ({ frames: s.framesDecoded || 0, bytes: s.bytesReceived })), audioOut: rows.filter(s => s.type === 'outbound-rtp' && s.kind === 'audio').map(s => ({ packets: s.packetsSent, bytes: s.bytesSent })) });
    }
    return result;
  }
  close() {
    if (this.closed) return; this.closed = true;
    this.send({ type: 'leave' }); this.socket?.close();
    for (const id of [...this.links.keys()]) this.dropLink(id);
    this.guestView?.close(); this.composer?.close(); this.mixer?.close();
    this.stream.getTracks().forEach(track => track.stop());
    this.audioContext?.close().catch(() => {});
  }
}
