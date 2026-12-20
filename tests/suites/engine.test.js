import {
  expect,
  withManualLoop,
} from '../utils.js';

import {
  animate,
  engine,
  utils,
} from '../../dist/modules/index.js';

// A broken scheduler must reject before Mocha times out, so each test can still clean up.
/** @param {import('../../dist/modules/index.js').JSAnimation} animation */
async function waitForCompletion(animation) {
  let timeout;
  try {
    await Promise.race([
      animation.then(),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Animation did not complete')), 1000); }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

// Shadow document.hidden and send visibilitychange, the tab stays visible so the host frames continue.
/** @param {Boolean} hidden */
function setDocumentHidden(hidden) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

suite('Engine', () => {

  test('Initial offset position should be properly calculated on cold start', () => {
    engine.pause();
    const { _lastTickTime, _startTime, _deltaTime } = engine;
    const timeBeforeStart = performance.now();
    // The last frame of the engine was 1 second before the start of the animation.
    engine._startTime = engine._lastTickTime = timeBeforeStart - 1000;
    /** @type {import('../../dist/modules/index.js').JSAnimation} */
    let animation2;
    try {
      const animation1 = animate('#target-id', {
        x: 100,
        duration: 20,
        onComplete: () => animation2 = animate('#target-id', { x: 100, duration: 20 }),
      });
      const timeAfterStart = performance.now();
      // The offset is the time of the start, 0 is the time of the last frame.
      expect(animation1._offset).to.be.within(1000, 1000 + timeAfterStart - timeBeforeStart);
      // The frame completes the first animation, the second one starts at the time of this frame.
      engine.update(animation1._startTime + 50);
      expect(animation1._offset).to.be.below(animation2._offset);
      animation2.cancel();
    } finally {
      Object.assign(engine, { _lastTickTime, _startTime, _deltaTime });
      engine.resume();
    }
  });

  test('Set useDefaultMainLoop to false should prevent animations from running', async () => {
    engine.pause();
    const defaultLoop = engine.useDefaultMainLoop;
    engine.useDefaultMainLoop = false;
    let renders = 0;
    const animation = animate('#target-id', { x: 100, duration: 50, onRender: () => renders++ });
    try {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      expect(animation.began).to.equal(false);
      expect(animation.currentTime).to.equal(0);
      expect(renders).to.equal(0);
    } finally {
      animation.cancel();
      engine.useDefaultMainLoop = defaultLoop;
      engine.resume();
    }
  });

  test('Manually tick the engine with an external loop', async () => {
    engine.pause();
    const defaultLoop = engine.useDefaultMainLoop;
    engine.useDefaultMainLoop = false;
    let raf = 0;
    let renders = 0;
    const animation = animate('#target-id', { translateX: 100, duration: 50, onRender: () => renders++ });
    function customLoop() {
      raf = requestAnimationFrame(customLoop);
      engine.update();
    }
    try {
      customLoop();
      await waitForCompletion(animation);
      expect(animation.began).to.equal(true);
      expect(animation.completed).to.equal(true);
      expect(animation.currentTime).to.equal(50);
      expect(/** @type {HTMLElement} */(document.querySelector('#target-id')).style.transform).to.equal('translateX(100px)');
      // Exact per-frame counts are checked with controlled time in engine-scheduler.test.mjs.
      expect(renders).to.be.above(0);
    } finally {
      cancelAnimationFrame(raf);
      animation.cancel();
      engine.useDefaultMainLoop = defaultLoop;
      engine.resume();
    }
  });

  test('Pause and resume the engine', async () => {
    let renders = 0;
    const animation = animate('#target-id', { translateX: 100, duration: 50, onRender: () => renders++ });
    try {
      engine.pause();
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      expect(animation.began).to.equal(false);
      expect(animation.completed).to.equal(false);
      expect(animation.currentTime).to.equal(0);
      expect(renders).to.equal(0);
      engine.resume();
      await waitForCompletion(animation);
      expect(animation.began).to.equal(true);
      expect(animation.completed).to.equal(true);
      expect(animation.currentTime).to.equal(50);
      expect(/** @type {HTMLElement} */(document.querySelector('#target-id')).style.transform).to.equal('translateX(100px)');
      expect(renders).to.be.above(0);
    } finally {
      animation.cancel();
      engine.resume();
    }
  });

  test('Holds an animation created in a hidden document at its beginning until the document shows', async () => {
    let renders = 0;
    setDocumentHidden(true);
    const animation = animate('#target-id', { translateX: 100, duration: 1000, onRender: () => renders++ });
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      expect(engine.paused).to.equal(true);
      expect(renders).to.equal(0);
      setDocumentHidden(false);
      expect(engine.paused).to.equal(false);
      // A host frame that starts before the show, and the next one when it starts less than half an engine frame after the show, do not update the animation.
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      expect(renders).to.be.above(0);
      expect(animation.currentTime).to.be.below(300);
    } finally {
      animation.cancel();
      Reflect.deleteProperty(document, 'hidden');
      engine.resume();
    }
  });

  test('Keeps the engine running in a hidden document when pauseOnDocumentHidden is false', async () => {
    engine.pauseOnDocumentHidden = false;
    setDocumentHidden(true);
    const animation = animate('#target-id', { translateX: 100, duration: 50 });
    try {
      await waitForCompletion(animation);
      expect(engine.paused).to.equal(false);
      expect(animation.completed).to.equal(true);
    } finally {
      animation.cancel();
      Reflect.deleteProperty(document, 'hidden');
      engine.pauseOnDocumentHidden = true;
    }
  });

  test('Default precision should be 4', () => {

    const [ $target ] = utils.$('#target-id');

    const initialTransformString = 'translateX(0.12345px) scale(0.12345)';

    $target.style.transform = initialTransformString;

    const animation = animate($target, {
      x: 2.12345,
      scale: 2.12345,
      ease: 'linear',
      autoplay: false,
      duration: 500,
    });

    expect($target.style.transform).to.equal(initialTransformString);
    animation.seek(250);
    expect($target.style.transform).to.equal('translateX(1.1235px) scale(1.1235)');
    animation.seek(500);
    expect($target.style.transform).to.equal('translateX(2.12345px) scale(2.12345)');

  });

  test('Changing precision should affect only animated values', () => {

    const defaultPrecision = engine.precision;

    engine.precision = 1;

    try {

      const [ $target ] = utils.$('#target-id');

      const initialTransformString = 'translateX(0.12345px) scale(0.12345)';

      $target.style.transform = initialTransformString;

      const animation = animate($target, {
        x: 2.12345,
        scale: 2.12345,
        ease: 'linear',
        autoplay: false,
        duration: 500,
      });

      expect($target.style.transform).to.equal(initialTransformString);
      animation.seek(250);
      expect($target.style.transform).to.equal('translateX(1.1px) scale(1.1)');
      animation.seek(500);
      expect($target.style.transform).to.equal('translateX(2.12345px) scale(2.12345)');

    } finally {
      engine.precision = defaultPrecision;
    }

  });

  test('Changing the time unit should affect duration values', () => {

    const defaultUnit = engine.timeUnit;
    const defaultDuration = /** @type {Number}  */(engine.defaults.duration);

    engine.timeUnit = 's';

    try {

      expect(engine.defaults.duration).to.equal(defaultDuration * .001);

      withManualLoop(frame => {
        const animation = animate('#target-id', {
          x: 100,
          ease: 'linear',
          duration: .75,
        });
        frame(animation, 150);
        // 150 ms of the .75 second, a duration in ms ends before this frame.
        expect(animation.currentTime).to.equal(.15);
        expect(utils.get('#target-id', 'x', false)).to.equal(20);
        animation.cancel();
      });

    } finally {
      engine.timeUnit = defaultUnit;
    }

  });

  test('Throws a TypeError on assignment to the deltaTime of the engine', () => {
    const deltaTime = engine.deltaTime;
    // @ts-expect-error - deltaTime is read only
    expect(() => { engine.deltaTime = 16; }).to.throw(TypeError);
    expect(engine.deltaTime).to.equal(deltaTime);
    // @ts-expect-error - computeDeltaTime is removed
    expect(engine.computeDeltaTime).to.equal(undefined);
  });

});
