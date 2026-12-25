import { unpackRoom, unpackMotor } from './wire';
import { Prediction } from './prediction';
import { Solo, type SoloStart } from './solo';
import { newRoom, readRoom, roomLink } from './rooms';
import * as T from 'three';
import { io } from 'socket.io-client';
import { Arena } from './arena';
import { Title } from './title';
import { Controls } from './controls';
import { Play } from './play';
import { floral } from './wardrobe';
import { ParkSound } from './sound';
import { names, palette } from './art';
import { skinTones } from './protocol';
import type { Motor, ParkEvent, State, Welcome } from './protocol';

const el = (id: string) => document.getElementById(id)!;
const panel = el('panel') as HTMLDialogElement;
const world = el('world') as HTMLCanvasElement;
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(42, 1, 0.05, 165);
scene.add(camera);
const renderer = new T.WebGLRenderer({ canvas: world, antialias: true, alpha: false });
const arena = new Arena(scene);
const title = new Title(scene, camera, arena);
const sound = new ParkSound();
const socket = io('/park', { autoConnect: false });
let solo: Solo | undefined;
let prediction: Prediction | undefined;
const controls = new Controls(send, () => {
  if (!socket.connected) return;
  solo?.flush();
  solo?.game.wave(play.id);
  socket.emit('wave');
});
const play = new Play(scene, camera, arena, controls, sound, toast);
el('hands').onclick = () => {
  if (playing && socket.connected && play.handTarget !== undefined) {
    socket.emit('hands', play.handTarget);
    el('hands').blur();
  }
};
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

let password: string | undefined;
const secret = el('secret') as HTMLInputElement;
function gate(message = '') {
  if (playing || joining) return;
  el('wrong').hidden = !message;
  el('wrong').textContent = message;
  show('gate');
  secret.focus();
}
el('destruction').onclick = () => gate();
el('unlock').onsubmit = (event) => {
  event.preventDefault();
  if (playing || joining) return;
  password = secret.value;
  secret.value = '';
  closePanel();
  joinPark();
};
const requested = readRoom(new URL(location.href));
let exact = !!requested;
let room = requested || 'public';
let color = 0,
  tone = 0,
  audio = true,
  joining = false,
  playing = false;
try {
  const saved = Number(localStorage.getItem('park.outfit'));
  if (palette[saved]) color = saved;
  const savedTone = Number(localStorage.getItem('park.tone'));
  if (skinTones[savedTone]) tone = savedTone;
  audio = localStorage.getItem('park.sound') !== 'off';
} catch {}
function save(key: string, value: string) {
  try {
    localStorage.setItem('park.' + key, value);
  } catch {}
}
let toastTimer = 0;
function toast(msg: string, ms = 1800) {
  const box = el('toast');
  clearTimeout(toastTimer);
  box.textContent = msg;
  box.hidden = !msg;
  if (msg && ms) toastTimer = window.setTimeout(() => (box.hidden = true), ms);
}
function refreshAudio() {
  const btn = el('sound');
  btn.querySelector('use')!.setAttribute('href', audio ? '#audio' : '#mute');
  btn.setAttribute('aria-label', audio ? 'Mute sound' : 'Enable sound');
}
el('sound').onclick = () => {
  audio = !audio;
  sound.enable(audio);
  save('sound', audio ? 'on' : 'off');
  refreshAudio();
  sound.play('pick');
};
refreshAudio();

function show(id: string) {
  if (!panel.open) {
    controls.reset();
    controls.active = false;
    sound.enable(audio);
  }
  sound.play('pick');
  panel.querySelectorAll('section').forEach((s) => (s.hidden = s.id !== id));
  if (id === 'pause') {
    const humans = play.state?.players.filter((p) => !p.bot).length || 1;
    const dances = play.state?.players.find((p) => p.id === play.id)?.score || 0;
    el('people').textContent =
      humans +
      ' player' +
      (humans === 1 ? '' : 's') +
      ' in the park · ' +
      dances +
      (dances === 1 ? ' dance' : ' dances') +
      ' started';
  }
  if (id === 'wardrobe') refreshColors();
  panel.classList.toggle('choosing', id === 'wardrobe' && !playing);
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function closePanel() {
  panel.close();
  controls.active = playing;
}
panel.addEventListener('click', (e) => {
  if (e.target !== panel) return;
  const rect = panel.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    closePanel();
});
panel.onclose = () => {
  controls.active = playing;
};
document.querySelectorAll<HTMLButtonElement>('.done,#close').forEach((b) => (b.onclick = closePanel));
el('help').onclick = el('rules').onclick = () => show('guide');
el('outfit').onclick = el('dress').onclick = () => show('wardrobe');
el('menu').onclick = () => show('pause');
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !panel.open && playing) {
    e.preventDefault();
    show('pause');
  }
});

