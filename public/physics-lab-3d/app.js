import { activities, chapters, getChapter, labLink } from './catalog.js';
import { clamp, Renderer } from './renderer.js';
import { demoFrame, readouts, Simulation } from './experiments.js';
import { drawScene, framing } from './scenes.js';
import { attachScene } from './manipulation.js';

const byId = id => document.getElementById(id);
const ar = new Intl.NumberFormat('ar-IQ');
const icon = name => '<span class="icon ' + name + '" aria-hidden="true"></span>';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const home = byId('home');
const lab = byId('experiment');
const catalog = byId('activities');
const grid = byId('activity-grid');
const search = byId('search');
const filters = byId('chapter-filters');
const teacherName = byId('teacher-name').textContent;
const heroCanvas = byId('hero-canvas');
const labCanvas = byId('lab-canvas');
const controls = byId('controls');
const progress = byId('progress-button');
const storageKey = 'physics-lab-6-reviewed';
const embedded = window.parent !== window && new URLSearchParams(location.search).get('embedded') === '1';
const activityById = new Map(activities.map(activity => [activity.id, activity]));
const heroActivity = activities[0];
const heroRenderer = new Renderer(heroCanvas, framing(heroActivity));
const heroSimulation = new Simulation(heroActivity);
heroSimulation.applyStep(3);
const reviewed = restoreReviews();

let chapterFilter = 0;
let reviewedOnly = false;
let activity = null;
let simulation = null;
let labRenderer = null;
let stepIndex = 0;
let paused = reducedMotion.matches;
let heroVisible = true;
let labVisible = true;
let needsDrawing = true;
let needsHero = true;
let lastUpdate = 0;
let lastFrame = 0;
let lastReadout = 0;
let previousReadouts = '';

function restoreReviews() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    return new Set(Array.isArray(data) ? data.filter(id => activityById.has(id)) : []);
  } catch {
    return new Set();
  }
}

function updateProgress() {
  byId('progress-text').textContent = ar.format(reviewed.size) + ' / ' + ar.format(activities.length);
  byId('progress-ring').style.setProperty('--progress', (100 * reviewed.size / activities.length) + '%');
  progress.setAttribute('aria-pressed', String(reviewedOnly));
  progress.setAttribute('aria-label', (reviewedOnly ? 'اعرض كل النشاطات' : 'اعرض النشاطات التي راجعتها') + '، ' + ar.format(reviewed.size) + ' من ' + ar.format(activities.length));
}

function normalized(value) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}|ـ/gu, '').replace(/[أإآٱ]/g, 'ا').replace(/[ى]/g, 'ي').replace(/ة/g, 'ه').trim();
}

function matchesQuery(item, words) {
  const chapter = getChapter(item.chapter);
  const text = normalized([item.title, item.description, chapter.name, chapter.ordinal, ...item.tools].join(' '));
  return words.every(word => text.includes(word));
}

function card(item, chapter) {
  return '<a class="activity-card" data-tone="' + chapter.tone + '" href="' + labLink(item.id) + '">' +
    '<div class="card-art"><canvas data-thumbnail="' + item.id + '" aria-hidden="true"></canvas>' +
    (reviewed.has(item.id) ? '<span class="card-status" title="تمت المراجعة" aria-label="تمت المراجعة">' + icon('check') + '</span>' : '') +
    '</div><div class="card-body"><h3>' + item.title + '</h3><p>' + item.description + '</p>' +
    '<span class="card-link">' + icon('play') + ' افتح التجربة</span></div></a>';
}

const thumbnails = new Map();
const thumbnailObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const canvas = entry.target;
    thumbnailObserver.unobserve(canvas);
    const item = activityById.get(canvas.dataset.thumbnail);
    const renderer = new Renderer(canvas, { ...framing(item), zoom: 0.96 });
    thumbnails.set(canvas, { item, renderer });
    drawScene(renderer, item, demoFrame(item, 0.4), false);
  }
}, { rootMargin: '160px' });

