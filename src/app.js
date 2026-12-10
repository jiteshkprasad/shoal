import { makeSchool, SPECIES } from './forms.js';
import { makeOcean, buildCamera, positionCamera, frameFormation, pickSchool, Vector3 } from './ocean.js';
import { drawMark, drawThumbnails, makeCanvasOcean } from './canvas.js';
import { Hydrophone } from './sound.js';

const $ = (s) => document.querySelector(s);
const piece = $('#piece'),
  water = $('#water'),
  mast = $('.mast'),
  caption = $('.caption-row'),
  motion = $('#motion'),
  soundButton = $('#sound');
const buttons = [...document.querySelectorAll('[data-form]')];
const inline = document.documentElement.hasAttribute('data-inline') || window.self !== window.top;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const sound = new Hydrophone();
const school = makeSchool();
drawMark($('#mark'));
drawThumbnails(school.forms);
let canvas = $('#ocean'),
  engine;
function canvasEngine() {
  const next = canvas.cloneNode(false);
  canvas.replaceWith(next);
  canvas = next;
  piece.dataset.renderer = 'canvas';
  return makeCanvasOcean(canvas, school);
}
try {
  engine = makeOcean(canvas, school);
  piece.dataset.renderer = 'webgl';
} catch {
  engine = canvasEngine();
}

const view = {
  camera: buildCamera(),
  weights: [1, 0, 0],
  time: 1.8,
  swim: 0,
  yaw: SPECIES[0].yaw,
  pitch: SPECIES[0].pitch,
  width: 1,
  height: 1,
  aimY: 0.4,
  distance: 18,
  roll: 0,
  shiftX: 0,
  shiftUp: 0,
  focus: new Vector3(),
  immersion: 0,
  pulses: Array.from({ length: 3 }, () => ({ point: new Vector3(), birth: -100 })),
};
let active = 0,
  paused = reduced.matches,
  from = [1, 0, 0],
  start = -100,
  nextPulse = 0;
let offsetYaw = 0,
  offsetPitch = 0,
  zoom = 1,
  targetDistance = 18,
  spin = 0,
  drift = 0;
let dirty = true,
  last = performance.now(),
  frame = 0,
  visible = true,
  firstFrame = true;
let homes = [],
  portrait = 0,
  displayRatio = 1,
  lastSize = '';
let pendingAudio = false,
  diving = false,
  diveAmount = 0;