function refreshColors() {
  const people = play.state?.players.filter((p) => !p.bot && p.id !== play.id) || [];
  el('swatches')
    .querySelectorAll('button')
    .forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === color));
      b.disabled = people.some((p) => p.color === i);
    });
  el('choice').textContent = names[color];
  el('tones')
    .querySelectorAll('button')
    .forEach((b, i) => b.setAttribute('aria-pressed', String(i === tone)));
}
skinTones.forEach((toneColor, i) => {
  const b = document.createElement('button');
  b.setAttribute('aria-label', 'Skin tone ' + (i + 1));
  b.style.setProperty('--col', toneColor);
  b.onclick = () => {
    sound.play('pick');
    tone = i;
    save('tone', String(tone));
    title.dress(color, tone);
    if (playing && socket.connected) {
      solo?.flush();
      solo?.game.setTone(play.id, tone);
      socket.emit('tone', tone);
    }
    refreshColors();
  };
  el('tones').appendChild(b);
});
palette.forEach((col, i) => {
  const b = document.createElement('button');
  b.classList.toggle('floral', floral(i));
  b.setAttribute('aria-label', names[i] + (floral(i) ? ' with daisies' : ' solid'));
  b.style.setProperty('--col', col);
  b.onclick = () => {
    sound.play('pick');
    color = i;
    save('outfit', String(color));
    title.dress(color, tone);
    if (playing && socket.connected) {
      solo?.flush();
      solo?.game.setColor(play.id, i);
      socket.emit('color', i);
    }
    refreshColors();
  };
  el('swatches').appendChild(b);
});
title.dress(color, tone);