function renderFilters() {
  filters.innerHTML = [[0, 'الكل'], ...chapters.map(chapter => [chapter.id, chapter.name])]
    .map(([id, name]) => '<button class="filter" type="button" data-chapter="' + id + '" aria-pressed="' + (chapterFilter === id) + '">' + name + '</button>').join('');
}

function renderCatalog() {
  thumbnailObserver.disconnect();
  thumbnails.clear();
  const query = normalized(search.value);
  const words = query ? query.split(/\s+/) : [];
  const showing = activities.filter(item => (!chapterFilter || item.chapter === chapterFilter) && (!reviewedOnly || reviewed.has(item.id)) && matchesQuery(item, words));
  const total = ar.format(showing.length);
  byId('result-count').textContent = chapterFilter || query || reviewedOnly
    ? total + ' من ' + ar.format(activities.length) + ' نشاطًا' + (reviewedOnly ? ' · تمت مراجعتها' : '')
    : total + ' نشاطًا في ' + ar.format(chapters.length) + ' فصول';
  if (!showing.length) {
    grid.innerHTML = '<div class="empty"><p>' + (reviewedOnly && !reviewed.size ? 'راح تظهر هنا النشاطات اللي تكمّل مراجعتها.' : 'ماكو نشاط يطابق البحث أو الفصل المختار.') + '</p>' +
      '<button class="button compact" type="button" id="clear-filters">عرض كل النشاطات</button></div>';
    return;
  }
  grid.innerHTML = chapters.map(chapter => {
    const items = showing.filter(item => item.chapter === chapter.id);
    return items.length ? '<section class="chapter-group" data-tone="' + chapter.tone + '" aria-labelledby="chapter-' + chapter.id + '">' +
      '<h3 class="chapter-heading" id="chapter-' + chapter.id + '"><i class="chapter-dot" aria-hidden="true"></i><span>الفصل ' + chapter.ordinal + '</span>' +
      '<span aria-hidden="true">·</span><strong>' + chapter.name + '</strong></h3>' +
      '<div class="card-grid">' + items.map(item => card(item, chapter)).join('') + '</div></section>' : '';
  }).join('');
  grid.querySelectorAll('canvas').forEach(canvas => thumbnailObserver.observe(canvas));
}

function showCatalog() {
  catalog.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
  catalog.focus({ preventScroll: true });
}

function scrollToLabTop(initial) {
  if (!embedded) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  } else if (!initial) {
    window.parent.postMessage({ type: 'physics-lab:scroll-to-top' }, location.origin);
  }
}

function resetFilters() {
  chapterFilter = 0;
  reviewedOnly = false;
  search.value = '';
  updateProgress();
  renderFilters();
  renderCatalog();
}

function route(initial = false) {
  const hash = location.hash;
  const item = hash.startsWith('#lab/') ? activityById.get(hash.slice(5)) : null;
  if (item) {
    openLab(item, initial);
    return;
  }
  if (activity || initial) renderCatalog();
  activity = null;
  simulation = null;
  labRenderer = null;
  lab.hidden = true;
  home.hidden = false;
  document.title = 'مختبر الفيزياء 3D | ' + teacherName;
  needsHero = true;
  if (hash === '#activities') showCatalog();
  else scrollToLabTop(initial);
}