const diveViews = [
  { focus: [1.18, 1.49, 0.6], yaw: 0.66, pitch: 0.16 },
  { focus: [-2.05, 0.24, 0.28], yaw: 0.91, pitch: 0.28 },
  { focus: [-0.86, 2.32, 2.09], yaw: -0.24, pitch: 0.12 },
];
function report(message) {
  $('#status').textContent = message;
}
function drawMotionControl() {
  motion.setAttribute('aria-label', paused ? 'Resume motion' : 'Pause motion');
  motion.title = paused ? 'Resume motion' : 'Pause motion';
  motion.firstElementChild.classList.toggle('play', paused);
}
drawMotionControl();
function refreshCamera(dt, force = false) {
  let homeYaw = 0,
    homePitch = 0,
    distance = 0,
    roll = 0,
    shiftX = 0,
    shiftUp = 0;
  for (let i = 0; i < 3; i++) {
    const w = view.weights[i],
      s = SPECIES[i],
      home = homes[i];
    homeYaw += w * s.yaw;
    homePitch += w * s.pitch;
    distance += w * home.distance;
    roll += w * home.roll;
    shiftX += w * home.shiftX;
    shiftUp += w * home.shiftUp;
  }
  const amber = view.weights[0],
    centreWeight = 1 / (1 + Math.abs(offsetPitch) + 0.6 * Math.abs(offsetYaw));
  const diveFollow = paused ? 1 : 1 - Math.exp(-dt * 2.15);
  diveAmount = mix(diveAmount, Number(diving), diveFollow);
  const flight = ease(diveAmount);
  let nearYaw = 0,
    nearPitch = 0;
  view.focus.set(0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const w = view.weights[i],
      dest = diveViews[i];
    view.focus.x += dest.focus[0] * w;
    view.focus.y += dest.focus[1] * w;
    view.focus.z += dest.focus[2] * w;
    nearYaw += dest.yaw * w;
    nearPitch += dest.pitch * w;
  }
  view.focus.multiplyScalar(flight);
  view.immersion = Math.max(flight, clamp((0.66 - zoom) / 0.44, 0, 1));
  homeYaw = mix(homeYaw, nearYaw, flight);
  homePitch = mix(homePitch, nearPitch, flight);
  roll *= 1 - flight;
  view.shiftX = shiftX * centreWeight * (1 - flight);
  view.shiftUp = shiftUp * centreWeight * (1 - flight);
  const nearDistance = Math.max(2.45, (2.15 * view.height) / view.width);
  targetDistance = zoom * mix(distance, nearDistance, flight);
  const follow = force || paused ? 1 : 1 - Math.exp(-dt * 10);
  const homeDrift = 0.045 * Math.sin((view.time - 1.8) * 0.12);
  view.yaw = mix(view.yaw, homeYaw + offsetYaw + homeDrift, follow);
  view.pitch = mix(
    view.pitch,
    clamp(homePitch + offsetPitch + portrait * amber * 0.065, -1.29, 1.34),
    follow,
  );
  view.distance = mix(view.distance, targetDistance, follow);
  view.roll = mix(view.roll, roll, follow);
  positionCamera(view);
  view.camera.rotateZ(view.roll);
  view.camera.updateMatrixWorld();
}
function resize() {
  if (!inline && !document.fullscreenElement)
    piece.style.setProperty('--stage-height', Math.max(250, window.innerHeight) + 'px');
  if (document.fullscreenElement === piece)
    piece.style.setProperty('--stage-height', window.innerHeight + 'px');
  const rect = piece.getBoundingClientRect(),
    w = Math.round(rect.width),
    h = Math.round(rect.height);
  if (w < 1 || h < 1) return;
  piece.classList.toggle('short', h < 460 && w > 580);
  const top = mast.getBoundingClientRect().bottom - rect.top;
  const bottom = caption.getBoundingClientRect().top - rect.top;
  const gap = Math.max(80, bottom - top);
  portrait = clamp((0.97 - w / h) / 0.56, 0, 1);
  view.aimY = clamp((top + gap * 0.52) / h, 0.29, 0.49);
  view.width = w;
  view.height = h;
  view.camera.aspect = w / h;
  homes = school.forms.map((form, i) =>
    frameFormation(form, SPECIES[i], i, view, w * (w < 601 ? 0.91 : 0.88), gap * 0.88, portrait),
  );
  displayRatio = Math.min(
    window.devicePixelRatio || 1,
    w < 620 ? 1.8 : 1.65,
    Math.sqrt(2600000 / (w * h)),
  );
  const sizeKey = w + '/' + h + '/' + displayRatio;
  if (lastSize !== sizeKey) {
    engine.resize(w, h, displayRatio);
    lastSize = sizeKey;
  }
  refreshCamera(0, true);
  dirty = true;
  wake();
}
function diveTo(on) {
  diving = on;
  piece.classList.toggle('diving', on);
  $('#dive').setAttribute('aria-pressed', String(on));
  $('#dive-label').textContent = on ? 'Pull back' : 'Dive in';
  $('#dive').title = on ? 'See the whole school (D)' : 'Dive into the school (D)';
  zoom = 1;
  offsetYaw = 0;
  offsetPitch = 0;
  spin = 0;
  drift = 0;
  dirty = true;
  wake();
}
$('#dive').addEventListener('click', () => diveTo(!diving));
function choose(index) {
  if (index === active) return;
  if (diving) diveTo(false);
  from = [...view.weights];
  start = view.time;
  active = index;
  if (paused) {
    view.weights = buttons.map((_, i) => Number(i === index));
    start = -100;
    view.swim = 0;
    view.pulses.forEach((p) => (p.birth = -100));
  }
  offsetYaw = 0;
  offsetPitch = 0;
  zoom = 1;
  spin = 0;
  drift = 0;
  buttons.forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)));
  $('#species-name').textContent = SPECIES[index].name;
  $('#latin').textContent = SPECIES[index].latin;
  sound.setForm(index);
  resize();
  dirty = true;
  wake();
}
buttons.forEach((b, i) => b.addEventListener('click', () => choose(i)));
function toggleMotion() {
  paused = !paused;
  spin = 0;
  drift = 0;
  drawMotionControl();
  dirty = true;
  wake();
}
motion.addEventListener('click', toggleMotion);
reduced.addEventListener?.('change', (e) => {
  paused = e.matches;
  drawMotionControl();
  dirty = true;
  wake();
});
async function toggleSound() {
  if (pendingAudio) return;
  pendingAudio = true;
  try {
    const enabled = await sound.toggle();
    soundButton.setAttribute('aria-pressed', String(enabled));
    $('#sound-label').textContent = enabled ? 'Sound on' : 'Sound off';
  } catch {
    sound.enabled = false;
    soundButton.setAttribute('aria-pressed', 'false');
    $('#sound-label').textContent = 'Sound unavailable';
    soundButton.disabled = true;
  } finally {
    pendingAudio = false;
  }
}
soundButton.addEventListener('click', toggleSound);
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await piece.requestFullscreen();
  } catch {
    report('Fullscreen is unavailable in this view.');
  }
}
if (document.fullscreenEnabled && piece.requestFullscreen)
  $('#full').addEventListener('click', fullscreen);