const link = el('url') as HTMLInputElement;
el('invite').onclick = el('share').onclick = () => {
  if (!playing && !joining && !exact) {
    room = newRoom();
    exact = true;
    history.replaceState(null, '', roomLink(location.origin, room));
  }
  link.value = roomLink(location.origin, room).href + (password !== undefined ? '#d' : '');
  el('shareText').textContent =
    password !== undefined
      ? 'Friends need the password to join this round.'
      : 'Send this link to play in the same park. Up to eight friends can jump in together.';
  el('copy').textContent = 'Copy link';
  el('localNote').hidden = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  show('sharing');
};
link.onclick = () => link.select();
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(link.value);
    el('copy').textContent = 'Copied!';
    sound.play('star');
  } catch {
    link.focus();
    link.select();
    // HTTP previews on another device may lack the secure Clipboard API.
    const copied = document.execCommand?.('copy');
    el('copy').textContent = copied ? 'Copied!' : 'Select & copy';
  }
};
function resize() {
  const pixels = innerWidth * innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3100000 / pixels)));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  if (playing) play.resize();
  else title.resize();
}
function send(refresh = true) {
  if (!socket.connected || !playing || !play.id) return;
  if (solo) solo.input(play.read());
  else {
    const input = play.read(refresh);
    socket.emit('input', prediction ? prediction.input(input) : input);
  }
}
function leave() {
  password = undefined;
  if (location.hash === '#d') history.replaceState(null, '', location.pathname + location.search);
  if (panel.open) closePanel();
  joining = playing = false;
  controls.active = false;
  controls.reset();
  prediction = undefined;
  solo = undefined;
  socket.disconnect();
  play.clear();
  title.show(true);
  resize();
  sound.setPlaying(false);
  toast('');
  el('lobby').hidden = el('help').hidden = false;
  el('menu').hidden = true;
  (el('play') as HTMLButtonElement).disabled = false;
  (el('invite') as HTMLButtonElement).disabled = false;
}
el('leave').onclick = leave;
el('play').onclick = () => joinPark();
function joinPark() {
  if (playing || joining) return;
  sound.enable(audio);
  sound.play('pick');
  joining = true;
  (el('play') as HTMLButtonElement).disabled = true;
  (el('invite') as HTMLButtonElement).disabled = true;
  toast('Joining the park…', 0);
  socket.connect();
}
socket.on('connect', () =>
  socket.emit('join', {
    room,
    color,
    tone,
    exact: exact || playing,
    password,
    solo: true,
    predict: true,
    compact: true,
  })
);
socket.on('locked', (limited: boolean) => {
  leave();
  gate(limited ? 'Too many tries. Wait 30 seconds.' : 'That password didn’t match. Try again.');
});
el('again').onclick = () => {
  if (!socket.connected) return;
  solo?.flush();
  solo?.game.replay();
  socket.emit('replay');
};
if (location.hash === '#d') gate();
socket.on('welcome', ({ id, room: actual, yaw }: Welcome) => {
  joining = false;
  playing = true;
  room = actual;
  controls.active = !panel.open;
  el('lobby').hidden = el('help').hidden = true;
  el('menu').hidden = false;
  title.show(false);
  play.begin(id, yaw);
  toast('');
  sound.setPlaying(true);
  sound.play('join');
});
function snapshot(state: State, motor?: Motor) {
  if (!playing) return;
  const wardrobeOpen = panel.open && !el('wardrobe').hidden;
  const previous = wardrobeOpen ? play.state?.players.map((p) => p.color).join(',') : '';
  if (motor) {
    prediction ??= new Prediction(play.id, (e) => play.event(e));
    prediction.reconcile(state, motor);
  } else prediction = undefined;
  play.snapshot(state);
  if (wardrobeOpen && previous !== state.players.map((p) => p.color).join(',')) refreshColors();
  const mine = state.players.find((p) => p.id === play.id);
  if (mine && mine.color !== color) {
    color = mine.color;
    title.dress(color, tone);
    if (panel.open) refreshColors();
  }
}
socket.on('state', snapshot);
socket.on('frame', (room, motor) => snapshot(unpackRoom(room), unpackMotor(motor)));
socket.on('soloStart', (start: SoloStart) => {
  if (!playing) return;
  solo = new Solo(
    start,
    play.id,
    (e) => play.event(e),
    (batch) => socket.emit('soloBatch', batch)
  );
  snapshot(solo.game.state);
  solo.input(play.read());
});
socket.on('shared', (state: State, motor?: Motor) => {
  prediction = undefined;
  solo = undefined;
  snapshot(state, motor);
  send();
});
socket.on('event', (e: ParkEvent) => {
  if (!playing) return;
  if (prediction) prediction.event(e);
  else play.event(e);
});
socket.on('full', () => {
  leave();
  room = 'public';
  exact = false;
  history.replaceState(null, '', '/park/');
  toast('This park is full. Press Play for another!', 4200);
});
socket.on('connect_error', () => {
  if (joining) {
    leave();
    toast('Couldn’t connect. Try Play again.', 3600);
  }
});
socket.on('disconnect', () => {
  prediction = undefined;
  solo = undefined;
  if (playing) {
    controls.reset();
    toast('Reconnecting…', 0);
  }
});
window.addEventListener('pagehide', leave);

resize();
window.addEventListener('resize', resize);
let last = performance.now(),
  lastInput = 0;
let slowFrames = 0;
function adjustResolution(ms: number) {
  if (document.hidden || ms > 120) return;
  slowFrames = ms > 26 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
  if (slowFrames >= 45) {
    const scale = renderer.getPixelRatio();
    if (scale > 0.92) renderer.setPixelRatio(Math.max(0.9, scale * 0.8));
    slowFrames = 0;
  }
}
const sampleControls = () => play.read(false);
function frame(ms: number) {
  const t = ms * 0.001,
    dt = Math.max(0, Math.min(0.06, (ms - last) * 0.001));
  adjustResolution(ms - last);
  last = ms;
  if (playing) {
    if (solo) {
      if (solo.advance(dt, sampleControls)) snapshot(solo.game.state);
    }
    prediction?.advance(dt);
    play.update(t, dt, prediction);
    if (!solo && ms - lastInput >= 31) {
      send(false);
      lastInput = ms;
    }
  }
  arena.update(
    t,
    dt,
    camera,
    !!play.state?.party || play.handTarget === '',
    play.expansionElapsed,
    play.altitude,
    play.state?.skySizes
  );
  if (!playing) title.update(reduced ? 0 : t, reduced ? 0 : dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