function openLab(item, initial) {
  if (item === activity) return;
  activity = item;
  simulation = new Simulation(item);
  labRenderer = new Renderer(labCanvas, framing(item));
  home.hidden = true;
  lab.hidden = false;
  const chapter = getChapter(item.chapter);
  lab.dataset.tone = chapter.tone;
  document.title = item.title + ' | ' + teacherName;
  byId('lab-top').innerHTML = '<header class="lab-head"><nav class="breadcrumb" aria-label="مسار النشاط">' +
    '<a href="#activities">النشاطات</a><span aria-hidden="true">/</span><span>الفصل ' + chapter.ordinal + ' · ' + chapter.name + '</span></nav>' +
    '<div class="lab-head-main"><div><h1 id="lab-title" tabindex="-1">' + item.title + '</h1><p>' + item.description + '</p></div>' +
    '<p class="lab-teacher"></p></div></header>';
  byId('lab-top').querySelector('.lab-teacher').textContent = teacherName;
  byId('tools').innerHTML = item.tools.map(tool => '<li>' + tool + '</li>').join('');
  byId('conclusion').textContent = item.conclusion;
  const formula = byId('formula');
  formula.textContent = item.formula ?? '';
  formula.hidden = !item.formula;
  byId('model-hint').textContent = simulation.model.hint;
  byId('graph-panel').hidden = item.scene !== 'rc';
  labCanvas.setAttribute('aria-label', 'مجسّم ' + item.title + '. اضغط العلامات المضيئة لتحريك الأجزاء. استخدم الأسهم لتدوير المشهد.');
  paused = reducedMotion.matches;
  previousReadouts = '';
  syncPause();
  selectStep(0);
  renderLabBottom();
  scrollToLabTop(initial);
  if (!initial) byId('lab-title').focus({ preventScroll: true });
}

function selectStep(index, refocus = false) {
  stepIndex = index;
  simulation.applyStep(index);
  if (activity.steps[index].motion) setPaused(false);
  renderSteps(refocus);
  renderControls();
  renderMeasurements(true);
  needsDrawing = true;
}

function renderSteps(refocus = false) {
  byId('step-position').textContent = ar.format(stepIndex + 1) + ' / ' + ar.format(activity.steps.length);
  byId('steps').innerHTML = activity.steps.map((step, index) => {
    const active = stepIndex === index;
    return '<li class="step' + (active ? ' selected' : '') + '"><button type="button" data-step="' + index + '"' +
      ' aria-expanded="' + active + '" aria-controls="step-description-' + index + '"' + (active ? ' aria-current="step"' : '') + '>' +
      '<span class="step-number" aria-hidden="true">' + ar.format(index + 1) + '</span>' + step.name + '</button>' +
      '<p id="step-description-' + index + '"' + (active ? '' : ' hidden') + '>' + step.text + '</p></li>';
  }).join('');
  if (refocus) byId('steps').querySelector('[data-step="' + stepIndex + '"]').focus({ preventScroll: true });
}

function controlMarkup(control, state) {
  const key = control.key;
  const controlValue = state[key];
  if (control.type === 'range') {
    const enabled = control.available(state);
    return '<div class="range-control' + (enabled ? '' : ' is-disabled') + '">' +
      '<label class="range-label" for="range-' + key + '"><span>' + control.label + '</span><output dir="ltr" for="range-' + key + '" id="value-' + key + '">' +
      controlValue + (control.unit ? ' ' + control.unit : '') + '</output></label>' +
      '<input type="range" dir="ltr" id="range-' + key + '" data-param="' + key + '" data-unit="' + control.unit + '" min="' + control.min +
      '" max="' + control.max + '" step="' + control.step + '" value="' + controlValue + '"' + (enabled ? '' : ' disabled') + '></div>';
  }
  if (control.type === 'choice') {
    return '<div class="choice-control" role="group" aria-label="' + control.label + '"><span>' + control.label + '</span>' +
      control.options.map(([value, name]) => '<button type="button" class="filter" data-choice="' + key + '" data-value="' + value + '" data-number="' +
        (typeof value === 'number') + '" aria-pressed="' + (controlValue === value) + '">' + name + '</button>').join('') + '</div>';
  }
  if (control.type === 'toggle') {
    return '<button class="button compact action-control' + (controlValue ? ' quiet' : ' primary') + '" type="button" data-toggle="' + key + '">' +
      (controlValue ? control.on : control.off) + '</button>';
  }
  return '<button class="button compact primary action-control" type="button" data-motion="' + key + '">' + icon(control.icon) + control.label + '</button>';
}

function renderControls(focusTarget) {
  const state = simulation.state;
  controls.innerHTML = simulation.model.controls(activity, state).map(control => controlMarkup(control, state)).join('');
  if (focusTarget) controls.querySelector(focusTarget)?.focus({ preventScroll: true });
}

