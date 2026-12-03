import { RoomClient } from './room-core.js';
import { connectOme } from './ome.js';
const $ = id => document.getElementById(id);
let room, stream, cameraTrack, screenTrack, audioContext, invitation, toastTimer;
let micOn = true, cameraOn = true, busy = false, joined = false, currentState;
let deafened = false, mirrored = false, invisible = false, flipped = false;
const settings = await fetch('./settings.json').then(r => r.json());
const fragment = new URLSearchParams(location.hash.slice(1));
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const isExtension = location.protocol === 'chrome-extension:';
if (isExtension) document.documentElement.classList.add('host-panel');
else document.documentElement.classList.add('guest-page');
const query = new URLSearchParams(location.search);
// The random video chat site the panel sits on, if any.
const omeOrigin = isExtension && /^https:\/\/([a-z0-9-]+\.)*(ome\.tv|azarlive\.com)$/.test(query.get('ome') || '') ? query.get('ome') : null;
let omeLink;
try { invitation = fragment.has('room') && fragment.has('key') ? { room: fragment.get('room'), key: fragment.get('key') } : null; } catch { invitation = null; }
const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
// Settings from the first test builds keep the name and password, but not their local test addresses.
const previous = read('caca-meet:settings') || {};
const saved = read('caca-meet:settings:v2') || { name: previous.name, hostPassword: previous.hostPassword, passwordServer: previous.signalUrl };
$('name').value = saved.name || '';
$('server-url').value = fragment.get('server') || (isExtension ? query.get('server') : '') || saved.signalUrl || (local ? `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws` : settings.signalUrl);
// The password field stays hidden until the server asks for one. A remembered password is only reused with its own server.
$('host-password').value = saved.passwordServer === $('server-url').value ? saved.hostPassword || '' : '';
$('invite-base').value = (isExtension ? query.get('invitation') : '') || saved.invitationUrl || (isExtension ? settings.invitationUrl : new URL('./', location.href).href.split('#')[0]);
if (invitation) { $('setup-title').textContent = 'Ta place t’attend.'; $('invitation-note').textContent = 'Choisis ton pseudo et demande à entrer dans le salon.'; $('join-button').textContent = 'Demander à entrer'; }
if (!isExtension && !invitation) {
  $('setup-title').textContent = 'Il te faut une invitation.';
  $('invitation-note').textContent = 'Cette page est réservée aux invités. Demande à ton ami le lien du salon. L’hôte crée le groupe depuis l’extension Caca Meet.';
  $('join-button').disabled = true; $('join-button').textContent = 'Invitation requise'; $('name').disabled = true;
}
function status(message) { $('lobby-status').textContent = message || ''; }
function toast(message) { clearTimeout(toastTimer); $('toast').textContent = message; $('toast').hidden = false; toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6500); }
function explain(error) {
  if (error.name === 'NotAllowedError') return 'Accès caméra ou micro refusé. Autorise-les dans ton navigateur, ou décoche les deux pour rejoindre sans médias.';
  if (error.name === 'NotFoundError') return 'Caméra ou micro introuvable. Décoche le périphérique absent pour continuer.';
  if (error.name === 'NotReadableError') return 'La caméra ou le micro est déjà utilisé par une autre application.';
  return error.message || 'Une erreur est survenue.';
}
async function media() {
  if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; }
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Ouvre Caca Meet en HTTPS ou sur localhost pour utiliser caméra et micro.');
  const constraints = { video: $('start-camera').checked ? { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } } : false, audio: $('start-mic').checked ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false };
  stream = constraints.video || constraints.audio ? await navigator.mediaDevices.getUserMedia(constraints) : new MediaStream();
  cameraTrack = stream.getVideoTracks()[0] || null;
  micOn = !!stream.getAudioTracks().length; cameraOn = !!cameraTrack;
  $('preview').srcObject = stream; $('preview-empty').hidden = cameraOn;
  if (cameraOn) $('preview').play().catch(() => {});
  return stream;
}
$('preview-button').addEventListener('click', async () => {
  if (busy) return; $('preview-button').disabled = true; status('');
  try { await media(); $('preview-button').textContent = 'Caméra et micro prêts'; status('Aperçu local : tu ne transmets encore rien.'); }
  catch (error) { status(explain(error)); }
  finally { $('preview-button').disabled = false; }
});
$('join-form').addEventListener('submit', async event => {
  event.preventDefault(); if (busy) return;
  if (!isExtension && !invitation) return;
  const name = $('name').value.trim(); if (!name) return;
  busy = true; joined = false; $('join-button').disabled = true; status('Préparation de ton salon…');
  const signalUrl = $('server-url').value.trim();
  try {
    const invitationUrl = new URL($('invite-base').value.trim());
    if (!['https:', 'http:'].includes(invitationUrl.protocol)) throw new Error('La page d’invitation doit être une adresse web.');
    if (invitationUrl.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(invitationUrl.hostname)) throw new Error('La page d’invitation doit utiliser HTTPS.');
    // AudioContext starts in the user gesture, before asynchronous camera permission.
    audioContext = new AudioContext(); await audioContext.resume();
    await media();
    try { localStorage.setItem('caca-meet:settings:v2', JSON.stringify({ name, signalUrl, invitationUrl: invitationUrl.href, hostPassword: isExtension ? $('host-password').value : undefined, passwordServer: signalUrl })); localStorage.removeItem('caca-meet:settings'); } catch {}
    room = new RoomClient({ name, signalUrl, stream, canvas: $('mosaic'), audioContext, password: $('host-password').value, ome: !!omeOrigin });
    room.addEventListener('waiting', () => status('Demande envoyée. L’hôte doit t’accepter : garde cette page ouverte.'));
    room.addEventListener('joined', event => {
      joined = true; busy = false; $('join-button').disabled = false;
      $('lobby').hidden = true; $('meeting').hidden = false; $('footer').hidden = true;
      $('mosaic').hidden = !event.detail.host; $('remote-video').hidden = event.detail.host; $('connecting').hidden = event.detail.host;
      $('lock-room').hidden = !event.detail.host;
      $('invisible').hidden = event.detail.host; $('flip-preview').hidden = !(event.detail.host && omeOrigin); $('group-size-field').hidden = !(event.detail.host && omeOrigin);
      room.setQuality($('quality').value); room.setGroupShare($('group-size').value);
      renderControls(); room.send({ type: 'state', audio: micOn, video: cameraOn });
      if (event.detail.host && omeOrigin) omeLink = connectOme(room, omeOrigin, toast);
      if (event.detail.host) {
        const link = new URL($('invite-base').value.trim());
        link.hash = new URLSearchParams({ room: room.room, key: room.key, server: signalUrl }).toString();
        $('invite-link').value = link.href; $('inline-invite').value = link.href; $('invite-dialog').showModal();
      }
    });
    room.addEventListener('stream', event => {
      $('remote-video').srcObject = event.detail;
      $('remote-video').play().catch(() => { $('resume-audio').hidden = false; });
    });
    room.addEventListener('connection', event => { if (!room.isHost && event.detail.state === 'connected') $('connecting').hidden = true; });
    room.addEventListener('autoplay', () => { $('resume-audio').hidden = false; });
    room.addEventListener('roster', event => renderMembers(event.detail));
    room.addEventListener('pending', event => renderRequests(event.detail));
    room.addEventListener('chat', event => addMessage(event.detail));
    room.addEventListener('error', event => { if (!joined) { leave(event.detail); } else toast(event.detail); });
    room.addEventListener('ended', event => leave(event.detail));
    await room.connect(invitation ? 'join' : 'create', invitation);
  } catch (error) { room?.close(); room = null; stream?.getTracks().forEach(track => track.stop()); audioContext?.close().catch(() => {}); busy = false; $('join-button').disabled = false; status(explain(error));
    if (isExtension && !invitation && error.message?.startsWith('Mot de passe hôte')) { $('host-password-field').hidden = false; $('host-password').focus(); }
  }
});
function renderMembers(state) {
  currentState = state; $('room-count').textContent = `${state.members.length} / 12`;
  if (isExtension && parent !== window) parent.postMessage({ type: 'caca-meet:panel-state', count: state.members.length }, '*');
  $('lock-room').textContent = state.locked ? 'Déverrouiller' : 'Verrouiller'; $('lock-room').setAttribute('aria-pressed', String(state.locked));
  $('members').replaceChildren();
  for (const member of state.members) {
    const li = document.createElement('li'); li.className = 'member';
    const avatar = document.createElement('span'); avatar.className = 'member-avatar'; avatar.textContent = member.name.slice(0, 1).toUpperCase();
    const label = document.createElement('span'); label.className = 'member-name'; label.textContent = `${member.name}${member.id === room.id ? ' (toi)' : ''}`;
    const badge = document.createElement('small'); badge.textContent = member.id === state.hostId ? 'HÔTE' : [member.invisible ? 'INVISIBLE' : '', member.audio ? '' : 'MICRO COUPÉ'].filter(Boolean).join(' · ');
    li.append(avatar, label, badge);
    if (room.isHost && member.id !== room.id) { const kick = document.createElement('button'); kick.className = 'kick'; kick.textContent = 'Retirer'; kick.setAttribute('aria-label', `Retirer ${member.name}`); kick.addEventListener('click', () => { if (confirm(`Retirer ${member.name} du salon ?`)) room.send({ type: 'kick', id: member.id }); }); li.append(kick); }
    $('members').append(li);
  }
}
function renderRequests(requests) {
  $('admission-panel').hidden = !requests.length; $('pending-count').textContent = requests.length; $('requests').replaceChildren();
  for (const request of requests) {
    const li = document.createElement('li'); li.className = 'request'; li.dataset.id = request.id;
    const label = document.createElement('span'); label.textContent = request.name;
    const actions = document.createElement('div'); actions.className = 'request-actions';
    for (const [type, text] of [['admit', 'Accepter'], ['reject', 'Refuser']]) { const button = document.createElement('button'); button.textContent = text; button.dataset.action = type; button.addEventListener('click', () => room.send({ type, id: request.id })); actions.append(button); }
    li.append(label, actions); $('requests').append(li);
  }
}
function addMessage(message) {
  const li = document.createElement('li'); li.className = 'message';
  const name = document.createElement('strong'); name.textContent = message.name;
  const text = document.createElement('p'); text.textContent = message.text;
  li.append(name, text); $('messages').append(li);
  while ($('messages').children.length > 100) $('messages').firstChild.remove();
  $('messages').scrollTop = $('messages').scrollHeight;
}
function renderControls() {
  $('toggle-mic').textContent = micOn ? 'Micro activé' : 'Micro coupé'; $('toggle-mic').setAttribute('aria-pressed', String(micOn));
  $('toggle-camera').textContent = cameraOn ? 'Caméra activée' : 'Caméra coupée'; $('toggle-camera').setAttribute('aria-pressed', String(cameraOn));
  $('share-screen').textContent = screenTrack ? 'Arrêter le partage' : 'Partager l’écran'; $('share-screen').setAttribute('aria-pressed', String(!!screenTrack));
  $('deafen').textContent = deafened ? 'Son coupé' : 'Son activé'; $('deafen').setAttribute('aria-pressed', String(deafened));
  $('invisible').textContent = invisible ? 'Redevenir visible' : 'Me rendre invisible'; $('invisible').setAttribute('aria-pressed', String(invisible));
  $('mirror').setAttribute('aria-pressed', String(mirrored)); $('flip-preview').setAttribute('aria-pressed', String(flipped));
}
function applySound() {
  $('remote-video').muted = !room.isHost && deafened; room.setDeafened(deafened);
  omeLink?.options({ deafen: deafened, flip: flipped });
}
$('deafen').addEventListener('click', () => { deafened = !deafened; applySound(); renderControls(); });
$('mirror').addEventListener('click', () => { mirrored = !mirrored; room.send({ type: 'state', mirror: mirrored }); renderControls(); });
$('flip-preview').addEventListener('click', () => { flipped = !flipped; omeLink?.options({ deafen: deafened, flip: flipped }); renderControls(); });
// Invisible: watches and listens without a tile. The mic goes off and can be switched back on.
$('invisible').addEventListener('click', () => {
  invisible = !invisible;
  if (invisible && micOn) { micOn = false; stream?.getAudioTracks().forEach(track => { track.enabled = false; }); }
  if (cameraTrack) cameraTrack.enabled = cameraOn && !invisible;
  room.send({ type: 'state', invisible, audio: micOn }); renderControls();
});
$('quality').addEventListener('change', () => room?.setQuality($('quality').value));
$('group-size').addEventListener('change', () => room?.setGroupShare($('group-size').value));
$('toggle-mic').addEventListener('click', () => { if (!stream?.getAudioTracks().length) return toast('Aucun micro actif. Rejoins à nouveau le salon avec le micro coché.'); micOn = !micOn; stream.getAudioTracks().forEach(track => { track.enabled = micOn; }); room.send({ type: 'state', audio: micOn }); renderControls(); });
$('toggle-camera').addEventListener('click', () => { if (screenTrack) return toast('Arrête le partage d’écran pour changer l’état de la caméra.'); if (!cameraTrack) return toast('Aucune caméra active. Rejoins à nouveau le salon avec la caméra cochée.'); cameraOn = !cameraOn; cameraTrack.enabled = cameraOn && !invisible; room.send({ type: 'state', video: cameraOn }); renderControls(); });
async function stopScreen() {
  if (!screenTrack) return;
  const old = screenTrack; screenTrack = null; old.onended = null; old.stop();
  await room.replaceVideo(cameraTrack); room.send({ type: 'state', sharing: false, video: cameraOn }); renderControls();
}
$('share-screen').addEventListener('click', async () => {
  try {
    if (screenTrack) return await stopScreen();
    if (!navigator.mediaDevices.getDisplayMedia) return toast('Le partage d’écran n’est pas disponible dans ce navigateur.');
    const screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 10, max: 15 } }, audio: false });
    screenTrack = screen.getVideoTracks()[0]; await room.replaceVideo(screenTrack);
    screenTrack.onended = () => stopScreen().catch(error => toast(explain(error)));
    room.send({ type: 'state', sharing: true, video: true }); renderControls();
  } catch (error) { if (error.name !== 'NotAllowedError') toast(explain(error)); }
});
$('fullscreen').addEventListener('click', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await $('stage').requestFullscreen(); } catch { toast('Le plein écran n’est pas disponible ici.'); } });
$('resume-audio').addEventListener('click', () => { room?.resumeAudio(); $('remote-video').play().catch(() => {}); $('resume-audio').hidden = true; });
$('lock-room').addEventListener('click', () => room.send({ type: 'lock', locked: !currentState.locked }));
$('chat-form').addEventListener('submit', event => { event.preventDefault(); const text = $('chat-text').value.trim(); if (text) { room.send({ type: 'chat', text }); $('chat-text').value = ''; } });
$('invite-open').addEventListener('click', () => {
  if (!room.isHost) return toast('Demande à l’hôte de partager le lien d’invitation.');
  $('invite-dialog').showModal();
});
$('invite-close').addEventListener('click', () => $('invite-dialog').close());
$('copy-invite').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('invite-link').value); $('copy-invite').textContent = 'Lien copié !'; setTimeout(() => { $('copy-invite').textContent = 'Copier le lien'; }, 1800); } catch { $('invite-link').select(); toast('Sélectionne le lien et copie-le avec Ctrl+C.'); } });
$('inline-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('inline-invite').value); toast('Lien d’invitation copié.'); } catch { $('inline-invite').select(); toast('Copie le lien sélectionné avec Ctrl+C.'); } });
if (navigator.share) { $('share-invite').hidden = false; $('share-invite').addEventListener('click', () => navigator.share({ title: 'Caca Meet — rejoins le salon', url: $('invite-link').value }).catch(() => {})); }
function leave(message = 'Tu as quitté le salon.') {
  omeLink?.close(); omeLink = null; screenTrack?.stop(); screenTrack = null; cameraTrack?.stop(); room?.close(); room = null; stream = null; audioContext = null;
  busy = false; joined = false; $('join-button').disabled = false;
  deafened = mirrored = invisible = flipped = false; $('remote-video').muted = false;
  $('invite-dialog').close(); $('meeting').hidden = true; $('lobby').hidden = false; $('footer').hidden = false;
  $('remote-video').srcObject = null; $('preview').srcObject = null; $('preview-empty').hidden = false; $('resume-audio').hidden = true;
  $('members').replaceChildren(); $('messages').replaceChildren(); $('requests').replaceChildren(); status(message);
}
$('leave').addEventListener('click', () => { if (!room.isHost || confirm('Quitter et fermer le salon pour tout le monde ?')) leave(); });
window.addEventListener('pagehide', () => { omeLink?.close(); screenTrack?.stop(); cameraTrack?.stop(); room?.close(); stream?.getTracks().forEach(track => track.stop()); });
window.addEventListener('hashchange', () => { if (!joined && !busy) location.reload(); });
window.cacaMeet = Object.freeze({ diagnostics: () => room?.stats() || Promise.resolve([]), get client() { return room; } });
