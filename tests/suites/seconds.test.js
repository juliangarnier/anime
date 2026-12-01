import {
  expect,
  getChildAtIndex,
} from '../utils.js';

import {
  minValue,
} from '../../dist/modules/core/consts.js';

import {
  animate,
  createAnimatable,
  createDraggable,
  createLayout,
  createTimeline,
  createTimer,
  engine,
  onScroll,
  scrambleText,
  spring,
  stagger,
  utils,
  waapi,
} from '../../dist/modules/index.js';


suite('Seconds', () => {

  test('Calls added to a 0 duration timeline with a delay should not fire before the end of the delay duration', resolve => {

    engine.timeUnit = 's';

    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;

    const tl = createTimeline({
      delay: 1,
      loop: 1,
      autoplay: false,
      // onUpdate: self => console.log(self.id, self._currentTime),
      onComplete: self => {
        // Each call fires once per loop.
        expect(timer1Log).to.equal(2);
        expect(timer2Log).to.equal(2);
        expect(timer3Log).to.equal(2);
        engine.timeUnit = 'ms';
        resolve();
      }
    })
    .call(() => { timer1Log += 1; }, 0)
    .call(() => { timer2Log += 1; }, 0)
    .call(() => { timer3Log += 1; }, 0)
    .init();

    tl.seek(-.1);

    expect(timer1Log).to.equal(0);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);

    tl.play();

  });

  test('Timers offset time should be properly scaled when not controlled by a Timeline', resolve => {
    // Wait for an engine frame so the engine time is above 0.
    utils.sync(() => {
      engine.timeUnit = 's';
      // The offset stays in engine milliseconds, the time unit applies to the parameters only.
      const timer1 = createTimer({ duration: .05, autoplay: false, });
      const elapsed1 = engine._lastTickTime - engine._startTime;
      const timer2 = createTimer({ duration: .05, delay: .01, autoplay: false, });
      const elapsed2 = engine._lastTickTime - engine._startTime;
      engine.timeUnit = 'ms';
      expect(elapsed1).to.be.above(0);
      expect(timer1._offset).to.equal(elapsed1);
      expect(timer2._offset).to.equal(elapsed2);
      resolve();
    });
  });

  test('Stretch a looped timer', () => {
    engine.timeUnit = 's';
    const timer1 = createTimer({
      duration: .1,
      autoplay: false,
      loop: 0,
    });
    expect(timer1.duration).to.equal(.1);
    for (let i = 1, l = 9999; i < l; i++) {
      const newTime = +(i * .1).toFixed(1);
      timer1.stretch(newTime);
      expect(timer1.duration).to.equal(newTime);
      expect(timer1.iterationDuration).to.equal(newTime);
    }
    timer1.stretch(0);
    expect(timer1.duration).to.equal(minValue / 1000);
    expect(timer1.iterationDuration).to.equal(minValue / 1000);
    engine.timeUnit = 'ms';
  });

  test('Stretch a looped timer', () => {
    engine.timeUnit = 's';
    const timer1 = createTimer({
      duration: .1,
      autoplay: false,
      loop: 3,
    });
    expect(timer1.duration).to.equal(.1 * 4);
    for (let i = 1, l = 9999; i < l; i++) {
      const newTime = +(i * .1).toFixed(1);
      timer1.stretch(newTime);
      expect(timer1.duration).to.equal(newTime);
      expect(timer1.iterationDuration).to.equal(newTime / timer1.iterationCount);
    }
    timer1.stretch(0);
    expect(timer1.duration).to.equal(minValue / 1000);
    expect(timer1.iterationDuration).to.equal(minValue / 4 / 1000);
    engine.timeUnit = 'ms';
  });

  test('Stretch an animation', () => {

    engine.timeUnit = 's';

    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      width: [{to: 100, duration: .1}, {to: 200, duration: .2}],
      duration: .1,
      ease: 'linear',
      autoplay: false
    });

    expect(animation1.duration).to.equal(.3);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(100);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(200);
    animation1.stretch(.6);
    expect(animation1.duration).to.equal(.6);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(200);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(400);
    animation1.stretch(.03);
    expect(animation1.duration).to.equal(.03);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(10);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(20);
    animation1.stretch(0);
    expect(animation1.duration).to.equal(minValue / 1000);
    animation1.stretch(.03);
    expect(animation1.duration).to.equal(.03);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(10);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(20);
    animation1.seek(.01);
    expect($target.style.width).to.equal('100px');
    animation1.seek(.02);
    expect($target.style.width).to.equal('150px');

    engine.timeUnit = 'ms';

  });

  test('A looped animation ends on its last iteration when its total duration rounds down', () => {
    engine.timeUnit = 's';
    let completes = 0;
    const target = { x: 0 };
    // .7 * 3 gives 2.0999999999999996, which divides by .7 to 2.9999999999999996.
    const animation = animate(target, { x: 100, duration: .7, loop: 2, alternate: true, ease: 'linear', autoplay: false, onComplete: () => completes++ });
    animation.seek(animation.duration);
    engine.timeUnit = 'ms';
    expect(target.x).to.equal(100);
    expect(animation.currentIteration).to.equal(2);
    expect(animation.completed).to.equal(true);
    expect(completes).to.equal(1);
  });

  test('Completes a looped animation on a seek to its written total duration', () => {
    engine.timeUnit = 's';
    let completes = 0;
    const target = { x: 0 };
    // .1 * 3 gives 0.30000000000000004, so a seek to .3 stopped before the end.
    const animation = animate(target, { x: 100, duration: .1, loop: 2, ease: 'linear', autoplay: false, onComplete: () => completes++ });
    animation.seek(.3);
    const duration = animation.duration;
    engine.timeUnit = 'ms';
    expect(duration).to.equal(.3);
    expect(target.x).to.equal(100);
    expect(animation.completed).to.equal(true);
    expect(completes).to.equal(1);
  });

  test('Completes a timer with a delay on a seek to its duration', () => {
    engine.timeUnit = 's';
    let completes = 0;
    // .001 + .01 - .01 gave 0.0009999999999999992, so the seek stopped before the end.
    const timer = createTimer({ duration: .001, delay: .01, autoplay: false, onComplete: () => completes++ });
    timer.seek(timer.duration);
    engine.timeUnit = 'ms';
    expect(timer.completed).to.equal(true);
    expect(completes).to.equal(1);
  });

  test('Starts the last iteration on a seek to its start time', () => {
    engine.timeUnit = 's';
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: .1, loop: 3, ease: 'linear', autoplay: false });
    animation.seek(.3);
    engine.timeUnit = 'ms';
    expect(animation.currentIteration).to.equal(3);
    expect(target.x).to.equal(0);
  });

  test('Seeks to the same time as the same seek in milliseconds', () => {
    const seekTo = (unit, time) => {
      engine.timeUnit = unit;
      const target = { x: 0 };
      const animation = animate(target, { x: [0, 10000], duration: unit === 's' ? 10 : 10000, ease: 'linear', autoplay: false });
      animation.seek(time);
      const state = [target.x, animation.currentTime];
      engine.timeUnit = 'ms';
      return state;
    };
    // A product by 1000 gives 1004.9999999999999 for 1.005 and 8074.999999999999 for 8.075.
    expect(seekTo('s', 1)).to.deep.equal([seekTo('ms', 1000)[0], 1]);
    expect(seekTo('s', .3)).to.deep.equal([seekTo('ms', 300)[0], .3]);
    expect(seekTo('s', 1.005)).to.deep.equal([seekTo('ms', 1005)[0], 1.005]);
    expect(seekTo('s', 8.075)).to.deep.equal([seekTo('ms', 8075)[0], 8.075]);
  });

  test('Completes a stretched looped animation and calls onComplete once', () => {
    engine.timeUnit = 's';
    let completes = 0;
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: .7, loop: 2, loopDelay: .1, ease: 'linear', autoplay: false, onComplete: () => completes++ });
    animation.stretch(1.23);
    animation.complete();
    engine.timeUnit = 'ms';
    expect(animation.completed).to.equal(true);
    expect(completes).to.equal(1);
    expect(target.x).to.equal(100);
  });

  test('Keeps the loops of a stretched looped animation at their exact times', () => {
    engine.timeUnit = 's';
    let completes = 0;
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: .7, loop: 2, loopDelay: .2, ease: 'linear', autoplay: false, onComplete: () => completes++ });
    // Loops of 313.6 ms and loop delays of 89.6 ms give a period of 403.20000000000005, the seeks to 403.2 and 806.4 divide by it to just below 1 and 2.
    animation.stretch(1.12);
    const loopStarts = [.4032, .8064].map(time => {
      animation.seek(time);
      return [animation.currentIteration, target.x];
    });
    animation.complete();
    // A scale of the iteration on each stretch gave 0.6999999993 after a stretch to .01 and back.
    const iterationDuration = animate({ x: 0 }, { x: 100, duration: .7, loop: 2, autoplay: false }).stretch(.01).stretch(2.1).iterationDuration;
    engine.timeUnit = 'ms';
    expect(loopStarts).to.deep.equal([[1, 0], [2, 0]]);
    expect(animation.completed).to.equal(true);
    expect(completes).to.equal(1);
    expect(target.x).to.equal(100);
    expect(iterationDuration).to.equal(.7);
  });

  test('Reads the default spring duration in the time unit', () => {
    engine.timeUnit = 's';
    const duration = spring({ bounce: .5 }).duration;
    engine.timeUnit = 'ms';
    expect(duration).to.equal(.628);
  });

  test('Converts the duration and delay of a WAAPI object value once', () => {
    engine.timeUnit = 's';
    const animation = waapi.animate('#target-id', { opacity: { to: 0 }, duration: .5, delay: .1, autoplay: false });
    engine.timeUnit = 'ms';
    const timing = animation.animations[0].effect.getTiming();
    animation.cancel();
    expect(timing.duration).to.equal(500);
    expect(timing.delay).to.equal(100);
  });

  test('Reads the engine deltaTime in the time unit', () => {
    const deltaTime = engine._deltaTime;
    // One 16 ms frame with a known time, two engine frames in the same millisecond read 0.
    engine._deltaTime = 16;
    const msDeltaTime = engine.deltaTime;
    engine.timeUnit = 's';
    const sDeltaTime = engine.deltaTime;
    engine.timeUnit = 'ms';
    engine._deltaTime = deltaTime;
    expect(msDeltaTime).to.equal(16);
    expect(sDeltaTime).to.equal(.016);
  });

  test('Reads and writes WAAPI times in the time unit like the same animation in milliseconds', () => {
    /** @param {'ms'|'s'} unit */
    const run = unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      const animation = waapi.animate('#target-id', { opacity: [1, 0], duration: 500 / k, ease: 'linear', autoplay: false });
      const states = [animation.duration * k];
      animation.seek(250 / k);
      states.push(animation.currentTime * k, animation.progress);
      animation.progress = .8;
      states.push(animation.currentTime * k);
      animation.complete();
      states.push(animation.currentTime * k, animation.progress);
      animation.cancel();
      engine.timeUnit = 'ms';
      return states;
    };
    const ms = run('ms');
    expect(ms).to.deep.equal([500, 250, .5, 400, 500, 1]);
    expect(run('s')).to.deep.equal(ms);
  });

  test('Plays a layout transition without a duration for 350 milliseconds', () => {
    const $root = document.createElement('div');
    $root.style.width = '100px';
    $root.style.height = '100px';
    document.body.appendChild($root);
    const durations = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const layout = createLayout($root);
      const transition = layout.update(() => { $root.style.width = $root.style.width === '100px' ? '200px' : '100px'; }, { autoplay: false });
      const duration = transition.duration * (unit === 's' ? 1000 : 1);
      layout.revert();
      engine.timeUnit = 'ms';
      return duration;
    });
    $root.remove();
    expect(durations).to.deep.equal([350, 350]);
  });

  test('Reads the settling duration of a spring in the time unit', () => {
    const settlingDurations = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const easing = spring({ bounce: .5, duration: unit === 's' ? .628 : 628 });
      const k = unit === 's' ? 1000 : 1;
      const values = [easing.settlingDuration * k, easing.minSettlingDuration * k, easing.duration * k];
      engine.timeUnit = 'ms';
      return values;
    });
    expect(settlingDurations[1]).to.deep.equal(settlingDurations[0]);
  });

  test('Syncs an animation, a WAAPI animation and a native animation for their real length', () => {
    engine.timeUnit = 's';
    const [ $target ] = utils.$('#target-id');
    const animation = animate({ x: 0 }, { x: 100, duration: .5, ease: 'linear', autoplay: false });
    const waapiAnimation = waapi.animate($target, { opacity: [1, 0], duration: .5, ease: 'linear', autoplay: false });
    const nativeAnimation = $target.animate([{ opacity: 1 }, { opacity: 0 }], 500);
    const timelines = [animation, waapiAnimation, nativeAnimation].map(child => createTimeline({ autoplay: false }).sync(child));
    timelines.forEach(timeline => timeline.seek(.25));
    const state = [...timelines.map(timeline => timeline.duration), animation.currentTime, waapiAnimation.currentTime, nativeAnimation.currentTime];
    engine.timeUnit = 'ms';
    waapiAnimation.cancel();
    nativeAnimation.cancel();
    // The native animation timeline lasted 500 seconds.
    expect(state).to.deep.equal([.5, .5, .5, .25, .25, 250]);
  });

  /**
   * Runs a scenario in ms and in s, with every time divided by 1000 in s, and returns both results.
   * @param {(t: (ms: Number) => Number, read: (time: Number) => Number) => Array<Number|Boolean|String>} scenario
   */
  const inBothUnits = scenario => /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
    engine.timeUnit = unit;
    const k = unit === 's' ? 1000 : 1;
    try {
      return scenario(ms => ms / k, time => Math.round(time * k * 1e6) / 1e6);
    } finally {
      engine.timeUnit = 'ms';
    }
  });

  /** @param {(t: (ms: Number) => Number, read: (time: Number) => Number) => Array<Number|Boolean|String>} scenario */
  const expectSameInBothUnits = scenario => {
    const [ms, s] = inBothUnits(scenario);
    expect(s).to.deep.equal(ms);
  };

  test('Gives the same animation times and values in both units', () => expectSameInBothUnits((t, read) => {
    const target = { x: 0, y: 0 };
    const animation = animate(target, {
      x: [{ to: 100, duration: t(200), delay: t(50) }, { to: 50, duration: t(100) }],
      y: { to: 100, duration: () => t(300), delay: () => t(25) },
      loop: 2, loopDelay: t(70), ease: 'linear', autoplay: false,
    });
    const states = [read(animation.duration), read(animation.iterationDuration)];
    [0, 120, 349, 350, 400, 760, 1110].forEach(ms => {
      animation.seek(t(ms));
      states.push(target.x, target.y, read(animation.currentTime), read(animation.iterationCurrentTime), animation.progress, animation.currentIteration);
    });
    animation.currentTime = t(500);
    states.push(target.x, read(animation.currentTime));
    animation.iterationCurrentTime = t(100);
    states.push(target.x, read(animation.currentTime));
    animation.progress = .5;
    states.push(target.x, read(animation.currentTime));
    animation.currentIteration = 2;
    states.push(target.x, read(animation.currentTime));
    animation.stretch(t(2000));
    animation.seek(t(1000));
    states.push(read(animation.duration), read(animation.iterationDuration), target.x, target.y);
    return states;
  }));

  test('Gives the same percent keyframe and stagger times in both units', () => expectSameInBothUnits((t, read) => {
    const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
    const keyframed = animate(targets[0], { keyframes: { '0%': { x: 0 }, '25%': { x: 100 }, '100%': { x: 0 } }, duration: t(400), ease: 'linear', autoplay: false });
    const staggered = animate(targets, { x: 100, duration: t(100), delay: stagger(t(50), { start: t(20) }), ease: 'linear', autoplay: false });
    const ranged = animate(targets, { x: 200, duration: t(100), delay: stagger([t(100), t(300)]), ease: 'linear', autoplay: false });
    const states = [read(keyframed.duration), read(staggered.duration), read(ranged.duration)];
    [50, 100, 175].forEach(ms => {
      keyframed.seek(t(ms));
      states.push(targets[0].x);
    });
    return states;
  }));

  test('Gives the same timeline positions, labels and children times in both units', () => expectSameInBothUnits((t, read) => {
    const targets = [{ x: 0 }, { x: 0 }, { x: 0 }, { x: 0 }];
    let calls = 0;
    const child = createTimeline({ autoplay: false }).add(targets[3], { x: 100, duration: t(100), ease: 'linear' });
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear', duration: t(100) } })
    .add(targets[0], { x: 100 }, t(50))
    .label('A', '+=' + t(20))
    .add(targets[1], { x: 100, playbackRate: 2 }, 'A')
    .add(targets[2], { x: 100 }, 'A+=' + t(30))
    .add(targets[0], { x: 0 }, '<')
    .add(targets[1], { x: 0 }, '<<+=' + t(10))
    .add(targets[2], { x: 0 }, '-=' + t(40))
    .label('B', 'A*=2')
    .call(() => calls++, 'B')
    .set(targets[3], { x: 50 }, t(10))
    .sync(child, 'B')
    .add(targets, { x: 10 }, stagger(t(10), { start: 'B' }));
    const states = [read(timeline.duration), read(timeline.labels.A), read(timeline.labels.B)];
    [0, 60, 125, 200, 260, 330, 400, 520].forEach(ms => {
      timeline.seek(t(ms));
      states.push(...targets.map(target => target.x), calls, read(timeline.currentTime));
    });
    timeline.stretch(t(1000));
    timeline.seek(t(500));
    states.push(read(timeline.duration), read(timeline.labels.B), ...targets.map(target => target.x));
    return states;
  }));

  test('Gives the same times of springs, scrambleText, animatables and timers in both units', () => expectSameInBothUnits((t, read) => {
    const [ $target ] = utils.$('#target-id');
    const easing = spring({ bounce: .3, duration: t(400) });
    const sprung = animate({ x: 0 }, { x: 100, ease: easing, autoplay: false });
    const states = [read(easing.duration), read(easing.settlingDuration), read(easing.minSettlingDuration), read(sprung.duration)];
    easing.stretch(t(1000));
    states.push(read(easing.settlingDuration));
    $target.textContent = 'abcdef';
    const scrambled = animate($target, { innerHTML: scrambleText({ duration: t(300), revealDelay: t(100), settleDuration: t(50), delay: t(20) }), autoplay: false });
    const scrambledDefault = animate($target, { innerHTML: scrambleText(), autoplay: false });
    states.push(read(scrambled.duration), read(scrambledDefault.duration));
    scrambled.revert();
    scrambledDefault.revert();
    const animatable = createAnimatable({ x: 0 }, { x: t(200) });
    states.push(read(animatable.animations.x.duration));
    animatable.x(100, t(500));
    states.push(read(animatable.animations.x.duration));
    animatable.revert();
    const synced = utils.sync();
    states.push(read(synced.duration));
    synced.cancel();
    const draggable = createDraggable($target);
    // The overshoot moves the target with a 1 ms animation on each update.
    draggable.overshootTicker.onUpdate(draggable.overshootTicker);
    states.push(read(draggable.resizeTicker.duration), read(Object.values(draggable.animate.animations)[0].duration));
    draggable.revert();
    const observer = onScroll({ target: $target });
    states.push(read(observer.container.resizeTicker.duration), read(observer.container.wakeTicker.duration));
    observer.revert();
    const timer = createTimer({ duration: t(100), delay: t(30), loop: 1, loopDelay: t(10), frameRate: 30, playbackRate: 2, autoplay: false });
    timer.seek(t(150));
    states.push(read(timer.duration), read(timer.currentTime), read(timer.iterationCurrentTime), timer.currentIteration, timer.speed, timer.fps);
    return states;
  }));

  test('Gives stagger values without floating point noise for a property and a delay', () => {
    const results = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
      // .02 + 2 * .05 gave 0.12000000000000001.
      const values = animate(targets, { x: stagger(.05, { start: .02 }), duration: 0, autoplay: false });
      values.seek(values.duration);
      const delayed = animate(targets, { x: 1, duration: 100 / k, delay: stagger(50 / k, { start: 20 / k }), autoplay: false });
      const state = [...targets.map(target => target.x), delayed.duration * k];
      engine.timeUnit = 'ms';
      return state;
    });
    expect(results[0]).to.deep.equal([.02, .07, .12, 200]);
    expect(results[1]).to.deep.equal(results[0]);
  });

  test('Reads the draggable velocities in px per time unit', () => {
    const [ $target ] = utils.$('#target-id');
    const results = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      // A velocity in px per s is 1000 times the velocity in px per ms.
      const rate = unit === 's' ? 1000 : 1;
      const draggable = createDraggable($target, { maxVelocity: 2 * rate });
      draggable.velocityTime -= 100;
      draggable.computeVelocity(1000, 0);
      const clamped = draggable.velocity / rate;
      draggable.revert();
      const defaults = createDraggable($target);
      const maxVelocity = defaults.maxVelocity / rate;
      defaults.velocityTime -= 100;
      defaults.computeVelocity(50, 0);
      const velocity = defaults.velocity / rate;
      defaults.revert();
      engine.timeUnit = 'ms';
      return [clamped, maxVelocity, velocity];
    });
    expect(results[0][0]).to.equal(2);
    expect(results[1][0]).to.equal(2);
    expect(results[0][1]).to.equal(50);
    expect(results[1][1]).to.equal(50);
    expect(results[1][2]).to.be.closeTo(results[0][2], .01);
    expect(results[0][2]).to.be.closeTo(.5, .01);
  });

  test('Reads the scroll velocity in px per time unit', () => {
    const [ $target ] = utils.$('#target-id');
    const velocities = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const observer = onScroll({ target: $target });
      const container = observer.container;
      container.prevScrollY = 0;
      container.scrollY = 32;
      container.prevScrollTime = engine._currentTime - 16;
      container.dataTimer.onUpdate(container.dataTimer);
      const velocity = observer.velocity;
      observer.revert();
      engine.timeUnit = 'ms';
      return velocity;
    });
    // 32 px in 16 ms is 2 px per ms and 2000 px per s.
    expect(velocities).to.deep.equal([2, 2000]);
  });

  test('Smooths the scroll sync by the same amount for the same frame time in both units', resolve => {
    const [ $target ] = utils.$('#target-id');
    const progresses = [];
    const smoothOneFrame = (/** @type {'ms'|'s'} */unit, /** @type {Function} */done) => {
      engine.timeUnit = unit;
      const observer = onScroll({ target: $target, sync: .5 });
      const animation = animate({ x: 0 }, { x: 100, ease: 'linear', autoplay: observer });
      utils.sync(() => {
        observer.offsetStart = 0;
        observer.offsetEnd = 100;
        observer.distance = 100;
        observer.container.scrollY = 50;
        // One 16 ms frame of the engine clock, which counts in ms in both units.
        observer.container.scrollDeltaTime = 16;
        animation.seek(0);
        observer.handleScroll();
        progresses.push(animation.progress);
        observer.revert();
        animation.revert();
        engine.timeUnit = 'ms';
        done();
      });
    };
    smoothOneFrame('ms', () => smoothOneFrame('s', () => {
      // Seconds jumped to the scroll progress of .5 in one frame.
      expect(progresses[1]).to.equal(progresses[0]);
      expect(progresses[0]).to.be.above(0).and.below(.1);
      resolve();
    }));
  });

  test('Gives a stagger after a third of a second the same position in both units', () => {
    const results = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      const target = { x: 0 };
      const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 / 3 / k })
      .add([target], { x: 200, duration: 100 / k }, stagger(10 / k));
      timeline.seek(1000 / 3 / k);
      const state = [getChildAtIndex(timeline, 1)._offset, target.x];
      engine.timeUnit = 'ms';
      return state;
    });
    expect(results[1]).to.deep.equal(results[0]);
    expect(results[0][1]).to.equal(100);
  });

  test('Gives a stagger from a label the same positions in both units', () => {
    const results = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      const timeline = createTimeline({ autoplay: false })
      .label('B', 20 / k)
      .add([{ x: 0 }, { x: 0 }, { x: 0 }], { x: 1, duration: 100 / k }, stagger(50 / k, { start: 'B' }));
      engine.timeUnit = 'ms';
      return [0, 1, 2].map(i => getChildAtIndex(timeline, i)._offset);
    });
    // .02 s plus .1 s gave 120.00000000000001 ms.
    expect(results[1]).to.deep.equal([20, 70, 120]);
    expect(results[0]).to.deep.equal(results[1]);
  });

  test('Adds a child shorter than minValue in ms only, in both units', () => {
    const results = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      const timeline = createTimeline({ autoplay: false })
      .add({ x: 0 }, { x: 1, duration: 1e-5 / k }, 1000 / k);
      engine.timeUnit = 'ms';
      return getChildAtIndex(timeline, 0)._offset;
    });
    // 1e-8 s is 1e-5 ms, more than minValue, the child is no set and starts at its position.
    expect(results).to.deep.equal([1000, 1000]);
  });

  test('Damps by the same amount for the same frame time in both units', () => {
    const values = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      // A 60 fps frame time, engine.deltaTime reads it in the time unit.
      const value = utils.damp(0, 100, 16 / k, .5);
      engine.timeUnit = 'ms';
      return value;
    });
    expect(values[1]).to.equal(values[0]);
  });

  test('Stretches the children of a timeline in ms like the same timeline in milliseconds', () => {
    const results = /** @type {Array<'ms'|'s'>} */(['ms', 's']).map(unit => {
      engine.timeUnit = unit;
      const k = unit === 's' ? 1000 : 1;
      const target = { x: 0 };
      const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add({ x: 0 }, { x: 100, duration: 200 / k, delay: 100 / k })
      .add(target, { x: [{ to: 50, duration: 100 / k }, { to: 80, duration: 300 / k }], loop: 1, loopDelay: 50 / k }, 150 / k);
      timeline.stretch(0);
      timeline.stretch(1300 / k);
      // The seek lands exactly at the start of the second loop of the child.
      timeline.seek(timeline.duration * .6);
      const state = [target.x, getChildAtIndex(timeline, 1).currentIteration];
      engine.timeUnit = 'ms';
      return state;
    });
    // The children took their duration back from the time unit, and seconds showed 80 in the first loop.
    expect(results[1]).to.deep.equal(results[0]);
    expect(results[0]).to.deep.equal([0, 1]);
  });

  test('Reads currentTime and iterationCurrentTime in whole milliseconds', () => {
    engine.timeUnit = 's';
    const timer = createTimer({ duration: 1, autoplay: false });
    timer.seek(.123456789);
    const times = [timer.currentTime, timer.iterationCurrentTime];
    engine.timeUnit = 'ms';
    expect(times).to.deep.equal([.123, .123]);
    const millisecondsTimer = createTimer({ duration: 1000, autoplay: false });
    millisecondsTimer.seek(33.3);
    expect([millisecondsTimer.currentTime, millisecondsTimer.iterationCurrentTime]).to.deep.equal([33, 33]);
  });

  test('Reaches the end value of an animation with a delay on a seek to its duration', () => {
    engine.timeUnit = 's';
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: .001, delay: .01, ease: 'linear', autoplay: false });
    animation.seek(animation.duration);
    engine.timeUnit = 'ms';
    expect(target.x).to.equal(100);
  });

  test('Ends a looped timer and timeline on their last iteration when their total duration rounds down', () => {
    engine.timeUnit = 's';
    let completes = 0;
    const target = { x: 0 };
    const timer = createTimer({ duration: .7, loop: 2, autoplay: false, onComplete: () => completes++ });
    const timeline = createTimeline({ loop: 2, alternate: true, autoplay: false, onComplete: () => completes++ })
    .add(target, { x: 100, duration: .7, ease: 'linear' });
    timer.seek(timer.duration);
    timeline.seek(timeline.duration);
    engine.timeUnit = 'ms';
    expect(timer.currentIteration).to.equal(2);
    expect(timeline.currentIteration).to.equal(2);
    expect(target.x).to.equal(100);
    expect(completes).to.equal(2);
  });

});
