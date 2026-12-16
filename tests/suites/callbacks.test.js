import {
  expect,
  withManualLoop,
} from '../utils.js';

import {
  animate,
  createTimeline,
  createTimer,
  Timeline,
  utils,
} from '../../dist/modules/index.js';

/** @import { Timer } from '../../dist/modules/index.js' */

function setupAnimationCallBack(callbackName, callbackFunc) {
  const parameters = {
    translateX: 100,
    autoplay: false,
    delay: 10,
    duration: 80,
  }
  parameters[callbackName] = callbackFunc;
  return parameters;
}

function logCallbacks(calls) {
  return Object.fromEntries(['onBegin', 'onBeforeUpdate', 'onRender', 'onUpdate', 'onLoop', 'onComplete']
    .map(name => [name, () => calls.push(name)]));
}

suite('Callbacks', () => {
  test('onBegin on animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', setupAnimationCallBack('onBegin', () => { callbackCheck += 1; }));

    expect(callbackCheck).to.equal(0);
    expect(animation.began).to.equal(false);
    // delay is not taken into account with seek(), so seek(10) actually move the playhead to 10ms + 10ms of delay
    animation.seek(5);
    expect(callbackCheck).to.equal(1);
    expect(animation.began).to.equal(true);
    animation.seek(80);
    expect(callbackCheck).to.equal(1);
    expect(animation.began).to.equal(true);
    animation.seek(0);
    expect(callbackCheck).to.equal(1);
    expect(animation.began).to.equal(false);
    animation.seek(5);
    expect(callbackCheck).to.equal(2);
    expect(animation.began).to.equal(true);
  });

  test('onBegin on looped animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', { loop: 2, ...setupAnimationCallBack('onBegin', () => { callbackCheck += 1; }) });

    expect(callbackCheck).to.equal(0);
    expect(animation.began).to.equal(false);
    animation.seek(5);
    expect(callbackCheck).to.equal(1);
    expect(animation.began).to.equal(true);
    animation.seek(80);
    expect(callbackCheck).to.equal(1);
    expect(animation.began).to.equal(true);
    animation.seek(85);
    expect(callbackCheck).to.equal(1);
    expect(animation.began).to.equal(true);
    animation.seek(240);
    expect(animation.began).to.equal(true);
    expect(callbackCheck).to.equal(1);
    animation.seek(100);
    expect(animation.began).to.equal(true);
    expect(callbackCheck).to.equal(1);
    animation.seek(0);
    expect(animation.began).to.equal(false);
    expect(callbackCheck).to.equal(1);
    animation.seek(5);
    expect(animation.began).to.equal(true);
    expect(callbackCheck).to.equal(2);
  });

  test('onBegin on timeline', () => {
    let tlCallbackCheck = 0;
    let tlAnim1CallbackCheck = 0;
    let tlAnim2CallbackCheck = 0;

    const tl = createTimeline(setupAnimationCallBack('onBegin', () => { tlCallbackCheck += 1; }));
    tl.add('#target-id', setupAnimationCallBack('onBegin', () => { tlAnim1CallbackCheck += 1; }))
    tl.add('#target-id', setupAnimationCallBack('onBegin', () => { tlAnim2CallbackCheck += 1; }))

    expect(tlCallbackCheck).to.equal(0);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(5);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(10);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(11);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(100);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(101);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(95);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(0);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(5);
    expect(tlCallbackCheck).to.equal(2);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(11);
    expect(tlCallbackCheck).to.equal(2);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(101);
    expect(tlCallbackCheck).to.equal(2);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(2);
  });

  test('onBegin on looped timeline', () => {
    let tlCallbackCheck = 0;
    let tlAnim1CallbackCheck = 0;
    let tlAnim2CallbackCheck = 0;

    const tl = createTimeline({loop: 2, ...setupAnimationCallBack('onBegin', () => { tlCallbackCheck += 1; })})
    .add('#target-id', setupAnimationCallBack('onBegin', () => { tlAnim1CallbackCheck += 1; }))
    .add('#target-id', setupAnimationCallBack('onBegin', () => { tlAnim2CallbackCheck += 1; }))
    .init();

    expect(tlCallbackCheck).to.equal(0);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(5);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(10);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(11);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(101);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1)
    tl.seek(191);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(160);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(10);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(11);
    expect(tlAnim1CallbackCheck).to.equal(3);
    expect(tlAnim2CallbackCheck).to.equal(1);
  });

  test('onBegin and onComplete on delayed timeline', () => {
    let tlBeginCheck = 0;
    let tlCompleteCheck = 0;
    let tlAnim1BeginCheck = 0;
    let tlAnim1CompleteCheck = 0;

    withManualLoop(frame => {
      const tl = createTimeline({
        delay: 1000,
        loop: 1,
        autoplay: false,
        onBegin: () => { tlBeginCheck += 1; },
        onComplete: () => { tlCompleteCheck += 1; },
      })
      .add('#target-id', {
        x: 100,
        duration: 0,
        onBegin: () => { tlAnim1BeginCheck += 1; },
        onComplete: () => { tlAnim1CompleteCheck += 1; },
      })
      .init();

      tl.seek(-75);

      expect(tlBeginCheck).to.equal(0);
      expect(tlCompleteCheck).to.equal(0);
      expect(tlAnim1BeginCheck).to.equal(0);
      expect(tlAnim1CompleteCheck).to.equal(0);

      tl.play();

      frame(tl, -16);
      expect(tlBeginCheck).to.equal(0);
      expect(tlCompleteCheck).to.equal(0);
      expect(tlAnim1BeginCheck).to.equal(0);
      expect(tlAnim1CompleteCheck).to.equal(0);

      frame(tl, 16);
      expect(tlBeginCheck).to.equal(1);
      expect(tlCompleteCheck).to.equal(1);
      // The child begins and completes once per loop.
      expect(tlAnim1BeginCheck).to.equal(2);
      expect(tlAnim1CompleteCheck).to.equal(2);
    });
  });

  test('onComplete on animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', setupAnimationCallBack('onComplete', () => { callbackCheck += 1; }));
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(50);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(0);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(100);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(true);
    animation.seek(50);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(false);
    animation.seek(100);
    expect(callbackCheck).to.equal(2);
    expect(animation.completed).to.equal(true);
  });

  test('onComplete on looped animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', { loop: 2, ...setupAnimationCallBack('onComplete', () => { callbackCheck += 1; }) });
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(10);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(80);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(240);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(true);
    animation.seek(0);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(false);
    animation.seek(80);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(false);
    animation.seek(240);
    expect(callbackCheck).to.equal(2);
    expect(animation.completed).to.equal(true);
  });

  test('onComplete on looped alternate animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', { loop: 1, alternate: true, ...setupAnimationCallBack('onComplete', () => { callbackCheck += 1; }) });
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(10);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(80);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(140);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(160);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(true);
  });

  test('onComplete on reversed animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', { reversed: true, ...setupAnimationCallBack('onComplete', () => { callbackCheck += 1; }) });
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(10);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(80);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(true);
  });

  test('onComplete after caling animation.reverse()', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', { reversed: true, ...setupAnimationCallBack('onComplete', () => { callbackCheck += 1; }) });
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(20);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.reverse();
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(80);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(true);
  });

  test('onComplete on looped reversed alternate animation', () => {
    let callbackCheck = 0;
    const animation = animate('#target-id', { loop: 1, alternate: true, reversed: true, ...setupAnimationCallBack('onComplete', () => { callbackCheck += 1; }) });
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(10);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(80);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(140);
    expect(callbackCheck).to.equal(0);
    expect(animation.completed).to.equal(false);
    animation.seek(160);
    expect(callbackCheck).to.equal(1);
    expect(animation.completed).to.equal(true);
  });

  test('onComplete on timeline', () => {
    let tlCallbackCheck = 0;
    let tlAnim1CallbackCheck = 0;
    let tlAnim2CallbackCheck = 0;

    const tl = createTimeline(setupAnimationCallBack('onComplete', () => { tlCallbackCheck += 1; }))
    .add('#target-id', setupAnimationCallBack('onComplete', () => { tlAnim1CallbackCheck += 1; }))
    .add('#target-id', setupAnimationCallBack('onComplete', () => { tlAnim2CallbackCheck += 1; }))
    .init();

    expect(tlCallbackCheck).to.equal(0);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(50);
    expect(tlCallbackCheck).to.equal(0);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(150);
    expect(tlCallbackCheck).to.equal(0);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(200);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(0);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(150);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(200);
    expect(tlCallbackCheck).to.equal(2);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(2);
  });

  test('onComplete on looped timeline', () => {
    let tlCallbackCheck = 0;
    let tlAnim1CallbackCheck = 0;
    let tlAnim2CallbackCheck = 0;

    const tl = createTimeline({loop: 2, ...setupAnimationCallBack('onComplete', () => { tlCallbackCheck += 1; })})
    .add('#target-id', setupAnimationCallBack('onComplete', () => { tlAnim1CallbackCheck += 1; }))
    .add('#target-id', setupAnimationCallBack('onComplete', () => { tlAnim2CallbackCheck += 1; }))
    .init();

    expect(tlCallbackCheck).to.equal(0);
    expect(tlAnim1CallbackCheck).to.equal(0);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(90);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(0);
    tl.seek(180);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(200);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(160);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1)
    tl.seek(90);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(0);
    expect(tlAnim1CallbackCheck).to.equal(1);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(90);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(1);
    tl.seek(180);
    expect(tlAnim1CallbackCheck).to.equal(2);
    expect(tlAnim2CallbackCheck).to.equal(2);
    tl.seek(540);
    expect(tlCallbackCheck).to.equal(1);
    expect(tlAnim1CallbackCheck).to.equal(4);
    expect(tlAnim2CallbackCheck).to.equal(4);
  });

  test('onBegin and onComplete on looped timeline', () => {
    let tlOnBeginCheck = 0;
    let tlOnCompleteCheck = 0;
    let childOnBeginCheck = 0;
    let childOnCompleteCheck = 0;

    const tl = createTimeline({
      loop: 2,
      onBegin: () => { tlOnBeginCheck += 1; },
      onComplete: () => { tlOnCompleteCheck += 1; },
      loopDelay: 10
    })
    .add({
      delay: 10,
      duration: 80,
      onBegin: () => { childOnBeginCheck += 1; },
      onComplete: () => { childOnCompleteCheck += 1; }
    });

    expect(tlOnBeginCheck).to.equal(0);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(childOnBeginCheck).to.equal(0);
    expect(childOnCompleteCheck).to.equal(0);
    tl.seek(5);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(childOnBeginCheck).to.equal(0);
    expect(childOnCompleteCheck).to.equal(0);
    tl.seek(11); // Delay 10
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(childOnBeginCheck).to.equal(1);
    expect(childOnCompleteCheck).to.equal(0);
    tl.seek(100);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(childOnBeginCheck).to.equal(1);
    expect(childOnCompleteCheck).to.equal(1);
    tl.seek(200);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(childOnBeginCheck).to.equal(2);
    expect(childOnCompleteCheck).to.equal(2);
    tl.seek(300);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(1);
    expect(childOnBeginCheck).to.equal(3);
    expect(childOnCompleteCheck).to.equal(3);
  });

  test('onBegin and onComplete on alternate timeline', () => {
    let tlOnBeginCheck = 0;
    let tlOnCompleteCheck = 0;
    let child1OnBeginCheck = 0;
    let child1OnCompleteCheck = 0;
    let child2OnBeginCheck = 0;
    let child2OnCompleteCheck = 0;

    const tl = createTimeline({
      loop: 2,
      alternate: true,
      onBegin: () => { tlOnBeginCheck += 1; },
      onComplete: () => { tlOnCompleteCheck += 1; },
    })
    .add({
      duration: 100,
      onBegin: () => { child1OnBeginCheck += 1; },
      onComplete: () => { child1OnCompleteCheck += 1; }
    })
    .add({
      duration: 100,
      onBegin: () => { child2OnBeginCheck += 1; },
      onComplete: () => { child2OnCompleteCheck += 1; }
    })

    expect(tlOnBeginCheck).to.equal(0);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(5);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(10);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(100);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(110);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(200);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(1);
    tl.seek(210); // Loop once and alternate to reversed playback, so no callback triggers should happen
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(1);
    tl.seek(400); // Loop twice and alternate back to forward playback
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(1);
    tl.seek(410);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(2);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(1);
    tl.seek(600);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(1);
    expect(child1OnBeginCheck).to.equal(2);
    expect(child1OnCompleteCheck).to.equal(2);
    expect(child2OnBeginCheck).to.equal(2);
    expect(child2OnCompleteCheck).to.equal(2);
  });

  test('onComplete on reversed timeline should complete and ignore children', () => {
    let tlOnBeginCheck = 0;
    let tlOnCompleteCheck = 0;
    let child1OnBeginCheck = 0;
    let child1OnCompleteCheck = 0;
    let child2OnBeginCheck = 0;
    let child2OnCompleteCheck = 0;

    const tl = createTimeline({
      reversed: true,
      defaults: {
        ease: 'linear',
        duration: 100
      },
      onBegin: () => { tlOnBeginCheck += 1; },
      onComplete: () => { tlOnCompleteCheck += 1; },
    })
    .add('.target-class:nth-child(1)', {
      y: 100,
      onBegin: () => { child1OnBeginCheck += 1; },
      onComplete: () => { child1OnCompleteCheck += 1; }
    })
    .add('.target-class:nth-child(2)', {
      y: 100,
      onBegin: () => { child2OnBeginCheck += 1; },
      onComplete: () => { child2OnCompleteCheck += 1; }
    })
    // .init();

    expect(tlOnBeginCheck).to.equal(0);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(5);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(10);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(100);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(110);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(200);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(1);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
  });

  test('onComplete on timeline after caling reverse()', () => {
    let tlOnBeginCheck = 0;
    let tlOnCompleteCheck = 0;
    let child1OnBeginCheck = 0;
    let child1OnCompleteCheck = 0;
    let child2OnBeginCheck = 0;
    let child2OnCompleteCheck = 0;

    const tl = createTimeline({
      defaults: {
        ease: 'linear',
        duration: 100
      },
      // autoplay: false,
      onBegin: () => { tlOnBeginCheck += 1; },
      onComplete: () => { tlOnCompleteCheck += 1; },
    })
    .add('.target-class:nth-child(1)', {
      y: 100,
      onBegin: () => { child1OnBeginCheck += 1; },
      onComplete: () => { child1OnCompleteCheck += 1; }
    })
    .add('.target-class:nth-child(2)', {
      y: 100,
      onBegin: () => { child2OnBeginCheck += 1; },
      onComplete: () => { child2OnCompleteCheck += 1; }
    })
    // .init();

    expect(tlOnBeginCheck).to.equal(0);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(5);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(10);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(100);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(110);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.reverse();
    tl.seek(200);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(1);
    expect(child1OnBeginCheck).to.equal(1);
    expect(child1OnCompleteCheck).to.equal(1);
    expect(child2OnBeginCheck).to.equal(1);
    expect(child2OnCompleteCheck).to.equal(0);
  });

  test('onBegin and onComplete on alternate timeline with reversed children', () => {
    let tlOnBeginCheck = 0;
    let tlOnCompleteCheck = 0;
    let child1OnBeginCheck = 0;
    let child1OnCompleteCheck = 0;
    let child2OnBeginCheck = 0;
    let child2OnCompleteCheck = 0;

    const tl = createTimeline({
      loop: 2,
      alternate: true,
      defaults: {
        ease: 'linear',
        reversed: true,
        duration: 100
      },
      // autoplay: false,
      onBegin: () => { tlOnBeginCheck += 1; },
      onComplete: () => { tlOnCompleteCheck += 1; },
    })
    .add('.target-class:nth-child(1)', {
      y: 100,
      onBegin: () => { child1OnBeginCheck += 1; },
      onComplete: () => { child1OnCompleteCheck += 1; }
    })
    .add('.target-class:nth-child(2)', {
      y: 100,
      onBegin: () => { child2OnBeginCheck += 1; },
      onComplete: () => { child2OnCompleteCheck += 1; }
    })
    // .init();

    expect(tlOnBeginCheck).to.equal(0);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(5);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(10);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(100);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(110);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(210); // Loop once and alternate to reversed playback, so no callback triggers should happen
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(380);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(0);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
    tl.seek(600);
    expect(tlOnBeginCheck).to.equal(1);
    expect(tlOnCompleteCheck).to.equal(1);
    expect(child1OnBeginCheck).to.equal(0);
    expect(child1OnCompleteCheck).to.equal(0);
    expect(child2OnBeginCheck).to.equal(0);
    expect(child2OnCompleteCheck).to.equal(0);
  });

  test('onComplete on timeline with animations of the same duration as the timeline', resolve => {
    let tlCallbackCheck = 0;
    let tlAnim1CallbackCheck = 0;
    let tlAnim2CallbackCheck = 0;
    let tlAnim3CallbackCheck = 0;
    let tlAnim4CallbackCheck = 0;

    const target = { value: 1 };

    const tl = createTimeline({
      onComplete: () => { tlCallbackCheck += 1 },
    })
    .add(target, {
      value: 0,
      duration: 1.8,
      onComplete: () => { tlAnim1CallbackCheck += 1; },
    }, 0)
    .add(target,{
      value: 1,
      duration: 1.4,
      onComplete: () => { tlAnim2CallbackCheck += 1; },
    }, .4)
    .add(target, {
      value: 2,
      duration: 1,
      onComplete: () => { tlAnim3CallbackCheck += 1; },
    }, .8)
    .add(target, {
      value: 3,
      duration: 1,
      onComplete: () => { tlAnim4CallbackCheck += 1; },
    }, .8);

    tl.then(() => {
      expect(tlCallbackCheck).to.equal(1);
      expect(tlAnim1CallbackCheck).to.equal(1);
      expect(tlAnim2CallbackCheck).to.equal(1);
      expect(tlAnim3CallbackCheck).to.equal(1);
      expect(tlAnim4CallbackCheck).to.equal(1);
      expect(tl.completed).to.equal(true);
      resolve();
    });
  });

  test('onBeforeUpdate on animation', () => {
    let callbackCheck = false;
    let ticks = 0;

    const animation = animate('#target-id', setupAnimationCallBack('onBeforeUpdate', () => { ticks++; callbackCheck = true; }));

    expect(callbackCheck).to.equal(false);
    animation.seek(5);
    expect(ticks).to.equal(1);
    expect(callbackCheck).to.equal(true);
    animation.seek(9); // delay: 10
    expect(ticks).to.equal(2);
    expect(callbackCheck).to.equal(true);
    animation.seek(10); // delay: 10
    expect(callbackCheck).to.equal(true);
    expect(ticks).to.equal(3);
    animation.seek(15);
    expect(ticks).to.equal(4);
  });

  test('onBeforeUpdate on timeline', () => {
    let tlCallbackCheck = false;
    let tlAnim1CallbackCheck = false;
    let tlAnim2CallbackCheck = false;
    let ticks = 0;

    const tl = createTimeline(setupAnimationCallBack('onBeforeUpdate', () => { ticks++; tlCallbackCheck = true; }))
    .add('#target-id', setupAnimationCallBack('onBeforeUpdate', () => { ticks++; tlAnim1CallbackCheck = true; }))
    .add('#target-id', setupAnimationCallBack('onBeforeUpdate', () => { ticks++; tlAnim2CallbackCheck = true; }))
    .init();

    expect(tlCallbackCheck).to.equal(false);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(5);
    expect(ticks).to.equal(1);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(9); // delay: 10
    expect(ticks).to.equal(2);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(10); // delay: 10
    expect(ticks).to.equal(3);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(11); // delay: 10
    expect(ticks).to.equal(5);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(150);
    expect(ticks).to.equal(8);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(true);
    tl.seek(250);
    expect(ticks).to.equal(10);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(true);
  });

  test('onUpdate on animation', () => {
    let callbackCheck = false;
    let ticks = 0;

    const animation = animate('#target-id', setupAnimationCallBack('onUpdate', () => { ticks++; callbackCheck = true; }));

    expect(callbackCheck).to.equal(false);
    animation.seek(5);
    expect(ticks).to.equal(1);
    expect(callbackCheck).to.equal(true);
    animation.seek(9); // delay: 10
    expect(ticks).to.equal(2);
    expect(callbackCheck).to.equal(true);
    animation.seek(10); // delay: 10
    expect(callbackCheck).to.equal(true);
    expect(ticks).to.equal(3);
    animation.seek(15);
    expect(ticks).to.equal(4);
  });

  test('onUpdate on timeline', () => {
    let tlCallbackCheck = false;
    let tlAnim1CallbackCheck = false;
    let tlAnim2CallbackCheck = false;
    let ticks = 0;

    const tl = createTimeline(setupAnimationCallBack('onUpdate', () => { ticks++; tlCallbackCheck = true; }))
    .add('#target-id', setupAnimationCallBack('onUpdate', () => { ticks++; tlAnim1CallbackCheck = true; }))
    .add('#target-id', setupAnimationCallBack('onUpdate', () => { ticks++; tlAnim2CallbackCheck = true; }))
    .init();

    expect(tlCallbackCheck).to.equal(false);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(5);
    expect(ticks).to.equal(1);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(9); // delay: 10
    expect(ticks).to.equal(2);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(10); // delay: 10
    expect(ticks).to.equal(3);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(11); // delay: 10
    expect(ticks).to.equal(5);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(150);
    expect(ticks).to.equal(8);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(true);
    tl.seek(250);
    expect(ticks).to.equal(10);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(true);
  });

  test('onRender with autoplay: false', () => {
    let callbackCheck = false;
    let renders = 0;

    animate('#target-id', {
      opacity: [.5, 1],
      x: 100,
      scale: 2,
      autoplay: false,
      onRender: () => {
        renders++;
        callbackCheck = true;
      },
    });

    expect(utils.$('#target-id')[0].style.opacity).to.equal('0.5');
    expect(callbackCheck).to.equal(true);
  });

  test('onRender on animation', () => {
    let callbackCheck = false;
    let renders = 0;

    const animation = animate('#target-id', setupAnimationCallBack('onRender', () => { renders++; callbackCheck = true; }));

    expect(callbackCheck).to.equal(false);
    animation.seek(5);
    expect(renders).to.equal(1);
    expect(callbackCheck).to.equal(true);
    animation.seek(9); // delay: 10
    expect(renders).to.equal(2);
    expect(callbackCheck).to.equal(true);
    animation.seek(10); // delay: 10
    expect(renders).to.equal(3);
    expect(callbackCheck).to.equal(true);
    animation.seek(15);
    expect(callbackCheck).to.equal(true);
    expect(renders).to.equal(4);
  });

  test('onRender on timeline', () => {
    let tlCallbackCheck = false;
    let tlAnim1CallbackCheck = false;
    let tlAnim2CallbackCheck = false;

    const tl = createTimeline(setupAnimationCallBack('onRender', () => { tlCallbackCheck = true; }))
    .add('#target-id', setupAnimationCallBack('onRender', () => { tlAnim1CallbackCheck = true; }))
    .add('#target-id', setupAnimationCallBack('onRender', () => { tlAnim2CallbackCheck = true; }))
    .init();

    expect(tlCallbackCheck).to.equal(false);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(5);
    expect(tlCallbackCheck).to.equal(false);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(9); // delay: 10
    expect(tlCallbackCheck).to.equal(false);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(10); // delay: 10
    expect(tlCallbackCheck).to.equal(false);
    expect(tlAnim1CallbackCheck).to.equal(false);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(50);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(false);
    tl.seek(150);
    expect(tlCallbackCheck).to.equal(true);
    expect(tlAnim1CallbackCheck).to.equal(true);
    expect(tlAnim2CallbackCheck).to.equal(true);
  });

  test('onLoop on animation', () => {
    let loops = 0;

    const animation = animate('#target-id', {
      x: 100,
      duration: 80,
      loop: 2,
      loopDelay: 20,
      autoplay: false,
      onLoop: () => loops++,
    });

    animation.seek(5);
    expect(loops).to.equal(0);
    animation.seek(80);
    expect(loops).to.equal(0);
    animation.seek(100);
    expect(loops).to.equal(1);
    animation.seek(180);
    expect(loops).to.equal(1);
    animation.seek(200);
    expect(loops).to.equal(2);
    animation.seek(280);
    expect(loops).to.equal(2);
  });

  test('refresh() inside an onLoop on animation', () => {
    let loops = 0;
    let data = { x: 0 };

    const animation = animate(data, {
      x: () => loops * 10,
      duration: 80,
      loop: 2,
      ease: 'linear',
      loopDelay: 20,
      autoplay: false,
      onLoop: self => {
        loops++;
        self.refresh();
      },
    });

    animation.seek(5);
    expect(loops).to.equal(0);
    expect(data.x).to.equal(0);
    animation.seek(100);
    expect(loops).to.equal(1);
    expect(data.x).to.equal(0);
    animation.seek(140);
    expect(loops).to.equal(1);
    expect(data.x).to.equal(5);
    animation.seek(199);
    expect(loops).to.equal(1);
    expect(data.x).to.equal(10);
    animation.seek(200);
    expect(loops).to.equal(2);
    expect(data.x).to.equal(10);
    animation.seek(240);
    expect(loops).to.equal(2);
    expect(data.x).to.equal(15);
  });

  test('onLoop on timeline', () => {
    let loops = 0;

    const animation = createTimeline({
      loop: 1,
      loopDelay: 20,
      autoplay: false,
      onLoop: () => {loops++},
    })
    .add('#target-id', {
      x: 100,
      duration: 80,
      loop: 1,
      loopDelay: 20,
      onLoop: () => {loops++},
    })
    .init();

    animation.seek(5);
    expect(loops).to.equal(0);
    animation.seek(100);
    expect(loops).to.equal(1);
    animation.seek(180);
    expect(loops).to.equal(1);
    animation.seek(200);
    expect(loops).to.equal(2);
    animation.seek(300);
    expect(loops).to.equal(3);
    animation.seek(380);
    expect(loops).to.equal(3);
    animation.seek(400);
    expect(loops).to.equal(3);
    animation.seek(401);
    expect(loops).to.equal(3);
  });

  test('onPause on animation tween override', resolve => {
    let paused = 0;
    animate('#target-id', {
      y: 200,
      duration: 30,
      onPause: () => paused++,
    })
    animate('#target-id', {
      y: 100,
      duration: 30,
      delay: 10
    })
    .then(() => {
      expect(paused).to.equal(1);
      resolve();
    });
  });

  test('onPause on timeline tween override', resolve => {
    let paused = 0;
    createTimeline({
      onPause: () => paused++,
    })
    .add('#target-id', {
      x: 200,
      duration: 30,
    }, 0)
    .add('#target-id', {
      y: 200,
      duration: 30,
    }, 0)
    createTimeline({
      delay: 10,
    })
    .add('#target-id', {
      x: 100,
      duration: 30,
    }, 0)
    .add('#target-id', {
      y: 100,
      duration: 30,
    }, 0)
    .then(() => {
      expect(paused).to.equal(1);
      resolve();
    });
  });

  for (const kind of ['timer', 'animation', 'timeline']) {
    test(`Runs no onPause on an assignment of a time property of a playing ${kind}`, () => {
      const calls = [];
      const params = { duration: 1000, loop: 1, autoplay: false, onPause: () => calls.push('onPause'), ...logCallbacks(calls) };
      const tickable = kind === 'timer' ? createTimer(params) : kind === 'animation' ? animate({ x: 0 }, { x: 100, ease: 'linear', ...params }) :
        createTimeline(params).add({ x: 0 }, { x: 100, duration: 1000, ease: 'linear' });
      tickable.play();
      try {
        for (const [property, value, time] of [['currentTime', 500, 500], ['progress', .75, 1500], ['iterationCurrentTime', 250, 1250], ['iterationProgress', .5, 1500], ['currentIteration', 0, 0]]) {
          tickable[property] = value;
          expect([tickable.paused, tickable.currentTime]).to.deep.equal([false, time]);
        }
        expect(calls).to.not.include('onPause');
        tickable.pause();
        expect(calls.pop()).to.equal('onPause');
      } finally {
        tickable.cancel();
      }
    });
  }

  for (const kind of ['timer', 'animation', 'timeline']) {
    test(`Runs no onPause when a playing ${kind} with loop true changes direction`, () => {
      const calls = [];
      const params = { duration: 1000, loop: true, autoplay: false, onPause: () => calls.push('onPause'), ...logCallbacks(calls) };
      const tickable = kind === 'timer' ? createTimer(params) : kind === 'animation' ? animate({ x: 0 }, { x: 100, ease: 'linear', ...params }) :
        createTimeline(params).add({ x: 0 }, { x: 100, duration: 1000, ease: 'linear' });
      tickable.seek(250, true).play();
      try {
        tickable.reverse();
        expect([tickable.paused, tickable.reversed, tickable.iterationProgress]).to.deep.equal([false, true, .25]);
        tickable.play();
        expect([tickable.paused, tickable.reversed, tickable.iterationProgress]).to.deep.equal([false, false, .25]);
        tickable.alternate();
        expect([tickable.paused, tickable.reversed, tickable.iterationProgress]).to.deep.equal([false, true, .25]);
        expect(calls).to.not.include('onPause');
        tickable.pause();
        expect(calls.pop()).to.equal('onPause');
      } finally {
        tickable.cancel();
      }
    });
  }

  test('then() on animation', resolve => {
    animate('#target-id', {
      y: 100,
      duration: 30,
    })
    .then(anim => {
      expect(anim.currentTime).to.equal(30);
      resolve();
    });
  });

  test('then() on timeline', resolve => {
    createTimeline()
    .add('#target-id', {
      x: 100,
      duration: 15,
    })
    .add('#target-id', {
      y: 100,
      duration: 15,
    })
    .then(tl => {
      expect(tl.currentTime).to.equal(30);
      resolve();
    });
  });

  test('onBegin, onBeforeUpdate, onUpdate, onRender, onComplete should trigger on 0 duration animation', resolve => {
    let onBeginCheck = false;
    let onBeforeUpdateCheck = false;
    let onUpdateCheck = false;
    let onRenderCheck = false;
    let onCompleteCheck = false;
    let onLoopCheck = false;

    animate('#target-id', {
      translateX: 100,
      duration: 0,
      onBegin: () => { onBeginCheck = true; },
      onBeforeUpdate: () => { onBeforeUpdateCheck = true; },
      onUpdate: () => { onUpdateCheck = true; },
      onRender: () => { onRenderCheck = true; },
      onLoop: () => { onLoopCheck = true; },
      onComplete: () => { onCompleteCheck = true; },
    })
    .then(anim => {
      expect(onBeginCheck).to.equal(true);
      expect(onBeforeUpdateCheck).to.equal(true);
      expect(onUpdateCheck).to.equal(true);
      expect(onRenderCheck).to.equal(true);
      expect(onLoopCheck).to.equal(false);
      expect(onCompleteCheck).to.equal(true);
      expect(anim.began).to.equal(true);
      expect(anim.completed).to.equal(true);
      resolve();
    })
  });

  test('onBegin, onBeforeUpdate, onUpdate, onRender, onComplete should trigger on 0 duration timeline', resolve => {
    let onBeginCheck = 0;
    let onBeforeUpdateCheck = 0;
    let onUpdateCheck = 0;
    let onRenderCheck = 0;
    let onCompleteCheck = 0;
    let onLoopCheck = 0;

    let a1onBeginCheck = 0;
    let a1onBeforeUpdateCheck = 0;
    let a1onUpdateCheck = 0;
    let a1onRenderCheck = 0;
    let a1onCompleteCheck = 0;
    let a1onLoopCheck = 0;

    let a2onBeginCheck = 0;
    let a2onBeforeUpdateCheck = 0;
    let a2onUpdateCheck = 0;
    let a2onRenderCheck = 0;
    let a2onCompleteCheck = 0;
    let a2onLoopCheck = 0;

    createTimeline({
      defaults: { duration: 0 },
      id: 'TL',
      onBegin: () => { onBeginCheck++; },
      onBeforeUpdate: () => { onBeforeUpdateCheck++; },
      onUpdate: () => { onUpdateCheck++; },
      onRender: () => { onRenderCheck++; },
      onLoop: () => { onLoopCheck++; },
      onComplete: () => { onCompleteCheck++; },
    })
    .add('#target-id', {
      translateX: 100,
      id: 'A1',
      onBegin: () => { a1onBeginCheck++; },
      onBeforeUpdate: () => { a1onBeforeUpdateCheck++; },
      onUpdate: () => { a1onUpdateCheck++; },
      onRender: () => { a1onRenderCheck++; },
      onLoop: () => { a1onLoopCheck++; },
      onComplete: () => { a1onCompleteCheck++; },
    })
    .add('#target-id', {
      translateY: 100,
      id: 'A2',
      onBegin: () => { a2onBeginCheck++; },
      onBeforeUpdate: () => { a2onBeforeUpdateCheck++; },
      onUpdate: () => { a2onUpdateCheck++; },
      onRender: () => { a2onRenderCheck++; },
      onLoop: () => { a2onLoopCheck++; },
      onComplete: () => { a2onCompleteCheck++; },
    })
    .then(tl => {
      expect(onBeginCheck).to.equal(1);
      expect(onBeforeUpdateCheck).to.equal(1);
      expect(onUpdateCheck).to.equal(1);
      expect(onRenderCheck).to.equal(1);
      expect(onLoopCheck).to.equal(0);
      expect(onCompleteCheck).to.equal(1);
      expect(tl.began).to.equal(true);
      expect(tl.completed).to.equal(true);

      expect(a1onBeginCheck).to.equal(1);
      expect(a1onBeforeUpdateCheck).to.equal(1);
      expect(a1onUpdateCheck).to.equal(1);
      expect(a1onRenderCheck).to.equal(1);
      expect(a1onLoopCheck).to.equal(0);
      expect(a1onCompleteCheck).to.equal(1);

      expect(a2onBeginCheck).to.equal(1);
      expect(a2onBeforeUpdateCheck).to.equal(1);
      expect(a2onUpdateCheck).to.equal(1);
      expect(a2onRenderCheck).to.equal(1);
      expect(a2onLoopCheck).to.equal(0);
      expect(a2onCompleteCheck).to.equal(1);
      resolve();
    })

  });

  test('Callbacks order execution', () => {

    let value = 0;

    const animation = animate('#target-id', {
      translateX: 100,
      autoplay: false,
      onBegin: () => { value = 2; },
      onBeforeUpdate: () => { value *= 3; },
      onRender: () => { value += 4; },
      onUpdate: () => { value += 10; },
      onComplete: () => { value /= 20; },
    });

    expect(value).to.equal(0);

    animation.seek(animation.duration);

    expect(value).to.equal(1);

  });

  test('Orders timeline callbacks across forward and backward seeks', () => {
    const calls = [];
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false })
      .add(target, { x: 100, duration: 100, ease: 'linear' })
      .call(() => calls.push('first'), 25)
      .call(() => calls.push('second'), 75);
    timeline.seek(100);
    expect(calls.splice(0)).to.deep.equal(['first', 'second']);
    timeline.seek(50);
    expect(calls.splice(0)).to.deep.equal(['second']);
    expect(target.x).to.equal(50);
    timeline.seek(0);
    expect(calls.splice(0)).to.deep.equal(['first']);
    timeline.seek(100);
    calls.length = 0;
    timeline.seek(0);
    expect(calls.splice(0)).to.deep.equal(['second', 'first']);
    timeline.cancel();
  });

  test('Passes the instance as callback context and argument', () => {
    const calls = [];
    function onUpdate(self) { calls.push([this, self]); }
    const timer = createTimer({ duration: 100, autoplay: false, onUpdate });
    const animation = animate({ x: 0 }, { x: 100, duration: 100, autoplay: false, onUpdate });
    const timeline = createTimeline({ autoplay: false, onUpdate }).add({ x: 0 }, { x: 100, duration: 100 });
    calls.length = 0;
    for (const instance of [timer, animation, timeline]) {
      instance.seek(50);
      const [context, argument] = calls.pop();
      expect(context).to.equal(instance);
      expect(argument).to.equal(instance);
      instance.cancel();
    }
  });

  test('Passes the containing timeline to an unbound call callback', () => {
    class CustomTimeline extends Timeline { customValue = 42; }
    const timeline = new CustomTimeline({ autoplay: false });
    let calls = 0;
    timeline.call(function(self) {
      expect(this).to.equal(undefined);
      expect(self).to.equal(timeline);
      expect(self.customValue).to.equal(42);
      calls++;
    }, 50).seek(100);
    expect(calls).to.equal(1);
    timeline.cancel();
  });

  test('Calls a call again on a forward pass after a muted backward render', () => {
    const calls = [];
    const timeline = createTimeline({ autoplay: false })
    .call(() => calls.push(500), 500)
    .add({ x: 0 }, { x: 1, duration: 1000 }, 0);
    timeline.seek(1000);
    timeline.seek(0, true);
    timeline.seek(600);
    expect(calls).to.deep.equal([500, 500]);
    timeline.seek(1000);
    timeline.revert();
    timeline.seek(600);
    expect(calls).to.deep.equal([500, 500, 500]);
    timeline.cancel();
  });

  test('Calls every call of a loop on a seek to the end of that loop', () => {
    const calls = [];
    const timeline = createTimeline({ autoplay: false, loop: 1 })
    .call(() => calls.push(0), 0)
    .call(() => calls.push(100), 100)
    .call(() => calls.push(200), 200);
    timeline.seek(200);
    expect(calls).to.deep.equal([0, 100, 200, 0]);
    timeline.cancel();
  });

  for (const kind of ['timer', 'animation', 'timeline']) {
    for (const reversed of [false, true]) {
      test(`Mutes ${kind} callbacks across alternating seeks starting ${reversed ? 'reversed' : 'forward'}`, async () => {
        const calls = [];
        const callbacks = Object.fromEntries(['onBegin', 'onBeforeUpdate', 'onUpdate', 'onRender', 'onLoop', 'onComplete', 'onPause']
          .map(name => [name, () => calls.push(name)]));
        const target = { x: 0 };
        const params = { autoplay: false, duration: 100, loop: 2, alternate: true, reversed, ...callbacks };
        const instance = kind === 'timer' ? createTimer(params) : kind === 'animation' ?
          animate(target, { ...params, x: [0, 100], ease: 'linear' }) :
          createTimeline(params).add(target, { x: [0, 100], duration: 100, ease: 'linear', ...callbacks });
        calls.length = 0;
        let resolutions = 0;
        const done = instance.then(() => { resolutions++; });
        try {
          for (const [time, value] of [[25, 25], [125, 75], [225, 25], [300, 100]]) {
            instance.seek(time, true);
            expect(calls).to.deep.equal([]);
            expect(instance.currentTime).to.equal(time);
            if (kind !== 'timer') expect(target.x).to.equal(reversed ? 100 - value : value);
          }
          expect(instance.completed).to.equal(true);
          expect(resolutions).to.equal(0);
          instance.seek(125, true).seek(0, true);
          expect(calls).to.deep.equal([]);
          expect(instance.completed).to.equal(false);
          instance.seek(25);
          expect(calls.includes('onBegin')).to.equal(true);
          if (kind !== 'timer') expect(target.x).to.equal(reversed ? 75 : 25);
          instance.seek(instance.duration);
          await done;
          expect(resolutions).to.equal(1);
          expect(calls.includes('onComplete')).to.equal(true);
        } finally {
          instance.cancel();
        }
      });
    }
  }

  test('Calls onBegin once on a child with a negative delay later in its timeline', () => {
    let begins = 0;
    const timeline = createTimeline({ autoplay: false })
    .add({ y: 0 }, { y: 1, duration: 1000 }, 0)
    .add({ x: 0 }, { x: 1, duration: 100, delay: -50, onBegin: () => begins++ }, 500);
    for (let time = 10; time <= 1000; time += 10) timeline.seek(time);
    expect(begins).to.equal(1);
    timeline.cancel();
  });

  test('Runs no call on the seek after a muted seek past it', () => {
    const calls = [];
    const timeline = createTimeline({ autoplay: false })
    .call(() => calls.push(500), 500)
    .add({ x: 0 }, { x: 1, duration: 1000 }, 0);
    timeline.seek(600, true);
    timeline.seek(900);
    expect(calls).to.deep.equal([]);
    timeline.cancel();
  });

  test('Runs a call of a looped 0 ms timeline once per loop', () => {
    let calls = 0;
    const timeline = createTimeline({ autoplay: false, loop: 1 })
    .call(() => calls++, 0);
    timeline.seek(timeline.duration);
    expect(calls).to.equal(2);
    timeline.cancel();
  });

  test('Runs the update callbacks of a child on a seek back across it', () => {
    const calls = [];
    const target = { x: 0 };
    const callbacks = Object.fromEntries(['onBegin', 'onBeforeUpdate', 'onRender', 'onUpdate', 'onLoop', 'onComplete']
      .map(name => [name, () => calls.push(`${name} ${target.x}`)]));
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add({ duration: 1000 })
    .add(target, { x: 100, duration: 400, ...callbacks })
    .add({ duration: 1000 });
    timeline.seek(2400);
    calls.length = 0;
    timeline.seek(1);
    expect(calls).to.deep.equal(['onBeforeUpdate 100', 'onRender 0', 'onUpdate 0']);
    timeline.cancel();
  });

  test('Runs the update callbacks of a child on a seek back to 0', () => {
    // The first time is inside the child, the second one is after it.
    for (const [time, value] of [[1200, 50], [2400, 100]]) {
      const calls = [];
      const target = { x: 0 };
      const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add({ duration: 1000 })
      .add(target, { x: 100, duration: 400, ...logCallbacks(calls) })
      .add({ duration: 1000 });
      timeline.seek(time);
      expect(target.x).to.equal(value);
      calls.length = 0;
      timeline.seek(0).seek(0);
      expect(target.x).to.equal(0);
      expect(calls).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate']);
      timeline.cancel();
    }
  });

  test('Runs the update callbacks of a timeline on a seek back to 0', () => {
    const calls = [];
    const timeline = createTimeline({ autoplay: false, ...logCallbacks(calls) })
    .add({ x: 0 }, { x: 100, duration: 400 }, 1000);
    timeline.seek(1200);
    calls.length = 0;
    timeline.seek(0).seek(0);
    expect(calls).to.deep.equal(['onBeforeUpdate', 'onUpdate', 'onRender']);
    timeline.cancel();
  });

  test('Runs the update callbacks of an animation on a seek back to 0', () => {
    const calls = [];
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 400, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    // The times are inside the animation, on its end and after it.
    for (const time of [200, 400, 800]) {
      animation.seek(time);
      calls.length = 0;
      animation.seek(0).seek(0);
      expect(target.x).to.equal(0);
      expect(calls).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate']);
    }
    animation.cancel();
  });

  test('Runs onRender of an animation with keyframes on a seek back to 0', () => {
    const values = [];
    const target = { x: 0 };
    const animation = animate(target, { x: [{ to: 50 }, { to: 100 }], duration: 400, ease: 'linear', autoplay: false, onRender: () => values.push(target.x) });
    animation.seek(300);
    values.length = 0;
    animation.seek(0).seek(0);
    expect(values).to.deep.equal([0]);
    animation.cancel();
  });

  test('Measures the deltaTime of a seek back to 0 from the previous time', () => {
    const deltaTimes = [];
    const timer = createTimer({ duration: 400, autoplay: false, onUpdate: self => deltaTimes.push(self.deltaTime) });
    timer.seek(300).seek(100).seek(0);
    expect(deltaTimes).to.deep.equal([300, -200, -100]);
    timer.cancel();
  });

  test('Reads the deltaTime of a new timer after a reset', () => {
    const timer = createTimer({ duration: 1000, delay: 100, autoplay: false });
    const newDeltaTime = timer.deltaTime;
    timer.seek(232).seek(248);
    expect(timer.deltaTime).to.equal(16);
    timer.reset();
    expect(timer.deltaTime).to.equal(newDeltaTime);
    timer.cancel();
  });

  test('Reads the deltaTime of a new timeline and of new children after a reset', () => {
    const timeline = createTimeline({ autoplay: false })
    .add({ x: 0 }, { x: 100, duration: 500 })
    .add({ y: 0 }, { y: 100, duration: 500 });
    const tickables = [timeline, timeline._head, timeline._tail];
    const newDeltaTimes = tickables.map(tickable => tickable.deltaTime);
    timeline.seek(652);
    expect(tickables.map(tickable => tickable.deltaTime)).to.deep.equal([652, 500, 152]);
    timeline.reset();
    expect(tickables.map(tickable => tickable.deltaTime)).to.deep.equal(newDeltaTimes);
    timeline.cancel();
  });

  test('Runs the update callbacks of a set on a seek back before it', () => {
    const calls = [];
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false })
    .add({ duration: 1000 })
    .set(target, { x: 100, ...logCallbacks(calls) }, 500);
    timeline.seek(600);
    expect(target.x).to.equal(100);
    calls.length = 0;
    timeline.seek(400);
    expect(target.x).to.equal(0);
    expect(calls).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate', 'onComplete']);
    timeline.cancel();
  });

  test('Calls onUpdate of a child with its start value on the way back of an alternate timeline', () => {
    const values = [];
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, loop: 1, alternate: true, defaults: { ease: 'linear' } })
    .add({ duration: 100 })
    .add(target, { x: 100, duration: 100, onUpdate: () => values.push(target.x) })
    .add({ duration: 100 });
    for (const time of [150, 350, 450, 550, 600]) timeline.seek(time);
    expect(values).to.deep.equal([50, 100, 50, 0]);
    timeline.cancel();
  });

  test('Calls onUpdate of a child with its start value when its timeline loops', () => {
    const values = [];
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, loop: 1, defaults: { ease: 'linear' } })
    .add({ duration: 100 })
    .add(target, { x: 100, duration: 100, onUpdate: () => values.push(target.x) })
    .add({ duration: 100 });
    for (const time of [150, 250, 310, 350]) timeline.seek(time);
    expect(values).to.deep.equal([50, 100, 0]);
    timeline.cancel();
  });

  test('Runs no update callback on a seek that stays at or before the start', () => {
    const calls = [];
    const animation = animate({ x: 0 }, { x: 100, duration: 400, delay: 100, autoplay: false, ...logCallbacks(calls) });
    for (const time of [0, -50, 0, -100, 0]) animation.seek(time);
    // The child starts at 1100, after its delay.
    const timeline = createTimeline({ autoplay: false })
    .add({ x: 0 }, { x: 100, duration: 400, delay: 100, ...logCallbacks(calls) }, 1000)
    .add({ duration: 2000 }, 0);
    for (const time of [500, 1050, 1100, 1000, 1100, 0]) timeline.seek(time);
    expect(calls).to.deep.equal([]);
    animation.cancel();
    timeline.cancel();
  });

  test('Runs no update callback of a child with a negative delay before its start', () => {
    const calls = [];
    // The child starts at 950, the timeline did not render it yet.
    const timeline = createTimeline({ autoplay: false })
    .add({ duration: 1000 })
    .add({ x: 0 }, { x: 100, duration: 400, delay: -50, ...logCallbacks(calls) }, 1000);
    for (const time of [500, 0, 900]) timeline.seek(time);
    expect(calls).to.deep.equal([]);
    timeline.cancel();
  });

  test('Runs no callback on a muted seek, a reset, an init or a revert back to 0', () => {
    const calls = [];
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, ...logCallbacks(calls) })
    .add(target, { x: 100, duration: 400, ease: 'linear', ...logCallbacks(calls) }, 1000);
    for (const moveBack of [() => timeline.seek(0, true), () => timeline.reset(), () => timeline.init(), () => timeline.revert()]) {
      timeline.seek(1200);
      expect(target.x).to.equal(50);
      calls.length = 0;
      moveBack();
      expect(target.x).to.equal(0);
      expect(calls).to.deep.equal([]);
    }
  });

  test('Runs no update callback on a timeline without children', () => {
    const calls = [];
    const timeline = createTimeline(logCallbacks(calls));
    timeline.seek(100).seek(0);
    expect(calls).to.deep.equal([]);
    timeline.cancel();
  });

  test('Runs no onBegin and no onComplete of a set before the playhead after a loop next to a synced timeline', () => {
    const calls = [];
    const target = { y: 0 };
    const synced = createTimeline({ autoplay: false }).add({ z: 0 }, { z: 1, duration: 400 });
    const timeline = createTimeline({ autoplay: false, loop: 1 })
    .sync(synced, 0)
    .set(target, { y: 40, onBegin: () => calls.push('onBegin'), onComplete: () => calls.push('onComplete') }, 100)
    .set(target, { y: 7 }, 600)
    .add({ duration: 800 }, 0);
    timeline.seek(750);
    calls.length = 0;
    // The second iteration starts at 800, so the playhead stops 50 ms before the set.
    timeline.seek(850);
    expect(target.y).to.equal(0);
    expect(calls).to.deep.equal([]);
    timeline.cancel();
    synced.cancel();
  });

  test('Calls onComplete of a set one time on a seek back across a loop next to a synced timeline', () => {
    let completions = 0;
    const target = { y: 0 };
    const synced = createTimeline({ autoplay: false }).add({ z: 0 }, { z: 1, duration: 400 });
    const timeline = createTimeline({ autoplay: false, loop: 1 })
    .set(target, { y: 40 }, 0)
    .set(target, { y: 7, onBeforeUpdate: () => {}, onComplete: () => completions++ }, 250)
    .add({ duration: 800 }, 0)
    .sync(synced, 400);
    timeline.seek(1600);
    completions = 0;
    // The playhead goes back over the set in the second iteration and stops after it in the first one.
    timeline.seek(500);
    expect(target.y).to.equal(7);
    expect(completions).to.equal(1);
    timeline.cancel();
    synced.cancel();
  });

  test('Runs no callback of a synced child on a muted seek, a reset, an init or a revert of its timeline', () => {
    const calls = [];
    const target = { x: 0, y: 0 };
    const syncedTimeline = createTimeline({ autoplay: false, ...logCallbacks(calls) })
    .add(target, { x: 100, duration: 400, ease: 'linear', ...logCallbacks(calls) });
    const syncedAnimation = animate(target, { y: 100, duration: 400, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    const syncedTimer = createTimer({ duration: 400, autoplay: false, ...logCallbacks(calls) });
    // The sync moves the animation back to its start.
    syncedAnimation.seek(200, true);
    const timeline = createTimeline({ autoplay: false }).sync([syncedTimeline, syncedAnimation, syncedTimer], 100);
    expect(target.y).to.equal(0);
    for (const moveBack of [() => timeline.seek(0, true), () => timeline.reset(), () => timeline.init()]) {
      timeline.seek(300, true);
      expect([target.x, target.y, syncedTimer.currentTime]).to.deep.equal([50, 50, 200]);
      moveBack();
      expect([target.x, target.y, syncedTimer.currentTime]).to.deep.equal([0, 0, 0]);
    }
    timeline.seek(300, true);
    // The revert moves the animation to its time before the sync.
    timeline.revert();
    expect([target.x, target.y, syncedTimer.currentTime]).to.deep.equal([0, 50, 0]);
    expect(calls).to.deep.equal([]);
  });

  test('Runs the callbacks of a synced animation on a seek of its timeline in both directions', () => {
    const calls = [];
    const target = { x: 0 };
    const synced = animate(target, { x: 100, duration: 400, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    const timeline = createTimeline({ autoplay: false }).sync(synced, 100);
    timeline.seek(300);
    expect(calls.splice(0)).to.deep.equal(['onBegin', 'onBeforeUpdate', 'onRender', 'onUpdate']);
    timeline.seek(200);
    expect(calls.splice(0)).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate']);
    timeline.seek(0);
    expect(target.x).to.equal(0);
    expect(calls.splice(0)).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate']);
    timeline.seek(600);
    expect(calls.splice(0)).to.deep.equal(['onBegin', 'onBeforeUpdate', 'onRender', 'onUpdate', 'onComplete']);
    timeline.cancel();
    synced.cancel();
  });

  test('Keeps the began and completed state of a synced animation after a muted seek of its timeline', () => {
    const calls = [];
    const target = { x: 0 };
    const synced = animate(target, { x: 100, duration: 400, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    const timeline = createTimeline({ autoplay: false }).add({ duration: 1000 }).sync(synced, 100);
    // The muted seeks begin the animation, complete it and move it back to its start.
    timeline.seek(300, true).seek(350);
    timeline.seek(600, true).seek(700);
    timeline.seek(0, true).seek(300);
    expect(calls).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate', 'onBegin', 'onBeforeUpdate', 'onRender', 'onUpdate']);
    expect(target.x).to.equal(50);
    timeline.cancel();
    synced.cancel();
  });

  test('Runs no callback of an animation synced two times on a muted seek of its timeline', () => {
    const calls = [];
    const target = { x: 0 };
    const synced = animate(target, { x: 100, duration: 400, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    // The second sync takes the currentTime from the first one, so both children leave the simple tween walk.
    const timeline = createTimeline({ autoplay: false }).sync(synced, 0).sync(synced, 600);
    timeline.seek(300, true).seek(800, true);
    expect(target.x).to.equal(50);
    expect(calls).to.deep.equal([]);
    timeline.seek(900);
    expect(target.x).to.equal(75);
    expect(calls).to.deep.equal(['onBeforeUpdate', 'onRender', 'onUpdate']);
    timeline.cancel();
    synced.cancel();
  });

  test('Seeks a timer only from the tween of its currentTime on a muted seek of a timeline that animates it', () => {
    const calls = [];
    const timer = createTimer({ duration: 400, autoplay: false, ...logCallbacks(calls) });
    const timeline = createTimeline({ autoplay: false })
    .add(timer, { currentTime: [0, 400], speed: [1, 2], duration: 400, ease: 'linear' }, 100);
    timeline.seek(300, true);
    expect([timer.currentTime, timer.speed]).to.deep.equal([200, 1.5]);
    expect(calls).to.deep.equal([]);
    timeline.seek(400);
    expect([timer.currentTime, timer.speed]).to.deep.equal([300, 1.75]);
    expect(calls).to.deep.equal(['onBeforeUpdate', 'onUpdate']);
    timeline.cancel();
    timer.cancel();
  });

  test('Runs no callback of an array of targets when a muted timeline animates their currentTime', () => {
    const calls = [];
    const target = { x: 0 };
    const timerA = createTimer({ duration: 1000, autoplay: false, ...logCallbacks(calls) });
    const timerB = createTimer({ duration: 1000, autoplay: false, ...logCallbacks(calls) });
    const timerC = createTimer({ duration: 1000, autoplay: false, ...logCallbacks(calls) });
    const animation = animate(target, { x: 100, duration: 1000, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    const timeline = createTimeline({ autoplay: false })
    .add([timerA, timerB, animation], { currentTime: [0, 1000], duration: 1000, ease: 'linear' })
    .sync(timerC, 0);
    const times = () => [timerA.currentTime, timerB.currentTime, timerC.currentTime, target.x];
    timeline.seek(300, true);
    expect(times()).to.deep.equal([300, 300, 300, 30]);
    timeline.init();
    expect(times()).to.deep.equal([0, 0, 0, 0]);
    timeline.seek(300, true);
    timeline.revert();
    expect(times()).to.deep.equal([0, 0, 0, 0]);
    expect(calls).to.deep.equal([]);
    [timerA, timerB, timerC, animation].forEach(tickable => tickable.cancel());
  });

  test('Runs no callback of a timer on a muted seek of a timeline that animates its currentTime with the keyframes parameter', () => {
    const calls = [];
    const timer = createTimer({ duration: 1000, autoplay: false, ...logCallbacks(calls) });
    const timeline = createTimeline({ autoplay: false })
    .add([timer], { keyframes: [{ currentTime: 500 }, { currentTime: 1000 }], duration: 1000, ease: 'linear' });
    timeline.seek(300, true);
    expect(timer.currentTime).to.equal(300);
    expect(calls).to.deep.equal([]);
    timeline.cancel();
    timer.cancel();
  });

  test('Runs no onPause of a playing synced timer when its timeline seeks it', () => {
    const calls = [];
    const timer = createTimer({ duration: 1000, autoplay: false, onPause: () => calls.push('onPause'), ...logCallbacks(calls) });
    const timeline = createTimeline({ autoplay: false }).sync(timer, 0);
    timer.play();
    try {
      timeline.seek(300, true);
      expect([timer.paused, timer.currentTime]).to.deep.equal([false, 300]);
      expect(calls).to.deep.equal([]);
      timeline.seek(400);
      expect([timer.paused, timer.currentTime]).to.deep.equal([false, 400]);
      expect(calls.splice(0)).to.deep.equal(['onBeforeUpdate', 'onUpdate']);
      timeline.revert();
      expect([timer.paused, timer.currentTime]).to.deep.equal([false, 0]);
      expect(calls).to.deep.equal([]);
    } finally {
      timeline.cancel();
      timer.cancel();
    }
  });

  test('Runs the callbacks of a synced animation on a seek that runs during a muted seek of another timeline', () => {
    const calls = [];
    const synced = animate({ x: 0 }, { x: 100, duration: 400, ease: 'linear', autoplay: false, ...logCallbacks(calls) });
    const inner = createTimeline({ autoplay: false }).sync(synced, 0);
    let seeksInner = false;
    // The modifier runs during the muted seek of the outer timeline and seeks the inner one with its callbacks.
    const outer = createTimeline({ autoplay: false })
    .add({ x: 0 }, { x: 100, duration: 400, ease: 'linear', modifier: x => { if (seeksInner) inner.seek(x * 4); return x; } });
    seeksInner = true;
    outer.seek(50, true);
    expect(synced.currentTime).to.equal(50);
    expect(calls).to.deep.equal(['onBegin', 'onBeforeUpdate', 'onRender', 'onUpdate']);
    outer.cancel();
    inner.cancel();
    synced.cancel();
  });

});