function renderMeasurements(force = false, frame = simulation.frame()) {
  const readings = readouts(activity, frame);
  const serial = JSON.stringify(readings);
  if (force || serial !== previousReadouts) {
    previousReadouts = serial;
    byId('readouts').innerHTML = readings.map(reading => {
      const hasArabic = /[\u0600-\u06ff]/.test(reading.value);
      return '<div class="readout"><small>' + reading.label + '</small><strong><bdi dir="' + (hasArabic ? 'rtl' : 'ltr') + '">' + reading.value +
        (reading.unit ? ' <span>' + reading.unit + '</span>' : '') + '</bdi></strong></div>';
    }).join('');
  }
  if (activity.scene === 'rc') drawGraph(frame);
}

function drawGraph(data) {
  const canvas = byId('graph');
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio, 1.6);
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  const left = 22;
  const edge = width - 29;
  const top = 9;
  const bottom = height - 19;
  const pos = (fraction, value) => [left + fraction * (edge - left), bottom - value * (bottom - top)];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#496681';
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.lineTo(edge, bottom);
  ctx.stroke();
  ctx.fillStyle = '#a9bed4';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('0', left, height - 5);
  ctx.fillText((data.tau * 6).toFixed(1) + ' s', edge, height - 5);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#78e0f2';
  ctx.beginPath();
  for (let i = 0; i <= 65; i += 1) {
    const fraction = i / 65;
    const point = pos(fraction, Math.exp(-6 * fraction));
    if (i === 0) ctx.moveTo(...point);
    else ctx.lineTo(...point);
  }
  ctx.stroke();
  if (data.engaged) {
    const pointer = pos(clamp(data.elapsed / (6 * data.tau), 0, 1), Math.abs(data.deflection));
    ctx.beginPath();
    ctx.arc(...pointer, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffc989';
    ctx.fill();
  }
}

function renderLabBottom() {
  const index = activities.indexOf(activity);
  const completed = reviewed.has(activity.id);
  const previous = activities[index - 1];
  const next = activities[index + 1];
  byId('lab-bottom').innerHTML = '<button class="button ' + (completed ? 'reviewed' : 'primary') + '" type="button" id="mark-reviewed" aria-pressed="' + completed + '">' +
    (completed ? icon('check') + ' تمت المراجعة' : 'علّم كمُراجَع') + '</button><nav aria-label="تصفح النشاطات">' +
    (previous ? '<a href="' + labLink(previous.id) + '" class="button quiet compact">النشاط السابق</a>' : '') +
    (next ? '<a href="' + labLink(next.id) + '" class="button quiet compact">النشاط التالي</a>' : '<a href="#activities" class="button quiet compact">كل النشاطات</a>') + '</nav>';
}

function syncPause() {
  const button = byId('pause');
  const label = paused ? 'استئناف الحركة' : 'إيقاف الحركة مؤقتًا';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', String(paused));
  button.innerHTML = icon(paused ? 'play' : 'pause');
}

function setPaused(state) {
  paused = state;
  syncPause();
  needsDrawing = true;
}

function changeParam(key, value) {
  if (activity.scene === 'dielectric' && key === 'inserted' && value && stepIndex < 3) selectStep(3);
  if (activity.scene === 'slits' && stepIndex < 2) {
    stepIndex = 2;
    renderSteps();
  }
  simulation.set(key, value);
  if (activity.scene === 'self' || activity.scene === 'induction' || activity.scene === 'rc') setPaused(false);
  renderMeasurements(true);
  needsDrawing = true;
}

function runMotion(key) {
  if (key === 'cycle' && stepIndex !== 1) {
    stepIndex = 1;
    renderSteps();
  } else if (key === 'release' && stepIndex === 0) {
    stepIndex = simulation.state.field ? 1 : 2;
    renderSteps();
  }
  simulation.run(key);
  setPaused(false);
  renderMeasurements(true);
  needsDrawing = true;
}

