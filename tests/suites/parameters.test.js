import {
  expect,
  getChildAtIndex,
  getTweenDelay,
  withManualLoop,
} from '../utils.js';

import {
  testObject,
} from '../setup.js';

import { animate, createTimeline, createTimer, engine, utils } from '../../dist/modules/index.js';
import { minValue } from '../../dist/modules/core/consts.js';

suite('Parameters', () => {
  const duration = 10;
  test('modifier', () => {
    const animation1 = animate(testObject, {
      plainValue: 3.14159265359,
      duration: duration,
      autoplay: false,
    });
    animation1.seek(duration);
    expect(testObject.plainValue).to.equal(3.14159265359);

    const animation2 = animate(testObject, {
      plainValue: 3.14159265359,
      duration: duration,
      modifier: utils.round(0),
      autoplay: false,
    });
    animation2.seek(duration);
    expect(testObject.plainValue).to.equal(3);

    const animation3 = animate(testObject, {
      valueWithUnit: '3.14159265359px',
      duration: duration,
      modifier: utils.round(0),
      autoplay: false,
    });
    animation3.seek(duration);
    expect(testObject.valueWithUnit).to.equal('3px');

    const animation4 = animate(testObject, {
      multiplePLainValues: '26.11111111 42.11111111 74.11111111 138.11111111',
      duration: duration,
      modifier: utils.round(0),
      autoplay: false,
    });
    animation4.seek(duration);
    expect(testObject.multiplePLainValues).to.equal('26 42 74 138');
  });

  test('frameRate', () => {
    withManualLoop(frame => {
      /** @type {Array<Array<Number>>} */
      const updates = [];
      const animation = animate(testObject, {
        plainValue: [0, 100],
        frameRate: 1,
        duration: 10000,
        ease: 'linear',
        onUpdate: self => updates.push([self.currentTime, utils.round(testObject.plainValue, 6)]),
      });
      // Without the frame rate, each of these 20 frames calls onUpdate.
      for (let time = 100; time <= 2000; time += 100) frame(animation, time);
      // One update per second, the value is the time divided by 100.
      expect(updates).to.deep.equal([[1000, 10], [2000, 20]]);
      animation.cancel();
    });
  });

  test('playbackRate on Animation', () => {
    withManualLoop(frame => {
      const animation = animate(testObject, {
        plainValue: [0, 100],
        playbackRate: .5,
        duration: 100,
        ease: 'linear',
      });
      frame(animation, 100);
      expect(testObject.plainValue).to.be.closeTo(50, 1e-6);
      animation.cancel();
    });
  });

  test('playbackRate on Timeline', () => {
    withManualLoop(frame => {
      const timeline = createTimeline({
        playbackRate: .5,
      })
      .add(testObject, {
        plainValue: [0, 100],
        playbackRate: .5,
        duration: 100,
        ease: 'linear',
      });
      frame(timeline, 100);
      expect(testObject.plainValue).to.be.closeTo(25, 1e-6);
      timeline.cancel();
    });
  });

  test('playbackEase on Animation', () => {
    withManualLoop(frame => {
      const animation = animate(testObject, {
        plainValue: [0, 100],
        playbackEase: 'outQuad',
        duration: 100,
        ease: 'linear',
      });
      frame(animation, 50);
      // outQuad of .5 is .75.
      expect(testObject.plainValue).to.be.closeTo(75, 1e-6);
      animation.cancel();
    });
  });

  test('playbackEase keeps the start value of an animation during its delay', () => {
    const forward = animate(testObject, { plainValue: [0, 100], delay: 100, duration: 100, ease: 'linear', playbackEase: 'inOutSine', autoplay: false });
    forward.seek(-50);
    expect(testObject.plainValue).to.equal(0);
    const reversed = animate(testObject, { plainValue: [0, 100], delay: 100, duration: 100, ease: 'linear', playbackEase: 'inOutSine', reversed: true, autoplay: false });
    reversed.seek(-50);
    expect(testObject.plainValue).to.equal(100);
  });

  test('playbackEase on Timeline', () => {
    withManualLoop(frame => {
      const timeline = createTimeline({
        playbackEase: 'outQuad',
      })
      .add(testObject, {
        plainValue: [0, 100],
        playbackEase: 'outQuad',
        duration: 100,
        ease: 'linear',
      });
      frame(timeline, 50);
      // outQuad of .5 is .75, and outQuad of .75 is .9375.
      expect(testObject.plainValue).to.be.closeTo(93.75, 1e-6);
      timeline.cancel();
    });
  });

  test('delay', () => {
    withManualLoop(() => {
      const start = performance.now();
      const animation1 = animate(testObject, {
        plainValue: [0, 100],
        delay: 100,
        duration: 100,
      });
      const end = performance.now();
      // Count the frames from the host time of the call. A play starts the clock of the animation 12 ms early, see Timer.resume(), so a frame 16 ms before the end of the delay still comes before it.
      // The clock of the animation counts from the end of its delay.
      engine.update(start + 84);
      expect(animation1.currentTime).to.be.below(0);
      expect(testObject.plainValue).to.equal(0);
      engine.update(end + 200);
      expect(animation1.currentTime).to.equal(100);
      expect(animation1.completed).to.equal(true);
    });
  });

  test('Specific property parameters', () => {
    /** @type {HTMLElement} */
    const targetEl = document.querySelector('#target-id');
    const roundModifier10 = utils.round(1);
    const roundModifier100 = utils.round(2);
    const animation = animate(targetEl, {
      translateX: {
        to: 100,
        ease: 'linear',
        modifier: roundModifier10,
        delay: duration * .25,
        duration: duration * .60,
      },
      rotate: {
        to: 360,
        duration: duration * .50,
      },
      translateY: 200,
      ease: 'outQuad',
      modifier: roundModifier100,
      delay: duration * .35,
      duration: duration * .70,
    });

    expect(getChildAtIndex(animation, 0)._ease(.5)).to.equal(0.5);
    expect(getChildAtIndex(animation, 0)._modifier).to.equal(roundModifier10);
    expect(getTweenDelay(getChildAtIndex(animation, 0))).to.equal(0);
    expect(getChildAtIndex(animation, 0)._changeDuration).to.equal(duration * .60);

    expect(getChildAtIndex(animation, 1)._ease(.5)).to.equal(.75);
    expect(getChildAtIndex(animation, 1)._modifier).to.equal(roundModifier100);
    // delay = (duration * (.35 - .25))
    expect(getTweenDelay(getChildAtIndex(animation, 1))).to.equal(duration * (.1));
    expect(getChildAtIndex(animation, 1)._changeDuration).to.equal(duration * .50);

    expect(getChildAtIndex(animation, 2)._ease(.5)).to.equal(.75);
    expect(getChildAtIndex(animation, 2)._modifier).to.equal(roundModifier100);
    // delay = (duration * (.35 - .25))
    expect(getTweenDelay(getChildAtIndex(animation, 2))).to.equal(duration * (.1));
    expect(getChildAtIndex(animation, 2)._changeDuration).to.equal(duration * .70);

    expect(targetEl.style.transform).to.equal('translate(0px, 0px) rotate(0deg)');
    animation.pause();
    animation.seek(animation.duration * .5);
    expect(targetEl.style.transform).to.equal('translate(66.7px, 134.69px) rotate(302.4deg)');
  });

  test('Specific property parameters on transforms values when last transform value update after everything else', () => {
    /** @type {HTMLElement} */
    const targetEl = document.querySelector('#target-id');
    withManualLoop(frame => {
      const animation = animate(targetEl, {
        translateX: {
          to: 250,
          duration: 400,
          ease: 'linear'
        },
        rotate: {
          to: 360,
          duration: 900,
          ease: 'linear'
        },
        scale: {
          to: 2,
          duration: 800,
          delay: 400,
          ease: 'inOutQuart'
        },
        delay: 100 // All properties except 'scale' inherit 250ms delay
      });

      frame(animation, 100);
      // 100 ms of the 400 ms to 250, 100 ms of the 900 ms to 360, and scale 300 ms before the end of its delay.
      expect(targetEl.style.transform).to.equal('translateX(62.5px) rotate(40deg) scale(1)');
      animation.cancel();
    });
  });

  test('0 duration animation', () => {
    /** @type {HTMLElement} */
    const targetEl = document.querySelector('#target-id');
    animate(targetEl, {
      x: 100,
      duration: 0,
    });

    expect(targetEl.style.transform).to.equal('translateX(100px)');
  });

  test('0 duration timer with infinite loop', () => {
    const timer = createTimer({
      duration: 0,
      loop: true,
      autoplay: false
    });

    expect(timer.duration).to.equal(minValue);
  });

  test('0 duration animation with infinite loop', () => {
    /** @type {HTMLElement} */
    const targetEl = document.querySelector('#target-id');
    const animation = animate(targetEl, {
      x: [-100, 100],
      y: [-100, 100],
      duration: 0,
      loop: true,
    });

    expect(animation.duration).to.equal(minValue);
    expect(targetEl.style.transform).to.equal('translate(100px, 100px)');
  });

  test('0 duration timeline with infinite loop', () => {
    /** @type {HTMLElement} */
    const targetEl = document.querySelector('#target-id');
    const tl = createTimeline({
      loop: true,
      autoplay: false
    })
    .add(targetEl, {
      x: 100,
      duration: 0,
      loop: true,
    });

    expect(tl.duration).to.equal(minValue);
  });
});
