import {
  expect,
  getChildAtIndex,
  withManualLoop,
} from '../utils.js';

import {
  animate,
  engine,
  utils
} from '../../dist/modules/index.js';

suite('Timings', () => {
  test('Specified timings parameters', resolve => {
    animate('#target-id', {
      translateX: 100,
      delay: 10,
      duration: 20,
      loop: 1,
      loopDelay: 10,
      onComplete: a => {
        expect(a.currentTime).to.equal(20 + 10 + 20);
        resolve();
      },
    });
  });

  const complexTimingsParams = {
    translateX: {
      to: 50,
      delay: () => 15,
      duration: () => 10,
    },
    translateY: {
      to: 35,
      delay: 10,
      duration: 10,
    },
    translateZ: {
      to: 20,
      delay: 35,
      duration: 30,
    },
    delay: () => 10,
    duration: () => 10,
    loopDelay: 10,
    loop: 1,
    autoplay: false
  };

  test('Iteration currentTime should be negative when a delay is defined', () => {
    const animation = animate('#target-id', complexTimingsParams);
    expect(animation.currentTime).to.equal(-10);
    animation.seek(5)
    expect(animation.currentTime).to.equal(5);
    animation.seek(animation.duration)
    expect(animation.currentTime).to.equal(animation.duration);
  });

  test('Duration must be equal to the highest tween end value minus the delay', () => {
    const animation = animate('#target-id', complexTimingsParams);
    expect(animation.duration).to.equal(55 + 10 + 55);
  });

  test('IterationChangeEndTime must be equal to the highest iterationChangeEndTime of the the longest tween minus the delay', () => {
    const animation = animate('#target-id', complexTimingsParams);
    expect(animation.iterationDuration).to.equal(65 - 10);
  });

  test('Delay should delay the start of the animation', () => {
    withManualLoop(() => {
      let begins = 0;
      const start = performance.now();
      const animation = animate('#target-id', {
        x: 100,
        delay: 100,
        duration: 100,
        ease: 'linear',
        onBegin: () => begins++,
      });
      const end = performance.now();
      // Count the frames from the host time of the call. A play starts the clock of the animation 12 ms early, see Timer.resume(), so a frame 16 ms before the end of the delay still comes before it.
      engine.update(start + 84);
      expect(begins).to.equal(0);
      expect(utils.get('#target-id', 'x', false)).to.equal(0);
      engine.update(end + 100);
      expect(begins).to.equal(1);
      animation.pause();
      animation.seek(50);
      expect(utils.get('#target-id', 'x', false)).to.equal(50);
      animation.seek(100);
      expect(utils.get('#target-id', 'x', false)).to.equal(100);
    });
  });

  test('Delayed alternate looped animations should start correctly', () => {
    animate('#target-id', {
      y: -100,
      loop: 2,
      delay: 1000,
      alternate: true,
      autoplay: false,
    });
    expect(utils.get('#target-id', 'y', false)).to.equal(0);
  });

  test('Negative delay on alternate looped animations should render the value in advance', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      loop: true,
      duration: 1000,
      delay: -5250,
      alternate: true,
      autoplay: false,
    });
    expect(utils.get('#target-id', 'scale', false)).to.equal(.75);
    // Seek to the start of the animation, before the time that the negative delay skips.
    animation.seek(0);
    expect(utils.get('#target-id', 'scale', false)).to.equal(0);
  });

  test('Get and set iterationProgress on non looped animation', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      duration: 1000,
      autoplay: false
    });
    animation.iterationProgress = 0;
    expect(utils.get('#target-id', 'scale', false)).to.equal(0);
    animation.iterationProgress = .5;
    expect(utils.get('#target-id', 'scale', false)).to.equal(.5);
    animation.iterationProgress = 1;
    expect(utils.get('#target-id', 'scale', false)).to.equal(1);
    expect(animation.currentTime).to.equal(1000);
  });

  test('Get and set iterationProgress on a looped animation with pre-defined iterations', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      duration: 1000,
      autoplay: false,
      loop: 3,
    });
    animation.seek(2200);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.2);
    animation.iterationProgress = 0;
    expect(animation.currentTime).to.equal(2000);
    expect(utils.get('#target-id', 'scale', false)).to.equal(0);
    animation.iterationProgress = .5;
    expect(utils.get('#target-id', 'scale', false)).to.equal(.5);
    animation.iterationProgress = 1;
    expect(utils.get('#target-id', 'scale', false)).to.equal(0);
    expect(animation.currentTime).to.equal(3000);
  });

  test('Get and set currentIteration on a looped animation with pre-defined iterations', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      duration: 1000,
      autoplay: false,
      loop: 4,
    });
    animation.currentIteration = 0;
    expect(animation.currentIteration).to.equal(0);
    animation.seek(1500);
    expect(animation.currentIteration).to.equal(1);
    animation.currentIteration = 2;
    expect(animation.currentIteration).to.equal(2);
    expect(animation.currentTime).to.equal(2000);
    animation.currentIteration = 99;
    expect(animation.currentIteration).to.equal(4);
    expect(animation.currentTime).to.equal(4000);
  });

  test('Sets currentIteration and iterationCurrentTime after the loopDelay of the previous iterations', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      duration: 1000,
      loopDelay: 500,
      autoplay: false,
      loop: 2,
    });
    animation.currentIteration = 1;
    expect(animation.currentIteration).to.equal(1);
    expect(animation.currentTime).to.equal(1500);
    animation.iterationCurrentTime = 250;
    expect(animation.currentTime).to.equal(1750);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.25);
    animation.currentIteration = 99;
    expect(animation.currentIteration).to.equal(2);
    expect(animation.currentTime).to.equal(3000);
  });

  test('Reverses inside a loop delay without a jump and plays the timeline backward', () => {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 1000, loop: 2, loopDelay: 500, ease: 'linear', autoplay: false });
    animation.seek(1200);
    animation.reverse();
    animation.pause();
    // x jumped to 70 and the playback went on in the next loop.
    const values = [target.x];
    const time = animation.currentTime;
    [100, 200, 300, 700].forEach(elapsed => {
      animation.seek(time + elapsed);
      values.push(Math.round(target.x * 1e6) / 1e6);
    });
    expect(values).to.deep.equal([100, 100, 100, 90, 50]);
  });

  test('Calls onLoop of a reversed animation with a loopDelay at the start of each loop delay', () => {
    const target = { x: 0 };
    /** @type {Array<Array<Number>>} */
    const loops = [];
    let time = 0;
    const animation = animate(target, {
      x: 100, duration: 1000, loop: 2, loopDelay: 500, reversed: true, ease: 'linear', autoplay: false,
      onLoop: self => loops.push([time, self.currentIteration]),
    });
    for (time = 0; time <= 4000; time += 100) animation.seek(time);
    // A reversed loop delay holds the start of the next loop, so the loop changes when the delay starts.
    expect(loops).to.deep.equal([[1000, 1], [2500, 2]]);
  });

  test('Reverses a looped animation with a loopDelay at the same value', () => {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 1000, loop: 2, loopDelay: 500, ease: 'linear', autoplay: false });
    animation.seek(400);
    animation.reverse();
    animation.pause();
    // The mirror time ignored the loop delays, x jumped from 40 to 0.
    expect(target.x).to.equal(40);
    expect(animation.currentTime).to.equal(3600);
  });

  test('Get and set currentTime on a looped animation with pre-defined iterations', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      duration: 1000,
      autoplay: false,
      loop: 4,
    });
    animation.currentTime = 1500;
    expect(animation.currentTime).to.equal(1500);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.5);
    animation.currentTime = 4250;
    expect(animation.currentTime).to.equal(4250);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.25);
    animation.currentTime = 5500;
    expect(animation.currentTime).to.equal(5000);
    expect(utils.get('#target-id', 'scale', false)).to.equal(1);
  });

  test('Get and set iterationCurrentTime on a looped animation with pre-defined iterations', () => {
    const animation = animate('#target-id', {
      scale: [0, 1],
      ease: 'linear',
      duration: 1000,
      autoplay: false,
      loop: 4,
    });
    animation.iterationCurrentTime = 500;
    expect(animation.currentTime).to.equal(500);
    expect(animation.currentIteration).to.equal(0);
    expect(animation.iterationCurrentTime).to.equal(500);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.5);
    animation.iterationCurrentTime = 1500;
    expect(animation.currentTime).to.equal(1500);
    expect(animation.currentIteration).to.equal(1);
    expect(animation.iterationCurrentTime).to.equal(500);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.5);
    animation.iterationCurrentTime = 250;
    expect(animation.currentTime).to.equal(1250);
    expect(animation.currentIteration).to.equal(1);
    expect(animation.iterationCurrentTime).to.equal(250);
    expect(utils.get('#target-id', 'scale', false)).to.equal(.25);
  });

  test('Get and set cancelled on an animation', () => {
    const animation = animate('#target-id', complexTimingsParams);
    expect(animation.cancelled).to.equal(false);
    animation.cancelled = true;
    expect(animation.cancelled).to.equal(true);
    expect(animation.paused).to.equal(true);
    animation.cancelled = false;
    expect(animation.cancelled).to.equal(false);
    expect(animation.paused).to.equal(false);
  });

  test('Reaches the end value on a seek to a decimal duration after a decimal delay', () => {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 17.3, delay: 26.6, ease: 'linear', autoplay: false });
    animation.seek(17.3);
    expect(target.x).to.equal(100);
    animation.cancel();
  });

  test('Holds the start of the next loop of a reversed animation during each loop delay', () => {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 1000, loop: 2, loopDelay: 500, reversed: true, ease: 'linear', autoplay: false });
    const values = [1250, 2750].map(time => (animation.seek(time), target.x));
    expect(values).to.deep.equal([100, 100]);
    animation.cancel();
  });

});
