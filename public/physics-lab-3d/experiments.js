import { TAU, clamp, mix } from './renderer.js';

const range = (key, label, min, max, step, unit = '', available = () => true) => ({ type: 'range', key, label, min, max, step, unit, available });
const toggle = (key, off, on) => ({ type: 'toggle', key, off, on });
const action = (key, label, icon = 'play') => ({ type: 'action', key, label, icon });
const choice = (key, label, options) => ({ type: 'choice', key, label, options });

const hasCore = (activity) => activity.id === 'inductor-core';
const variesCapacitance = (activity) => activity.id === 'capacitor-capacitance';
const isInductor = (activity) => activity.id.startsWith('inductor');
const isYoung = (activity) => activity.id === 'young';
const isDischarge = (activity) => activity.id === 'discharging';

export const labModels = {
  dielectric: {
    defaults: { connected: false, meter: true, inserted: false, k: 3 },
    demo: { inserted: true },
    controls: () => [
      toggle('inserted', 'أدخل العازل', 'اسحب العازل'),
      range('k', 'ثابت العزل K', 1, 6, 0.5, '', state => state.inserted),
    ],
    hint: 'جهد الشحن 12 V، وسعة المتسعة قبل إدخال العازل 2 µF.',
  },
  rc: {
    defaults: { resistance: 330, capacitance: 5, engaged: false, settled: false },
    demo: { engaged: true },
    controls: activity => [
      action('cycle', isDischarge(activity) ? 'أعد التفريغ' : 'ابدأ الشحن'),
      range('resistance', 'المقاومة R', 100, 900, 10, 'kΩ'),
      range('capacitance', 'السعة C', 2, 10, 1, 'µF'),
    ],
    hint: 'جهد البطارية 12 V. تمثّل R المقاومة الكلية لمسار التيار في النموذج.',
  },
  induction: {
    defaults: { method: 'magnet', distance: 1, closed: false },
    demo: { distance: 0.42 },
    controls: (_, state) => [
      choice('method', 'طريقة تغيير الفيض', [['magnet', 'مغناطيس'], ['coil', 'ملف متحرّك'], ['switch', 'مفتاح']]),
      ...(state.method === 'switch'
        ? [toggle('closed', 'أغلق المفتاح', 'افتح المفتاح')]
        : [action('approach', 'قرّب', 'down'), action('recede', 'أبعد', 'up')]),
    ],
    hint: 'إشارة الانحراف تبين اتجاه التيار. يعود المؤشر إلى الصفر عندما يثبت الفيض.',
  },
  eddy: {
    defaults: { field: true, released: false, swing: 0.68 },
    demo: { released: true },
    controls: () => [action('release', 'أطلق البندولين'), toggle('field', 'شغّل المجال', 'عطّل المجال')],
    hint: 'تبدأ الصفيحتان من زاوية الإزاحة نفسها في كل محاولة.',
  },
  self: {
    defaults: { closed: false },
    demo: { closed: false },
    controls: () => [toggle('closed', 'أغلق المفتاح', 'افتح المفتاح')],
    hint: 'جهد البطارية 9 V. عتبة إضاءة مصباح النيون 80 V.',
  },
  ac: {
    defaults: { on: true, frequency: 50, insertion: 0 },
    demo: { on: true, frequency: 75, insertion: 65 },
    controls: activity => [
      toggle('on', 'أغلق الدائرة', 'افتح الدائرة'),
      hasCore(activity)
        ? range('insertion', 'إدخال القلب الحديدي', 0, 100, 1, '%')
        : variesCapacitance(activity)
          ? range('insertion', 'إدخال لوح العازل', 0, 100, 1, '%')
          : range('frequency', 'تردد المصدر f', 20, 200, 1, 'Hz'),
    ],
    hint: 'فرق الجهد الفعّال عبر العنصر 6 V عند إغلاق الدائرة. التردد 50 Hz في نشاطات القلب والعازل.',
  },
  waves: {
    defaults: { on: true, phase: 0 },
    demo: { on: true, phase: 35 },
    controls: () => [toggle('on', 'شغّل الهزّاز', 'أوقف الهزّاز'), range('phase', 'فرق الطور Δφ', 0, 180, 5, '°')],
    hint: 'نقطة القياس في منتصف المسافة بين المصدرين. سعة كل موجة عندها 2 mm.',
  },
  polar: {
    defaults: { plates: 2, angle: 25 },
    demo: { plates: 2, angle: 34 },
    controls: () => [choice('plates', 'شرائح التورمالين', [[1, 'شريحة واحدة'], [2, 'شريحتان']]), range('angle', 'زاوية دوران الشريحة', 0, 90, 1, '°')],
    hint: 'النسبة المعروضة هي شدة الضوء عند الكاشف مقارنةً بشدة الضوء الساقط في النموذج المثالي.',
  },
  slits: {
    defaults: { stage: 3, wavelength: 620, slit: 0.30 },
    demo: { stage: 3 },
    controls: activity => [
      range('wavelength', 'الطول الموجي λ', 420, 690, 5, 'nm'),
      range('slit', isYoung(activity) ? 'المسافة بين الشقين d' : 'عرض الشق a', 0.08, 0.60, 0.01, 'mm'),
    ],
    hint: 'الشاشة على بُعد 1 m من الحاجز. النمط على الشاشة معروض بمقياس مكبّر.',
  },
  photo: {
    defaults: { light: true, frequency: 6.8, voltage: 2 },
    demo: { light: true, voltage: 7 },
    controls: () => [
      toggle('light', 'أضئ الصفيحة', 'أطفئ الضوء'),
      range('frequency', 'تردد الضوء f', 4.3, 7.3, 0.1, '×10¹⁴ Hz'),
      range('voltage', 'جهد الجامع', 0, 10, 0.2, 'V'),
    ],
    hint: 'تردد العتبة المختار للمحاكاة 5.5 × 10¹⁴ Hz، وتبقى شدة المصدر ثابتة.',
  },
  spectrum: {
    defaults: { source: 'hydrogen', angle: 36 },
    demo: { source: 'filament', angle: 45 },
    controls: () => [
      choice('source', 'مصدر الضوء', [['hydrogen', 'هيدروجين'], ['neon', 'نيون'], ['mercury', 'بخار الزئبق'], ['filament', 'فتيلة']]),
      range('angle', 'زاوية السقوط', 20, 65, 1, '°'),
    ],
    hint: 'يعرض النموذج ألوانًا تقريبية لخطوط مختارة من كل غاز.',
  },
};