function camera(which, name) {
  const renderer = which === 'hero' ? heroRenderer : labRenderer;
  if (!renderer) return;
  if (name === 'pause') setPaused(!paused);
  else if (name === 'reset') renderer.reset();
  else renderer.magnify(name === 'zoom-in' ? 1.19 : 1 / 1.19);
  if (which === 'hero') needsHero = true;
  else needsDrawing = true;
}

function moveGuideFor(key, value) {
  const scene = activity.scene;
  let next = stepIndex;
  if (scene === 'dielectric') next = 3;
  if (scene === 'induction') next = key === 'closed' ? 3 : simulation.state.method === 'coil' ? 2 : 1;
  if (scene === 'self') next = value ? 1 : 2;
  if (scene === 'ac' && key !== 'on') {
    if (stepIndex === 0) simulation.set('on', true);
    next = 2;
  }
  if (scene === 'waves') {
    if (key === 'phase' && stepIndex === 0) simulation.set('on', true);
    next = simulation.state.on ? (simulation.state.phase === 180 ? 2 : 1) : 0;
  }
  if (scene === 'polar') {
    next = simulation.state.plates === 2
      ? (activity.id === 'light-intensity' && simulation.state.angle < 90 ? 1 : 2)
      : 1;
  }
  if (scene === 'slits') next = 2;
  if (scene === 'photo') next = key === 'light' ? (value ? 1 : 0) : 2;
  if (scene === 'spectrum') next = key === 'source' ? 2 : 1;
  if (next !== stepIndex) {
    stepIndex = next;
    renderSteps();
  }
}

function updateRange(key, value) {
  const input = controls.querySelector('[data-param="' + key + '"]');
  if (!input) return;
  input.value = value;
  byId('value-' + key).textContent = input.value + (input.dataset.unit ? ' ' + input.dataset.unit : '');
}

function operateLab(command) {
  if (!simulation) return;
  if (command.motion) {
    runMotion(command.motion);
    return;
  }
  const key = command.toggle ?? command.key;
  const value = command.toggle ? !simulation.state[key] : command.value;
  const inserted = simulation.state.inserted;
  const powered = simulation.state.on;
  if (key === 'distance') simulation.sweep(value, command.elapsed ?? 0.12);
  else simulation.set(key, value);
  moveGuideFor(key, value);
  if (command.toggle || key === 'plates' || key === 'source' || inserted !== simulation.state.inserted || powered !== simulation.state.on) renderControls();
  else updateRange(key, value);
  if (paused && (key === 'distance' || key === 'closed' || key === 'on' || key === 'light')) setPaused(false);
  renderMeasurements();
  needsDrawing = true;
}

function operateHero(command) {
  heroSimulation.set(command.key, command.value);
  needsHero = true;
}

const heroInput = attachScene(
  heroCanvas, byId('hero-pins'), null,
  () => ({ renderer: heroRenderer, frame: heroSimulation.frame() }),
  operateHero,
  () => { needsHero = true; },
);
const labInput = attachScene(
  labCanvas, byId('lab-pins'), byId('lab-prompt'),
  () => simulation && ({ renderer: labRenderer, frame: simulation.frame() }),
  operateLab,
  () => { needsDrawing = true; },
);

byId('hero-try').addEventListener('click', () => {
  operateHero({ key: 'insertion', value: heroSimulation.frame().insertion > 0.5 ? 0 : 1 });
});

