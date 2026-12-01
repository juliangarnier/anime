import {
  animate,
  createTimeline,
  createTimer,
  stagger,
  splitText,
  utils,
} from 'animejs';

// Edit split and debug in the editor, 1 or 0. A click tidies the words up.
const settings = {};
utils.set(settings, { id: 'Split effects settings', split: 1, debug: 0 });

const coords = [];

let split;
let isSplit = 0;
let debug = 0;

const splitAndAnimate = () => {
  split = splitText('p', {
    lines: true,
    debug: settings.debug,
  });

  split.addEffect(split => {
    return createTimeline({
      id: 'Split effects lines timeline',
      defaults: {
        alternate: true,
        loop: true,
        loopDelay: 75,
        duration: 1500,
        ease: 'inOutQuad',
      },
    })
    .add(split.lines, {
      id: 'Split effects lines float',
      color: { from: 'var(--sega-1)' },
      y: -10,
      scale: 1.1,
    }, stagger(100, { start: 0 }))
    .add(split.words, {
      id: 'Split effects words pulse',
      scale: [.98, 1.04],
    }, stagger(100, { use: 'data-line', start: 0 }))
    .init()
  });

  split.addEffect(split => {
    split.words.forEach(($el, i) => {
      const c = coords[i];
      if (c) utils.set($el, { x: c.x, y: c.y });
      $el.addEventListener('pointerenter', () => {
        animate($el, {
          x: utils.random(-50, 50),
          y: utils.random(-50, 50),
        })
      });
    });
    return () => {
      split.words.forEach((w, i) => coords[i] = { x: utils.get(w, 'x'), y: utils.get(w, 'y') });
    }
  });
};

const revert = () => {
  if (!split) return;
  split.revert();
  coords.length = 0;
};

const reorder = () => {
  if (!split) return;
  animate(split.words, { id: 'Split effects words reorder', x: 0, y: 0, ease: 'inOutExpo' });
};

addEventListener('click', reorder);

createTimer({
  id: 'Split effects settings watcher',
  onUpdate: () => {
    if (debug !== settings.debug) {
      debug = settings.debug;
      if (split) {
        split.debug = settings.debug;
        split.refresh();
      }
    }
    if (isSplit !== settings.split) {
      isSplit = settings.split;
      isSplit ? splitAndAnimate() : revert();
    }
  },
});