else $('#full').hidden = true;
document.addEventListener('fullscreenchange', () => {
  const isFull = document.fullscreenElement === piece;
  const label = isFull ? 'Exit fullscreen' : 'Enter fullscreen';
  $('#full').setAttribute('aria-label', label);
  $('#full').title = label + ' (F)';
  if (inline && !isFull) piece.style.removeProperty('--stage-height');
  resize();
});
function pulseAt(uv) {
  const target = pickSchool(uv, view, school),
    pulse = view.pulses[nextPulse];
  pulse.point.copy(target);
  pulse.birth = view.time - (paused ? 0.84 : 0);
  nextPulse = (nextPulse + 1) % view.pulses.length;
  sound.pulse(uv.x * 2 - 1);
  report('A pulse passes through the school.');
  dirty = true;
  wake();
}
$('#pulse').addEventListener('click', () => pulseAt({ x: 0.51, y: view.aimY }));
const pointers = new Map();
let gesture = null;
function resetGesture() {
  const points = [...pointers.values()];
  if (!points.length) {
    gesture = null;
    return;
  }
  const a = points[0],
    b = points[1];
  gesture = {
    x: b ? (a.x + b.x) / 2 : a.x,
    y: b ? (a.y + b.y) / 2 : a.y,
    gap: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
    moved: points.some((p) => p.moved) || !!b,
  };
}
water.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  water.focus({ preventScroll: true });
  water.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
  });
  if (pointers.size > 1) for (const p of pointers.values()) p.moved = true;
  spin = 0;
  drift = 0;
  resetGesture();
});
water.addEventListener('pointermove', (event) => {
  const p = pointers.get(event.pointerId);
  if (!p || !gesture) return;
  p.x = event.clientX;
  p.y = event.clientY;
  if (Math.hypot(p.x - p.startX, p.y - p.startY) > 4) p.moved = true;
  const points = [...pointers.values()],
    a = points[0],
    b = points[1];
  const x = b ? (a.x + b.x) / 2 : a.x,
    y = b ? (a.y + b.y) / 2 : a.y;
  if (p.moved || gesture.moved) {
    const dx = x - gesture.x,
      dy = y - gesture.y,
      gain = 3.15 / Math.max(300, Math.min(view.width, view.height));
    offsetYaw -= dx * gain;
    offsetPitch = clamp(offsetPitch + dy * gain, -1.65, 1.5);
    spin = clamp(-dx * gain * 24, -1.45, 1.45);
    drift = clamp(dy * gain * 17, -0.9, 0.9);
    if (b) {
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap > 2 && gesture.gap > 2) zoom = clamp((zoom * gesture.gap) / gap, 0.2, 1.82);
      gesture.gap = gap;
    }
    gesture.moved = true;
    dirty = true;
    wake();
  }
  gesture.x = x;
  gesture.y = y;
});
function endPointer(e, cancelled) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const tap = !cancelled && !p.moved && !gesture?.moved && pointers.size === 1;
  pointers.delete(e.pointerId);
  resetGesture();
  if (tap) {
    const r = water.getBoundingClientRect();
    pulseAt({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  }
}
water.addEventListener('pointerup', (e) => endPointer(e, false));
water.addEventListener('pointercancel', (e) => endPointer(e, true));
water.addEventListener('lostpointercapture', (e) => endPointer(e, true));
water.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.height : 1;
    zoom = clamp(zoom * Math.exp(clamp(e.deltaY * unit, -240, 240) * 0.00165), 0.2, 1.82);
    dirty = true;
    wake();
  },
  { passive: false },
);
water.addEventListener('dblclick', () => {
  zoom = 1;
  offsetYaw = 0;
  offsetPitch = 0;
  spin = 0;
  drift = 0;
  dirty = true;
  wake();
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
  const key = e.key.toLowerCase(),
    onButton = e.target.closest?.('button');
  if (onButton && (key === ' ' || key === 'enter')) return;
  if (key >= '1' && key <= '3' && key.length === 1) choose(Number(key) - 1);
  else if (key === ' ') {
    if (!e.repeat) pulseAt({ x: 0.51, y: view.aimY });
  } else if (key === 'd') {
    if (!e.repeat) diveTo(!diving);
  } else if (key === 'escape' && diving) {
    diveTo(false);
  } else if (key === 'm') {
    if (!e.repeat) toggleSound();
  } else if (key === 'p') {
    if (!e.repeat) toggleMotion();
  } else if (key === 'f' && !$('#full').hidden) {
    if (!e.repeat) fullscreen();
  } else if (key === 'arrowleft') offsetYaw -= 0.15;
  else if (key === 'arrowright') offsetYaw += 0.15;
  else if (key === 'arrowup') offsetPitch = clamp(offsetPitch + 0.12, -1.65, 1.5);
  else if (key === 'arrowdown') offsetPitch = clamp(offsetPitch - 0.12, -1.65, 1.5);
  else if (key === '+' || key === '=') zoom = clamp(zoom * 0.83, 0.2, 1.82);
  else if (key === '-') zoom = clamp(zoom * 1.2, 0.2, 1.82);
  else if (key === '0') {
    diveTo(false);
  } else return;
  e.preventDefault();
  dirty = true;
  wake();
});
function tick(now) {
  frame = 0;
  if (document.hidden || !visible) return;
  const dt = Math.min(0.09, Math.max(0, (now - last) / 1000));
  last = now;
  if (!paused) {
    view.time += dt;
    const progress = clamp((view.time - start) / 2.85, 0, 1),
      alpha = ease(progress);
    for (let i = 0; i < 3; i++) view.weights[i] = mix(from[i], Number(active === i), alpha);
    const target = Math.sin(Math.PI * progress);
    view.swim = mix(view.swim, target, 1 - Math.exp(-dt * 8));
    if (!pointers.size) {
      offsetYaw += spin * dt;
      offsetPitch = clamp(offsetPitch + drift * dt, -1.65, 1.5);
      spin *= Math.exp(-dt * 4.8);
      drift *= Math.exp(-dt * 5.2);
    }
  }
  if (!paused || dirty || firstFrame) {
    refreshCamera(dt, firstFrame);
    engine.render(view);
    dirty = false;
  }
  if (firstFrame) {
    piece.dataset.ready = 'true';
    firstFrame = false;
  }
  if (!paused) frame = requestAnimationFrame(tick);
}
function wake() {
  if (!frame && visible && !document.hidden) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
canvas.addEventListener(
  'webglcontextlost',
  (event) => {
    event.preventDefault();
    engine.dispose();
    engine = canvasEngine();
    lastSize = '';
    resize();
    report('The school is continuing in the canvas renderer.');
  },
  { once: true },
);
document.addEventListener('visibilitychange', () => {
  sound.visibility(document.hidden);
  if (document.hidden) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else {
    dirty = true;
    wake();
  }
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      dirty = true;
      wake();
    }
  }).observe(piece);
}
new ResizeObserver(resize).observe(piece);
window.addEventListener('resize', resize);
document.fonts?.ready.then(resize);
resize();