function animate(now) {
  const elapsed = lastFrame ? Math.min(0.08, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  if (simulation && !paused && !document.hidden) simulation.advance(elapsed);
  if (!activity && heroVisible && !reducedMotion.matches && !document.hidden) heroSimulation.advance(elapsed);
  if (now - lastUpdate > 33) {
    lastUpdate = now;
    if (!activity && heroVisible && (needsHero || !reducedMotion.matches)) {
      const frame = heroSimulation.frame();
      drawScene(heroRenderer, heroActivity, frame);
      if (heroRenderer.front) heroInput.place(heroActivity, frame, heroRenderer);
      const label = frame.insertion > 0.5 ? 'اسحب العازل' : 'أدخل العازل';
      const voltage = Number(frame.voltage.toFixed(2)) + ' V';
      if (byId('hero-try').textContent !== label) byId('hero-try').textContent = label;
      if (byId('hero-voltage').textContent !== voltage) byId('hero-voltage').textContent = voltage;
      needsHero = false;
    }
    if (activity && (needsDrawing || (!paused && labVisible))) {
      const frame = simulation.frame();
      drawScene(labRenderer, activity, frame);
      if (labRenderer.front) labInput.place(activity, frame, labRenderer);
      needsDrawing = false;
    }
    if (activity && !paused && now - lastReadout > 95) {
      renderMeasurements();
      lastReadout = now;
    }
  }
  requestAnimationFrame(animate);
}

const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === heroCanvas) heroVisible = entry.isIntersecting;
    else labVisible = entry.isIntersecting;
  }
}, { rootMargin: '100px' });
visibility.observe(heroCanvas);
visibility.observe(labCanvas);

const resize = new ResizeObserver(() => {
  needsHero = true;
  needsDrawing = true;
  if (simulation && activity.scene === 'rc') drawGraph(simulation.frame());
});
resize.observe(heroCanvas);
resize.observe(labCanvas);
window.addEventListener('resize', () => {
  for (const { item, renderer } of thumbnails.values()) drawScene(renderer, item, demoFrame(item, 0.4), false);
});

filters.addEventListener('click', event => {
  const button = event.target.closest('[data-chapter]');
  if (!button) return;
  chapterFilter = Number(button.dataset.chapter);
  filters.querySelectorAll('[data-chapter]').forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
  renderCatalog();
});
search.addEventListener('input', renderCatalog);
controls.addEventListener('input', event => {
  const input = event.target.closest('[data-param]');
  if (!input) return;
  byId('value-' + input.dataset.param).textContent = input.value + (input.dataset.unit ? ' ' + input.dataset.unit : '');
  changeParam(input.dataset.param, Number(input.value));
});
controls.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { choice, value, number, toggle, motion } = button.dataset;
  if (toggle) {
    changeParam(toggle, !simulation.state[toggle]);
    renderControls('[data-toggle="' + toggle + '"]');
  } else if (choice) {
    changeParam(choice, number === 'true' ? Number(value) : value);
    renderControls('[data-choice="' + choice + '"][data-value="' + value + '"]');
  } else if (motion) {
    runMotion(motion);
  }
});

document.addEventListener('click', event => {
  if (event.target.closest('#clear-filters')) {
    resetFilters();
    search.focus();
  }
  const button = event.target.closest('[data-camera]');
  if (button) camera(button.dataset.view, button.dataset.camera);
  const step = event.target.closest('[data-step]');
  if (step) selectStep(Number(step.dataset.step), true);
  if (event.target.closest('#mark-reviewed')) {
    if (reviewed.has(activity.id)) reviewed.delete(activity.id);
    else reviewed.add(activity.id);
    try { localStorage.setItem(storageKey, JSON.stringify([...reviewed])); } catch {}
    updateProgress();
    renderLabBottom();
    byId('mark-reviewed').focus({ preventScroll: true });
  }
});
progress.addEventListener('click', () => {
  reviewedOnly = !reviewedOnly;
  chapterFilter = 0;
  search.value = '';
  updateProgress();
  renderFilters();
  renderCatalog();
  if (location.hash !== '#activities') location.hash = 'activities';
  else showCatalog();
});
window.addEventListener('hashchange', () => route());
reducedMotion.addEventListener('change', event => {
  if (activity) setPaused(event.matches);
  needsHero = true;
});

renderFilters();
updateProgress();
route(true);
requestAnimationFrame(animate);

if (embedded) {
  document.documentElement.classList.add('lab-embedded');
  new ResizeObserver(() => {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    window.parent.postMessage({ type: 'physics-lab:resize', height }, location.origin);
  }).observe(document.body);
}
