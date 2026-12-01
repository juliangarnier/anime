import {
  animate,
  createScope,
  createSpring,
  createTimeline,
  stagger,
  splitText,
  utils,
} from 'animejs';

createScope({
  root: '#horizontal-split',
  defaults: {
    ease: 'outQuad',
    duration: 500,
  }
}).add((scope) => {

  const { root, methods } = scope;

  splitText('h2', {
    chars: {
      class: 'char',
      clone: 'left',
      wrap: 'clip',
    },
  });

  const rotateAnim = createTimeline({
    id: 'Horizontal split hover timeline',
    autoplay: false,
    defaults: { ease: 'inOutQuad', duration: 400, }
  })
  .add('.char > span', { id: 'Horizontal split chars slide', x: '100%' }, stagger(5, { use: 'data-char' }))
  .init()

  scope.add('onEnter', () => animate(rotateAnim, { id: 'Horizontal split hover enter', progress: 1 }));
  scope.add('onLeave', () => animate(rotateAnim, { id: 'Horizontal split hover leave', progress: 0 }));

  root.addEventListener('pointerenter', /** @type {EventListener} */(methods.onEnter));
  root.addEventListener('pointerleave', /** @type {EventListener} */(methods.onLeave));

});

createScope({
  root: '#wavy-text-effect',
  defaults: { ease: 'inOut(3)', duration: 350 },
}).add((scope) => {

  const { root } = scope;

  const params = {
    split: splitText('h2', { chars: true }),
    strength: 0,
  };

  const waveAnim = createTimeline({ id: 'Wavy text timeline' }).add(params.split.chars, {
    id: 'Wavy text letters wave',
    y: [`-50%`, `50%`],
    duration: 500,
    loop: true,
    alternate: true,
    ease: 'inOut(2)',
    autoplay: false,
    modifier: v => v * params.strength,
  }, stagger(50)).init().seek(1000);

  root.addEventListener('pointerenter', () => animate(params, {
    id: 'Wavy text strength in',
    strength: 1,
    onBegin: () => waveAnim.play(),
  }));

  root.addEventListener('pointerleave', () => animate(params, {
    id: 'Wavy text strength out',
    strength: 0,
    onComplete: () => waveAnim.pause(),
  }));

});

createScope({
  root: '#raining-letters',
}).add((scope) => {

  const { root, methods } = scope;

  splitText('h2', {
    chars: {
      class: 'char',
      clone: 'top',
      wrap: 'clip',
    },
  });

  const ease = createSpring({ stiffness: 90, damping: 11 });

  scope.add('onEnter', () => {
    createTimeline({ id: 'Raining letters enter timeline' }).add('.char > span', {
      id: 'Raining letters fall',
      y: '100%',
      composition: 'blend',
      ease,
    }, stagger(10, { use: 'data-char', from: 'random' })).init();
  });

  scope.add('onLeave', () => {
    createTimeline({ id: 'Raining letters leave timeline' }).add('.char > span', {
      id: 'Raining letters rise',
      y: '0%',
      composition: 'blend',
      ease,
    }, stagger(10, { use: 'data-char', from: 'random' })).init();
  });

  root.addEventListener('pointerenter', methods.onEnter);
  root.addEventListener('pointerleave', methods.onLeave);

});

createScope({
  root: '#subtle-highlight',
  defaults: { ease: 'out(3)', duration: 350, composition: 'blend' },
}).add((scope) => {

  const { root, methods } = scope;
  const { chars } = splitText('h2', { chars: true });

  utils.set(chars, { id: 'Subtle highlight chars dim', opacity: .25 });

  scope.add('onEnter', () => createTimeline({ id: 'Subtle highlight enter timeline' }).add(chars, { id: 'Subtle highlight chars glow', opacity: 1, textShadow: '0 0 30px rgba(255,255,255,.9)' }, stagger(12)).init());
  scope.add('onLeave', () => createTimeline({ id: 'Subtle highlight leave timeline' }).add(chars, { id: 'Subtle highlight chars fade', opacity: .25, textShadow: '0 0 0px rgba(255,255,255,0)' }, stagger(12)).init());

  root.addEventListener('pointerenter', methods.onEnter);
  root.addEventListener('pointerleave', methods.onLeave);

});

createScope({
  root: '#words-3d-jp',
  defaults: {
    ease: 'outQuad',
  }
}).add((scope) => {

  const { root, methods } = scope;

  splitText('h2', {
    words: `<span class="word-3d word-{i}">
      <em class="face face-top">{value}</em>
      <em class="face-front">{value}</em>
      <em class="face face-bottom">{value}</em>
      <em class="face face-back">{value}</em>
    </span>`,
  });

  const wordStagger = stagger(50, { use: 'data-word', start: 0 });

  const rotateAnim = createTimeline({
    id: 'Words 3D hover timeline',
    autoplay: false,
    defaults: { ease: 'inOut(2)', duration: 750 }
  })
  .add('.word-3d', { id: 'Words 3D rotate', rotateX: -180 }, wordStagger)
  .add('.word-3d .face-top', { id: 'Words 3D top face fade', opacity: [0, 0, 0] }, wordStagger)
  .add('.word-3d .face-front', { id: 'Words 3D front face fade', opacity: [1, 0, 0] }, wordStagger)
  .add('.word-3d .face-bottom', { id: 'Words 3D bottom face fade', opacity: [0, 1, 0] }, wordStagger)
  .add('.word-3d .face-back', { id: 'Words 3D back face fade', opacity: [0, 0, 1] }, wordStagger)
  .init()

  scope.add('onEnter', () => animate(rotateAnim, { id: 'Words 3D hover enter', progress: 1 }));
  scope.add('onLeave', () => animate(rotateAnim, { id: 'Words 3D hover leave', progress: 0 }));

  root.addEventListener('pointerenter', /** @type {EventListener} */(methods.onEnter));
  root.addEventListener('pointerleave', /** @type {EventListener} */(methods.onLeave));

});

createScope({
  root: '#exploding-characters',
}).add((scope) => {

  const { root, methods } = scope;
  const { chars } = splitText('h2', { chars: true });

  scope.add('onEnter', () => {
    createTimeline({ id: 'Exploding chars enter timeline' }).add(chars, {
      id: 'Exploding chars scatter',
      x: {
        to: () => utils.random(-3, 3) + 'rem',
        duration: () => utils.random(150, 500),
      },
      y: () => utils.random(-5, 5) + 'rem',
      rotate: () => utils.random(-180, 180),
      duration: () => utils.random(200, 750),
      ease: 'outCirc', composition: 'blend',
    }, stagger(5, { from: 'random' })).init();
  });

  scope.add('onLeave', () => {
    createTimeline({ id: 'Exploding chars leave timeline' }).add(chars, {
      id: 'Exploding chars regroup',
      x: { to: 0, delay: 75 },
      y: 0,
      duration: () => utils.random(200, 400),
      rotate: {
        to: 0,
        delay: 150,
        duration: () => utils.random(300, 400),
      },
      ease: 'inOut(2)', composition: 'blend',
    }, stagger(10, { from: 'random' })).init();
  });

  root.addEventListener('pointerenter', methods.onEnter);
  root.addEventListener('pointerleave', methods.onLeave);

});