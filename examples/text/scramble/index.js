import { animate, createTimer, createTimeline, scrambleText, utils, $ } from 'animejs';

// The hover replay settings, edit them in the editor. from: 'auto', 'left', 'right', 'center' or 'random'.
// chars: a character range or 'lowercase', 'uppercase', 'numbers', 'symbols', 'braille', 'blocks', 'shades'.
// override: 'false' or the characters to start from. sound: 1 or 0.
// utils.set() reads duration, delay, ease and reversed as its own parameters, so these four take a scramble prefix.
const settings = {};
utils.set(settings, {
  id: 'Scramble settings',
  from: 'auto',
  chars: 'a-zA-Z0-9!%#_',
  cursor: '░▒▓█',
  override: 'false',
  perturbation: 0,
  scrambleDuration: 500,
  scrambleDelay: 0,
  scrambleEase: 'linear',
  scrambleReversed: 0,
  revealDelay: 0,
  revealRate: 50,
  settleDuration: 250,
  settleRate: 30,
  sound: 0,
});

const ctx = new AudioContext();
let allowSound = false;
const tickSound = () => {
  if (!settings.sound || !allowSound) return;
  allowSound = false;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(4000 + Math.random() * 400, t);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.035, t + 0.001);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.003);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.003);
}

const sound = createTimer({ id: 'Scramble sound ticker', onUpdate: () => allowSound = true, frameRate: 30 });
const intro = createTimeline({ id: 'Scramble intro timeline', delay: 500 });

$('.scramble').forEach($el => {
  const replay = () => {
    if (settings.sound) ctx.resume();
    animate($el, {
      innerHTML: scrambleText({
        ...settings,
        override: settings.override === 'false' ? false : settings.override,
        duration: settings.scrambleDuration,
        delay: settings.scrambleDelay,
        ease: settings.scrambleEase,
        reversed: settings.scrambleReversed,
        onChange: tickSound,
      }),
    });
  };
  intro.add($el, {
    innerHTML: scrambleText({
      override: '',
      duration: 750,
      settleDuration: 250,
      perturbation: .2,
      cursor: '░▒▓█',
    }),
  }, '-=620');
  $el.addEventListener('pointerenter', replay);
  $el.addEventListener('pointerdown', replay);
});

intro.init();
