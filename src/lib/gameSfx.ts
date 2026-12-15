export type GameCue =
  | "enabled" | "question" | "correct" | "wrong" | "win" | "lose"
  | "raceStart" | "step" | "move" | "jump" | "land" | "star" | "crash"
  | "launch" | "roll" | "laser" | "rock" | "energy" | "boost" | "shield"
  | "spell" | "combo" | "flame" | "crown" | "roar";

// Share a single noise sample across footsteps, air and impacts in each game.
const samples = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseSample(ctx: BaseAudioContext) {
  let sample = samples.get(ctx);
  if (!sample) {
    sample = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = sample.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    samples.set(ctx, sample);
  }
  return sample;
}

// Schedule layers on the audio clock so frame drops don't split a single effect.
export function playCue(ctx: BaseAudioContext, cue: GameCue, at = ctx.currentTime) {
  function envelope(node: AudioNode, start: number, duration: number, level: number, rise: number) {
    const gain = ctx.createGain();
    const end = start + duration;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + rise);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    node.connect(gain).connect(ctx.destination);
  }

  function tone(from: number, to: number, length: number, level: number, delay = 0, wave: OscillatorType = "sine", rise = .006) {
    const osc = ctx.createOscillator();
    const start = at + delay;
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + length);
    envelope(osc, start, length, level, rise);
    osc.start(start);
    osc.stop(start + length);
  }

  function air(from: number, to: number, length: number, level: number, delay = 0, rise = .012) {
    const source = ctx.createBufferSource();
    source.buffer = noiseSample(ctx);
    const filter = ctx.createBiquadFilter();
    const start = at + delay;
    filter.type = "bandpass";
    filter.Q.value = .75;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    source.connect(filter);
    envelope(filter, start, length, level, rise);
    source.start(start, Math.random() * (1 - length));
    source.stop(start + length);
  }

  function bells(notes: number[], gap: number, delay = 0) {
    notes.forEach((hz, i) => {
      const start = delay + gap * i;
      tone(hz, hz, .5, .105, start);
      tone(hz * 2.01, hz * 2, .22, .026, start);
    });
  }

  switch (cue) {
    case "enabled": bells([784], 0); break;
    case "question": bells([659, 880], .12); break;
    case "correct": bells([784, 988, 1175], .075); break;
    case "wrong": tone(370, 247, .32, .12, 0, "triangle"); tone(247, 185, .4, .1, .12); break;
    case "win": bells([523, 659, 784, 1047, 1568], .115); break;
    case "lose": bells([392, 330, 247, 196], .15); break;
    case "raceStart": bells([392, 392, 784], .16); air(450, 2200, .44, .12, .25, .1); break;
    case "step": air(850, 300, .09, .075); tone(145, 82, .095, .033); break;
    case "move": air(950, 2600, .18, .15, 0, .05); break;
    case "jump": tone(320, 1060, .28, .1, 0, "triangle", .045); air(600, 2300, .26, .1); break;
    case "land": tone(220, 65, .19, .12); air(1200, 380, .17, .18); break;
    case "star": bells([988, 1480], .067); break;
    case "crash": air(2100, 125, .4, .32); tone(180, 45, .46, .2, 0, "triangle"); break;
    case "launch":
    case "boost":
      air(180, 3300, .94, .29, 0, .28);
      tone(63, 250, .98, .17, 0, "triangle", .24);
      tone(168, 1080, .82, .065, .12, "sine", .2);
      if (cue === "boost") bells([659, 988, 1318], .055, .18);
      break;
    case "roll": air(2100, 250, .39, .18, 0, .073); tone(270, 100, .35, .05, 0, "sine", .06); break;
    case "laser": tone(1450, 130, .21, .10, 0, "triangle"); tone(870, 96, .24, .066, .028); break;
    case "rock": air(2000, 200, .29, .27); air(680, 150, .31, .22, .065); tone(140, 40, .4, .16); break;
    case "energy": tone(530, 1060, .15, .08); bells([1320], 0, .06); break;
    case "shield": air(3200, 280, .31, .22); tone(380, 70, .5, .13, 0, "triangle"); tone(310, 90, .46, .07, .06); break;
    case "spell":
    case "combo":
      tone(330, 1320, .22, .1, 0, "sine", .095);
      air(2900, 320, .31, .24, .15);
      tone(190, 55, .41, .19, .15);
      bells(cue === "combo" ? [784, 1175, 1568, 1976] : [659, 988], .075, .19);
      break;
    case "flame":
    case "roar":
      // Offset two low glides under the gust to give the dragon a rough voice.
      tone(107, 47, .95, .13, 0, "sawtooth", .115);
      tone(115, 52, 1.1, .105, .035, "triangle", .14);
      air(360, 130, .93, .42, .04, .13);
      if (cue === "flame") {
        air(440, 2850, .94, .37, .17, .2);
        air(1850, 280, .72, .29, .42, .12);
      } else bells([294, 220, 147], .19, .26);
      break;
    case "crown":
      tone(165, 55, .64, .17, 0, "triangle");
      air(1900, 220, .65, .27);
      bells([392, 523, 659, 784, 1047, 1319, 1568], .105, .12);
      bells([523, 784, 1047], .025, .94);
      break;
  }
}
