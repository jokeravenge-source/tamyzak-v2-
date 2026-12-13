import { add, clamp, mix } from './renderer.js';
import { plateMounts, slabPosition } from './scenes.js';

const toggle = key => ({ toggle: key });
const run = motion => ({ motion });
const set = (key, value) => ({ key, value });

function part(id, name, hint, at, radius, tap, drag = null, center = at) {
  return { id, name, hint, at, center, radius, tap, drag };
}

function range(key, min, max, step, axis = null, release = null) {
  return { key, min, max, step, axis, release };
}

function slab(frame, mount, keyMax) {
  const { x, z, scale } = mount;
  const overlap = frame.insertion / keyMax;
  const [sx, sy, sz] = slabPosition(x, z, scale, overlap);
  return part(
    'slab', 'لوح العازل', 'اسحب العازل بين الصفيحتين',
    [sx, sy + 0.92 * scale, sz], 0.63 * scale,
    set('insertion', overlap > 0.5 ? 0 : keyMax),
    range('insertion', 0, keyMax, keyMax === 1 ? 0.01 : 1, [0, 0, 1.71 * scale]),
    [sx, sy + 0.42 * scale, sz],
  );
}

const sourceOrder = ['hydrogen', 'neon', 'mercury', 'filament'];

export function interactiveParts(activity, frame) {
  switch (activity.scene) {
    case 'dielectric':
      return [slab(frame, plateMounts.dielectric, 1)];
    case 'rc':
      return [part('switch', 'المفتاح', frame.discharge ? 'اضغط المفتاح لتفريغ المتسعة' : 'اضغط المفتاح لشحن المتسعة',
        [1.83, 0.53, 0.15], 0.52, run('cycle'))];
    case 'induction': {
      if (frame.method === 'switch') {
        return [part('switch', 'مفتاح الابتدائي', 'افتح وأغلق المفتاح وراقب المؤشر',
          [-0.27, 0.49, 1.04], 0.48, toggle('closed'))];
      }
      const magnet = frame.method === 'magnet';
      const y = 1.22 + frame.distance * 0.80;
      return [part('inducer', magnet ? 'المغناطيس' : 'الملف الابتدائي',
        magnet ? 'قرّب المغناطيس من الملف ثم أبعده' : 'قرّب الملف الابتدائي من الثانوي',
        [-0.67, y + (magnet ? 0.70 : 0.52), -0.22], 0.48,
        run(frame.distance > 0.5 ? 'approach' : 'recede'),
        range('distance', 0, 1, 0.005, [0, 0.80, 0]),
        [-0.67, y + 0.38, -0.22])];
    }
    case 'eddy': {
      const field = part('field', 'المجال المغناطيسي', 'اضغط المغناطيس لتبديل المجال',
        [1.31, 0.55, 0.63], 0.30, toggle('field'));
      const swing = part('pendulum', 'صفيحة البندول', 'اسحب الصفيحة ثم اتركها',
        [-1.32 + 1.65 * Math.sin(frame.solidAngle), 2.45 - 1.65 * Math.cos(frame.solidAngle), 0.31],
        0.43, run('release'), range('swing', 0.16, 1.05, 0.02, [1.28, 0, 0], 'release'));
      return [swing, field];
    }
    case 'self':
      return [part('switch', 'المفتاح', frame.closed ? 'افتح المفتاح وراقب وميض النيون' : 'أغلق المفتاح لبناء المجال',
        [-1.08, 0.48, -0.82], 0.51, toggle('closed'))];
    case 'ac': {
      const power = part('switch', 'المفتاح', 'افتح أو أغلق الدائرة',
        [-1.91, 0.50, -0.65], 0.45, toggle('on'));
      if (frame.core) {
        return [part('core', 'القلب الحديدي', 'اسحب القلب الحديدي داخل الملف',
          [mix(2.55, 0.66, frame.insertion / 100) + 0.74, 0.80, -0.62], 0.50,
          set('insertion', frame.insertion > 50 ? 0 : 100), range('insertion', 0, 100, 1, [-1.89, 0, 0])),
        power];
      }
      if (frame.variableC) return [slab(frame, plateMounts.alternating, 100), power];
      return [part('frequency', 'المهتز الكهربائي', 'اسحب على المهتز لتغيير التردد',
        [-1.90, 0.53, 0.89], 0.51, set('frequency', frame.frequency >= 140 ? 50 : frame.frequency + 50),
        range('frequency', 20, 200, 1)), power];
    }
    case 'waves':
      return [part('source', 'الهزّاز', 'اضغط المصدر الأول لتشغيل الموجات',
        [-0.79, 0.78, 0], 0.28, toggle('on')),
      part('phase', 'المصدر الثاني', 'اسحب على المصدر الثاني لتغيير فرق الطور',
        [0.79, 0.78, 0], 0.28, set('phase', frame.phase >= 180 ? 0 : frame.phase + 90),
        range('phase', 0, 180, 5))];
    case 'polar': {
      const knob = part('disc', frame.plates === 2 ? 'المحلّل' : 'المستقطِب',
        frame.plates === 2 ? 'دوّر المحلّل وراقب شدة الضوء' : 'دوّر المستقطِب أو أضف المحلّل',
        [frame.plates === 2 ? 0.73 : -0.83, 1.68, 0], 0.52,
        set('angle', frame.angle >= 90 ? 0 : Math.min(90, frame.angle + 30)), range('angle', 0, 90, 1),
        [frame.plates === 2 ? 0.73 : -0.83, 1.31, 0]);
      return frame.plates === 2 ? [knob] : [
        part('add-disc', 'المحلّل', 'اضغط الحامل لإضافة المحلّل', [0.73, 0.32, 0], 0.35, set('plates', 2)), knob,
      ];
    }
    case 'slits':
      return [part('slit', frame.young ? 'حاجز الشقين' : 'الشق الضيّق',
        frame.young ? 'اسحب على الحاجز لتغيير المسافة بين الشقين' : 'اسحب على الشق لتغيير عرضه',
        [frame.young && frame.stage >= 2 ? -0.07 : frame.young ? -1.45 : -0.75, 1.58, 0], 0.55,
        set('slit', frame.slit >= 0.55 ? 0.12 : Math.min(0.60, frame.slit + 0.14)),
        range('slit', 0.08, 0.60, 0.01))];
    case 'photo':
      return [part('light', 'مصدر الضوء', frame.light ? 'أطفئ الضوء وراقب توقف الانبعاث' : 'اضغط مصدر الضوء لإضاءة الصفيحة',
        [-2.33, 1.60, -0.04], 0.42, toggle('light')),
      part('voltage', 'جهد الجامع', 'اسحب لزيادة جهد الجامع ومراقبة تيار الإشباع',
        [1.59, 0.52, 0.99], 0.50, set('voltage', frame.voltage >= 8 ? 0 : frame.voltage + 2),
        range('voltage', 0, 10, 0.2))];
    case 'spectrum': {
      const next = (sourceOrder.indexOf(frame.source) + 1) % sourceOrder.length;
      return [part('prism', 'المنشور', 'دوّر المنشور حتى يتّضح الطيف',
        [-0.15, 1.86, 0.03], 0.56, set('angle', frame.angle === 45 ? 29 : 45),
        range('angle', 20, 65, 1), [-0.15, 1.45, 0.03]),
      part('gas', 'مصدر الطيف', 'اضغط المصدر لتبديل الغاز أو الفتيلة',
        [-2.57, 1.45, 0], 0.40, set('source', sourceOrder[next]))];
    }
  }
}

