// Host panel side of the OmeTV link: a local WebRTC connection with the page.
const gathered = pc => new Promise(resolve => {
  if (pc.iceGatheringState === 'complete') return resolve();
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') resolve(); });
  setTimeout(resolve, 3000);
});

// This link never leaves the computer: no reason to start blurry and ramp up.
async function keepSharp(sender) {
  const params = sender.getParameters(); if (!params.encodings?.length) return;
  params.encodings[0].maxBitrate = 6000000; params.degradationPreference = 'maintain-resolution';
  await sender.setParameters(params).catch(() => {});
}

export function connectOme(room, origin, notify) {
  const pc = new RTCPeerConnection(), group = room.groupStream();
  let closed = false;
  const [audio, video] = ['audio', 'video'].map(kind => pc.addTransceiver(group.getTracks().find(t => t.kind === kind), { direction: 'sendrecv' }));
  const post = data => parent.postMessage({ type: 'caca-meet:ome', data }, origin);
  const timer = setTimeout(() => notify('OmeTV ne répond pas. Recharge la page OmeTV puis recrée le salon.'), 10000);
  async function receive(event) {
    if (closed || event.source !== parent || event.origin !== origin || event.data?.type !== 'caca-meet:ome') return;
    const data = event.data.data;
    if (data?.type === 'answer') { await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp }); await keepSharp(video.sender); }
    if (data?.type === 'live') { clearTimeout(timer); notify('OmeTV relié : le groupe passe à la caméra et au micro.'); }
    if (data?.type === 'failed') { clearTimeout(timer); notify('La liaison avec OmeTV a échoué.'); }
    if (data?.type === 'camera') room.setCameraSize(data.width, data.height);
    if (data?.type === 'stranger') room.setStranger(data.video ? video.receiver.track : null, data.audio ? audio.receiver.track : null);
  }
  const listener = event => receive(event).catch(error => notify(`Liaison OmeTV : ${error.message}`));
  window.addEventListener('message', listener);
  (async () => {
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    if (!closed) post({ type: 'offer', sdp: pc.localDescription.sdp });
  })().catch(error => notify(`Liaison OmeTV : ${error.message}`));
  return {
    options(value) { if (!closed) post({ type: 'options', ...value }); },
    close() {
      if (closed) return; closed = true; clearTimeout(timer);
      window.removeEventListener('message', listener); post({ type: 'stop' }); pc.close();
    },
  };
}
