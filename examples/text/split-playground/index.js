import {
  animate,
  stagger,
  splitText,
  utils,
} from 'animejs';

// Edit these in the editor. wrap: 'false', 'clip' or 'visible'. clone: 'false', 'top', 'right', 'bottom' or 'left'.
// animate: a duration, 0 for no animation. staggerFrom: 'first', 'last', 'center' or 'random'.
const lines = {};
const words = {};
const chars = {};
const config = {};
utils.set(lines, { id: 'Split lines', enabled: 0, wrap: 'false', clone: 'false', animate: 0, stagger: 10, staggerFrom: 'first' });
utils.set(words, { id: 'Split words', enabled: 1, wrap: 'false', clone: 'false', animate: 0, stagger: 10, staggerFrom: 'first' });
utils.set(chars, { id: 'Split chars', enabled: 0, wrap: 'false', clone: 'false', animate: 0, stagger: 10, staggerFrom: 'first' });
utils.set(config, { id: 'Split config', split: 1, includeSpaces: 0, accessible: 1, debug: 1 });

let split;

const animateSplit = (targets, opts) => {
  const dir = opts.clone;
  return animate(targets, {
    x: dir === 'left' ? '100%' : dir === 'right' ? '-100%' : 0,
    y: dir === 'top' ? '100%' : dir === 'bottom' ? '-100%' : !dir ? '-100%' : 0,
    loop: true,
    alternate: true,
    duration: opts.duration,
    delay: stagger(opts.stagger, { from: opts.staggerFrom }),
  });
};

const buildTypeOptions = (group) => {
  if (!group.enabled) return false;
  const wrap = group.wrap;
  const clone = group.clone;
  return {
    wrap: wrap === 'false' ? false : wrap,
    clone: clone === 'false' ? false : clone,
  };
};

const buildAnimOptions = (group) => {
  if (!group.enabled || !group.animate) return false;
  return {
    duration: group.animate,
    stagger: group.stagger,
    staggerFrom: group.staggerFrom,
    clone: group.clone === 'false' ? false : group.clone,
  };
};

const apply = () => {
  if (split) split.revert();
  if (!config.split) return;
  const params = {
    lines: buildTypeOptions(lines),
    words: buildTypeOptions(words),
    chars: buildTypeOptions(chars),
    includeSpaces: config.includeSpaces,
    accessible: config.accessible,
    debug: config.debug,
  };
  split = splitText('article', params);
  const linesAnim = buildAnimOptions(lines);
  const wordsAnim = buildAnimOptions(words);
  const charsAnim = buildAnimOptions(chars);
  if (linesAnim) split.addEffect(self => self.lines.length && animateSplit(self.lines, linesAnim));
  if (wordsAnim) split.addEffect(self => self.words.length && animateSplit(self.words, wordsAnim));
  if (charsAnim) split.addEffect(self => self.chars.length && animateSplit(self.chars, charsAnim));
};

document.fonts.ready.then(() => {
  document.body.classList.add('is-ready');
  apply();
  const serialize = () => JSON.stringify([lines, words, chars, config]);
  let lastKey = serialize();
  function tick() {
    const key = serialize();
    if (key !== lastKey) {
      lastKey = key;
      apply();
    }
    requestAnimationFrame(tick);
  }
  tick();
});