function rounded(value, drag) {
  return Number(clamp(drag.min + Math.round((value - drag.min) / drag.step) * drag.step, drag.min, drag.max).toFixed(3));
}

function dragVector(renderer, target) {
  if (target.drag.axis) {
    const start = renderer.project(target.at);
    const end = renderer.project(add(target.at, target.drag.axis));
    const x = end[0] - start[0];
    const y = end[1] - start[1];
    if (Math.hypot(x, y) >= 26) return [x, y];
  }
  return [clamp(renderer.w * 0.28, 82, 165), 0];
}

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function attachScene(canvas, pins, prompt, getView, dispatch, invalidate) {
  const surface = canvas.parentElement;
  const pointers = new Map();
  const buttons = new Map();
  let targets = [];
  let grab = null;

  function place(activity, frame, renderer) {
    targets = interactiveParts(activity, frame).map(target => {
      const [x, y] = renderer.project(target.at);
      const center = renderer.project(target.center);
      return { ...target, x, y, center, hit: clamp(renderer.size * target.radius, 18, 74) };
    });
    const hint = targets[0]?.hint ?? '';
    if (prompt && prompt.textContent !== hint) prompt.textContent = hint;
    const ids = new Set(targets.map(target => target.id));
    for (const [id, button] of buttons) {
      if (!ids.has(id)) {
        button.remove();
        buttons.delete(id);
      }
    }
    for (const target of targets) {
      let button = buttons.get(target.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'model-pin';
        button.dataset.part = target.id;
        const name = document.createElement('span');
        name.className = 'pin-name';
        name.setAttribute('aria-hidden', 'true');
        button.append(name);
        pins.append(button);
        buttons.set(target.id, button);
      }
      button.hidden = target.x < 9 || target.x > renderer.w - 9 || target.y < 9 || target.y > renderer.h - 9;
      button.classList.toggle('can-drag', Boolean(target.drag));
      const label = target.name + '، ' + target.hint;
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      if (button.firstElementChild.textContent !== target.name) button.firstElementChild.textContent = target.name;
      button.style.setProperty('--part-x', Math.round(target.x) + 'px');
      button.style.setProperty('--part-y', Math.round(target.y) + 'px');
      button.classList.toggle('label-left', target.x > renderer.w * 0.6);
    }
  }

  function hitTest(event) {
    const pin = event.target.closest('[data-part]');
    if (pin) return targets.find(target => target.id === pin.dataset.part);
    const rect = canvas.getBoundingClientRect();
    const point = [event.clientX - rect.left, event.clientY - rect.top];
    return targets
      .map(target => ({ target, ratio: distance(point, target.center) / target.hit }))
      .filter(hit => hit.ratio <= 1)
      .sort((a, b) => a.ratio - b.ratio)[0]?.target;
  }

  surface.addEventListener('pointerdown', event => {
    const pin = event.target.closest('[data-part]');
    if ((event.target !== canvas && !pin) || event.button !== 0 || pointers.size >= 2 || grab) return;
    const view = getView();
    if (!view?.renderer.front) return;
    const point = [event.clientX, event.clientY];
    const target = pointers.size ? null : hitTest(event);
    if (pin) pin.focus({ preventScroll: true });
    if (target) {
      const drag = target.drag;
      const initial = drag ? view.frame[drag.key] : null;
      grab = {
        target, pointerId: event.pointerId, point, initial,
        vector: drag ? dragVector(view.renderer, target) : null,
        time: event.timeStamp, moved: false,
      };
      surface.classList.add('manipulating');
    }
    pointers.set(event.pointerId, point);
    surface.setPointerCapture(event.pointerId);
  });

  surface.addEventListener('pointermove', event => {
    const prior = pointers.get(event.pointerId);
    const view = getView();
    if (!prior || !view) return;
    const current = [event.clientX, event.clientY];
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, current);
    if (grab?.pointerId === event.pointerId) {
      const { target, point, initial, vector, time } = grab;
      grab.moved ||= distance(current, point) >= 5;
      if (grab.moved && target.drag) {
        const dx = current[0] - point[0];
        const dy = current[1] - point[1];
        const fraction = (dx * vector[0] + dy * vector[1]) / (vector[0] ** 2 + vector[1] ** 2);
        const value = rounded(initial + fraction * (target.drag.max - target.drag.min), target.drag);
        dispatch({ key: target.drag.key, value, elapsed: (event.timeStamp - time) / 1000 });
        grab.time = event.timeStamp;
      }
    } else if (other) {
      const before = distance(prior, other);
      if (before > 1) view.renderer.magnify(distance(current, other) / before);
    } else {
      view.renderer.orbit((current[0] - prior[0]) * -0.011, (current[1] - prior[1]) * 0.010);
    }
    invalidate();
  });

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    surface.addEventListener(type, event => {
      pointers.delete(event.pointerId);
      if (grab?.pointerId !== event.pointerId) return;
      const { target, moved } = grab;
      grab = null;
      surface.classList.remove('manipulating');
      if (moved && target.drag) {
        if (target.drag.release) dispatch(run(target.drag.release));
      } else if (type === 'pointerup') {
        dispatch(target.tap);
      }
      invalidate();
    });
  }

  pins.addEventListener('click', event => {
    if (event.detail !== 0) return;
    const target = targets.find(item => item.id === event.target.closest('[data-part]')?.dataset.part);
    if (target) dispatch(target.tap);
  });

  pins.addEventListener('keydown', event => {
    const target = targets.find(item => item.id === event.target.closest('[data-part]')?.dataset.part);
    if (!target?.drag) return;
    const drag = target.drag;
    const direction = ['ArrowUp', 'ArrowRight'].includes(event.key) ? 1 : ['ArrowDown', 'ArrowLeft'].includes(event.key) ? -1 : 0;
    if (!direction && !['Home', 'End'].includes(event.key)) return;
    const current = getView().frame[drag.key];
    const increment = Math.max(drag.step, (drag.max - drag.min) / 12);
    const value = direction ? rounded(current + direction * increment, drag) : event.key === 'Home' ? drag.min : drag.max;
    dispatch({ key: drag.key, value, elapsed: 0.12 });
    if (drag.release) dispatch(run(drag.release));
    event.preventDefault();
  });

  canvas.addEventListener('keydown', event => {
    const renderer = getView()?.renderer;
    if (!renderer) return;
    const directions = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, -0.11], ArrowDown: [0, 0.11] };
    if (directions[event.key]) renderer.orbit(...directions[event.key]);
    else if (event.key === '+' || event.key === '=') renderer.magnify(1.15);
    else if (event.key === '-') renderer.magnify(1 / 1.15);
    else if (event.key === 'Home') renderer.reset();
    else return;
    event.preventDefault();
    invalidate();
  });

  return { place };
}