export class Simulation {
  constructor(activity) {
    this.activity = activity;
    this.model = labModels[activity.scene];
    this.clock = 0;
    this.applyStep(0);
  }

  applyStep(index) {
    const step = this.activity.steps[index];
    this.state = { ...this.model.defaults, ...step.state };
    this.time = 0;
    this.motion = null;
    if (step.motion) this.run(step.motion);
  }

  advance(seconds) {
    this.clock += seconds;
    this.time += seconds;
    if (this.motion?.target !== undefined) {
      const progress = clamp(this.time / 0.93, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      this.state.distance = mix(this.motion.start, this.motion.target, eased);
      if (progress === 1) this.motion = null;
    }
  }

  run(key) {
    const scene = this.activity.scene;
    if (key === 'cycle') {
      this.state.engaged = true;
      this.state.settled = false;
    }
    if (key === 'release') this.state.released = true;
    if (key === 'approach' || key === 'recede') {
      const target = key === 'approach' ? 0 : 1;
      if (Math.abs(target - this.state.distance) < 0.015) return;
      this.motion = { kind: key, start: this.state.distance, target };
    } else {
      this.motion = { kind: key };
    }
    if (scene === 'self') this.state.closed = false;
    this.time = 0;
  }

  sweep(distance, seconds) {
    const speed = (this.state.distance - distance) / Math.max(seconds, 0.016);
    this.state.distance = distance;
    this.motion = { kind: 'sweep', deflection: clamp(speed * 0.44, -1, 1) };
    this.time = 0;
  }

  set(key, value) {
    const scene = this.activity.scene;
    const old = this.state[key];
    this.state[key] = value;
    if (scene === 'dielectric' && key === 'inserted') this.state.insertion = Number(value);
    if (scene === 'dielectric' && key === 'insertion') {
      this.state.connected = false;
      this.state.meter = true;
      this.state.inserted = value > 0;
    }
    if (scene === 'eddy' && key === 'swing') {
      this.state.released = false;
      this.time = 0;
    }
    if (scene === 'rc' && this.state.engaged && !this.state.settled) this.run('cycle');
    if (scene === 'induction' && key === 'method' && old !== value) {
      this.state.distance = value === 'switch' ? 0.05 : 1;
      this.state.closed = false;
      this.motion = null;
    }
    if (scene === 'induction' && key === 'closed' && old !== value) this.run(value ? 'close' : 'open');
    if (scene === 'self' && key === 'closed') {
      if (old && !value) this.run('flash');
      if (value) this.motion = null;
    }
    if (scene === 'eddy' && key === 'field' && this.state.released) this.run('release');
    if (scene === 'slits' && this.state.stage < 3) this.state.stage = 3;
  }

  frame() {
    return readModel(this.activity, this.state, this.time, this.clock, this.motion);
  }
}

export function demoFrame(activity, clock = 0) {
  const model = labModels[activity.scene];
  const params = { ...model.defaults, ...model.demo };
  const time = activity.scene === 'rc' ? 0.43 : 0;
  const motion = activity.scene === 'self' ? { kind: 'flash' } : null;
  return readModel(activity, params, time, clock, motion);
}

function readModel(activity, state, time, clock, motion) {
  const base = { ...state, time, clock };
  switch (activity.scene) {
    case 'dielectric': {
      const insertion = state.insertion ?? Number(state.inserted);
      const k = 1 + (state.k - 1) * insertion;
      return { ...base, insertion, voltage: 12 / k, capacitance: 2 * k, charge: 24 };
    }
    case 'rc': {
      const discharge = isDischarge(activity);
      const tau = state.resistance * state.capacitance / 1000;
      const initial = 12000 / state.resistance;
      const elapsed = state.settled ? 6 * tau : Math.min(time, 6 * tau);
      const fraction = elapsed >= 6 * tau ? 0 : Math.exp(-elapsed / tau);
      const current = state.engaged ? initial * fraction * (discharge ? -1 : 1) : 0;
      const voltage = !state.engaged ? (discharge ? 12 : 0) : 12 * (discharge ? fraction : 1 - fraction);
      return { ...base, discharge, elapsed, tau, initial, current, voltage, deflection: state.engaged ? current / initial : 0, charge: voltage * state.capacitance };
    }
    case 'induction': {
      let deflection = 0;
      if (motion?.target !== undefined) {
        const progress = clamp(time / 0.93, 0, 1);
        deflection = (motion.start - motion.target) * Math.sin(Math.PI * progress);
      } else if (motion?.kind === 'sweep' && time < 0.32) {
        deflection = motion.deflection * (1 - time / 0.32);
      } else if (motion && (motion.kind === 'close' || motion.kind === 'open')) {
        deflection = (motion.kind === 'close' ? 1 : -1) * Math.max(0, 1 - time / 0.84) ** 2;
      }
      return { ...base, deflection };
    }
    case 'eddy': {
      const t = state.released ? time : 0;
      const solidAmplitude = state.swing * Math.exp(-(state.field ? 0.76 : 0.035) * t);
      const slottedAmplitude = state.swing * Math.exp(-(state.field ? 0.10 : 0.035) * t);
      const phase = 4.15 * t;
      return { ...base, solidAmplitude, slottedAmplitude, solidAngle: solidAmplitude * Math.cos(phase), slottedAngle: slottedAmplitude * Math.cos(phase) };
    }
    case 'self':
      return { ...base, flash: motion?.kind === 'flash' ? Math.max(0, 1 - time / 1.15) ** 1.6 : 0 };
    case 'ac': {
      const inductive = isInductor(activity);
      const core = hasCore(activity);
      const variableC = variesCapacitance(activity);
      const frequency = core || variableC ? 50 : state.frequency;
      const inductance = core ? mix(0.06, 0.30, state.insertion / 100) : 0.12;
      const capacitance = variableC ? mix(10, 50, state.insertion / 100) : 20;
      const reactance = inductive ? TAU * frequency * inductance : 1 / (TAU * frequency * capacitance * 0.000001);
      const voltage = state.on ? 6 : 0;
      return { ...base, inductive, core, variableC, frequency, inductance, capacitance, reactance, voltage, current: voltage / reactance };
    }
    case 'waves': {
      const angle = state.phase * Math.PI / 180;
      return { ...base, angle, amplitude: state.on ? 4 * Math.cos(angle / 2) : 0 };
    }
    case 'polar': {
      const turn = state.angle * Math.PI / 180;
      return { ...base, firstAngle: state.plates === 1 ? turn : 0, secondAngle: turn, intensity: state.plates === 1 ? 0.5 : 0.5 * Math.cos(turn) ** 2 };
    }
    case 'slits': {
      const young = isYoung(activity);
      const wavelength = state.wavelength;
      const spacing = wavelength / 1000 / state.slit;
      return { ...base, young, spacing, beam: wavelengthColor(wavelength) };
    }
    case 'photo': {
      const emitting = state.light && state.frequency >= 5.5;
      const current = emitting ? 12 * Math.min(1, 0.14 + 0.86 * state.voltage / 7) : 0;
      return { ...base, emitting, current, beam: wavelengthColor(2997.9 / state.frequency) };
    }
    case 'spectrum':
      return { ...base, clarity: Math.max(0.10, 1 - Math.abs(state.angle - 45) / 25), continuous: state.source === 'filament' };
  }
}

const number = (value, digits = 1) => value.toFixed(digits).replace(/\.0+$/, '');
const measurement = (label, value, unit = '') => ({ label, value: String(value), unit });

export function readouts(activity, data) {
  switch (activity.scene) {
    case 'dielectric':
      return [
        measurement('فرق الجهد ΔV', data.meter || data.connected ? number(data.voltage, 2) : '—', 'V'),
        measurement('السعة C', number(data.capacitance, 2), 'µF'),
        measurement('الشحنة Q', number(data.charge), 'µC'),
      ];
    case 'rc':
      return [
        measurement('جهد المتسعة', number(data.voltage, 2), 'V'),
        measurement('التيار I', number(data.current, 2), 'µA'),
        measurement('ثابت الزمن τ', number(data.tau, 2), 's'),
      ];
    case 'induction': {
      const flux = data.method === 'switch' ? (data.closed ? 'موجود' : 'صفر') : data.distance < 0.38 ? 'قوي' : 'ضعيف';
      return [
        measurement('انحراف الإبرة', Math.abs(data.deflection) < 0.045 ? 'صفر' : data.deflection > 0 ? 'يمين' : 'يسار'),
        measurement('الفيض في الثانوي', flux),
        measurement('التيار المحتث', Math.abs(data.deflection) < 0.045 ? 'صفر' : 'لحظي'),
      ];
    }
    case 'eddy':
      return [
        measurement('سعة المصمتة', number(data.solidAmplitude * 180 / Math.PI), '°'),
        measurement('سعة المشقوقة', number(data.slottedAmplitude * 180 / Math.PI), '°'),
        measurement('المجال', data.field ? 'موجود' : 'متوقف'),
      ];
    case 'self':
      return [
        measurement('جهد البطارية', 9, 'V'),
        measurement('عتبة النيون', 80, 'V'),
        measurement('مصباح النيون', data.flash > 0.10 ? 'وميض' : 'منطفئ'),
      ];
    case 'ac':
      return [
        measurement(data.inductive ? 'رادة الحث Xₗ' : 'رادة السعة X꜀', number(data.reactance, 2), 'Ω'),
        measurement('التيار الفعّال', number(data.current * 1000, 2), 'mA'),
        data.core ? measurement('معامل الحث L', number(data.inductance, 3), 'H')
          : data.variableC ? measurement('السعة C', number(data.capacitance), 'µF')
            : measurement('فرق الجهد الفعّال', data.voltage, 'V'),
      ];
    case 'waves':
      return [
        measurement('فرق الطور', data.phase, '°'),
        measurement('السعة المحصّلة', number(data.amplitude, 2), 'mm'),
        measurement('عند نقطة القياس', !data.on ? 'سكون' : data.phase === 180 ? 'إتلافي' : data.phase === 0 ? 'بنّاء' : 'جزئي'),
      ];
    case 'polar':
      return [
        measurement('زاوية الدوران', data.angle, '°'),
        measurement('الشدة بعد الأولى', 50, '%'),
        measurement('الشدة عند الكاشف', number(data.intensity * 100, 1), '%'),
      ];
    case 'slits':
      return [
        measurement('الطول الموجي', data.wavelength, 'nm'),
        measurement(data.young ? 'المسافة بين الشقين' : 'عرض الشق', number(data.slit, 2), 'mm'),
        measurement(data.young ? 'تباعد الأهداب' : 'عرض الهدب المركزي', data.stage < 3 ? '—' : number(data.spacing * (data.young ? 1 : 2), 2), 'mm'),
      ];
    case 'photo':
      return [
        measurement('تيار الخلية', number(data.current, 2), 'µA'),
        measurement('جهد الجامع', number(data.voltage), 'V'),
        measurement('حالة الخلية', !data.light ? 'ظلام' : !data.emitting ? 'دون العتبة' : data.current >= 12 ? 'إشباع' : 'انبعاث'),
      ];
    case 'spectrum':
      return [
        measurement('الطيف', data.continuous ? 'مستمر' : 'خطي'),
        measurement('زاوية السقوط', data.angle, '°'),
        measurement('وضوح الإسقاط', number(data.clarity * 100, 0), '%'),
      ];
  }
}

export function wavelengthColor(wavelength) {
  const stops = [[400, '#9361ff'], [445, '#6580ff'], [485, '#48dbff'], [515, '#62ff9a'], [570, '#fff37b'], [605, '#ffa347'], [685, '#ff5373'], [720, '#ee335c']];
  const index = stops.findIndex(stop => stop[0] >= wavelength);
  if (index <= 0) return index === 0 ? stops[0][1] : stops.at(-1)[1];
  const [low, first] = stops[index - 1];
  const [high, second] = stops[index];
  const blend = (wavelength - low) / (high - low);
  const start = Number.parseInt(first.slice(1), 16);
  const end = Number.parseInt(second.slice(1), 16);
  const channels = [16, 8, 0].map(shift => Math.round(mix((start >> shift) & 255, (end >> shift) & 255, blend)));
  return '#' + channels.map(channel => channel.toString(16).padStart(2, '0')).join('');
}
