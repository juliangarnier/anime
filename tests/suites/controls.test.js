import {
  expect,
  getChildAtIndex,
  getTweenDelay,
  forEachChildren,
} from '../utils.js';

import {
  animate,
  createTimeline,
  createTimer,
  Timer,
  utils,
} from '../../dist/modules/index.js';

import {
  minValue,
} from '../../dist/modules/core/consts.js';

import { registerAdapter } from '../../dist/modules/adapters/index.js';

/** @import { JSAnimation } from '../../dist/modules/index.js' */

suite('Controls', () => {
  test('Alternate the direction of an animation', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let hasReversed = false;
    animate($target, {
      translateX: 100,
      duration: 100,
      delay: 50,
      onUpdate: self => {
        if (self.currentTime >= 100 * .75 && !hasReversed) {
          hasReversed = true;
          const timeStamp = self.currentTime;
          self.alternate();
          setTimeout(() => {
            expect(self.currentTime).to.be.below(timeStamp);
            resolve();
          }, 33);
        }
      },
    });
  });

  test('Alternate the direction of a reversed animation', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let hasReversed = false;
    animate($target, {
      translateX: 100,
      duration: 100,
      delay: 50,
      reversed: true,
      onUpdate: self => {
        if (!hasReversed) {
          hasReversed = true;
          const timeStamp = self.currentTime;
          self.alternate();
          setTimeout(() => {
            expect(self.currentTime).to.be.above(timeStamp);
            resolve();
          }, 33);
        }
      },
    });
  });

  test('Alternate the direction of a looped animation', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let hasReversed = false;
    animate($target, {
      translateX: 100,
      duration: 100,
      delay: 50,
      loop: 3,
      onUpdate: self => {
        if (self.currentTime >= (100 * 2.5) && !hasReversed) {
          hasReversed = true;
          const timeStamp = self.currentTime;
          self.alternate();
          setTimeout(() => {
            expect(self.currentTime).to.be.below(timeStamp);
            expect(self.currentIteration).to.equal(1);
            resolve();
          }, 33);
        }
      },
    });
  });

  test('Alternate the direction of a looped alternate animation', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let hasReversed = false;
    animate($target, {
      translateX: 100,
      duration: 100,
      delay: 50,
      loop: 3,
      alternate: true,
      onUpdate: self => {
        if (self.currentTime >= (100 * 2.5) && !hasReversed) {
          hasReversed = true;
          const timeStamp = self.currentTime;
          self.alternate();
          setTimeout(() => {
            expect(self.currentTime).to.be.below(timeStamp);
            expect(self.currentIteration).to.equal(1);
            resolve();
          }, 33);
        }
      },
    });
  });

  test('Alternate the direction of a looped alternate reversed animation with odd iteration count', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let hasReversed = false;
    animate($target, {
      translateX: 100,
      duration: 100,
      delay: 50,
      loop: 3,
      alternate: true,
      reversed: true,
      onUpdate: self => {
        if (self.currentTime >= (100 * 2.5) && !hasReversed) {
          hasReversed = true;
          const timeStamp = self.currentTime;
          self.alternate();
          setTimeout(() => {
            expect(self.currentTime).to.be.below(timeStamp);
            expect(self.currentIteration).to.equal(1);
            resolve();
          }, 33);
        }
      },
    });
  });

  test('Alternate the direction of a looped alternate reversed animation with even iteration count', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let hasReversed = false;
    animate($target, {
      translateX: 100,
      duration: 100,
      delay: 100,
      loop: 2,
      alternate: true,
      reversed: true,
      onUpdate: self => {
        if (self.currentTime >= (100 * 1.5) && !hasReversed) {
          hasReversed = true;
          const timeStamp = self.currentTime;
          self.alternate();
          setTimeout(() => {
            expect(self.currentTime).to.be.above(timeStamp);
            expect(self.currentIteration).to.equal(1);
            resolve();
          }, 40);
        }
      },
    });
  });

  test('Complete a timer', () => {
    const timer1 = createTimer({ duration: 1000 });
    timer1.complete();
    expect(timer1._cancelled).to.equal(1);
    expect(timer1.paused).to.equal(true);
    expect(timer1.currentTime).to.equal(1000);
  });

  test('Complete an animation', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.style.height = '100px';
    const animation1 = animate($target, {
      width: 32,
      height: 200,
      ease: 'linear',
    });
    animation1.complete();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.paused).to.equal(true);
    expect(animation1.currentTime).to.equal(1000);
    expect($target.getAttribute('style')).to.equal('height: 200px; width: 32px;');
  });

  test('Complete a timeline', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.style.height = '100px';
    $target.style.transform = 'translateY(100px)';
    const tl = createTimeline({defaults: {ease: 'linear'}})
    .add($target, {
      width: 32,
      height: 200,
    })
    .add($target, {
      width: 64,
      height: 400,
      translateX: 200,
      translateY: 200,
    });
    tl.complete();
    expect(tl._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 0)._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 1)._cancelled).to.equal(1);
    expect(tl.paused).to.equal(true);
    expect(getChildAtIndex(tl, 0).paused).to.equal(true);
    expect(getChildAtIndex(tl, 1).paused).to.equal(true);
    expect(tl.currentTime).to.equal(tl.duration);
    expect(getChildAtIndex(tl, 0).currentTime).to.equal(getChildAtIndex(tl, 0).duration);
    expect(getChildAtIndex(tl, 1).currentTime).to.equal(getChildAtIndex(tl, 1).duration);
    expect($target.getAttribute('style')).to.equal('height: 400px; transform: translate(200px, 200px); width: 64px;');
  });

  test('Cancel a timer', () => {
    const timer1 = createTimer({ duration: 1000 });
    timer1.seek(500).cancel();
    expect(timer1._cancelled).to.equal(1);
    expect(timer1.paused).to.equal(true);
  });

  test('Cancel an animation', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.style.height = '100px';
    const animation1 = animate($target, {
      width: 32,
      height: 200,
      ease: 'linear',
    });
    animation1.seek(500).cancel();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.paused).to.equal(true);
    expect($target.getAttribute('style')).to.equal('height: 150px; width: 24px;');
  });

  test('Cancel an animation twice keeps the target composition alive', () => {
    const target = { x: 0 };
    const animation1 = animate(target, { x: 100, duration: 50 });
    animation1.cancel();
    const animation2 = animate(target, { x: 50, duration: 50 });
    // The stale second cancel runs while animation2's tween sits in the siblings list, a second
    // sibling removal would null the lookup and hide animation2 from later compositions.
    animation1.cancel();
    const animation3 = animate(target, { x: 200, duration: 50 });
    expect(animation2._cancelled).to.equal(1);
    expect(animation2.paused).to.equal(true);
    expect(animation3.paused).to.equal(false);
  });

  test('Cancel a timeline', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.style.height = '100px';
    $target.style.transform = 'translateY(100px)';
    const tl = createTimeline({defaults: {ease: 'linear'}})
    .add($target, {
      width: 32,
      height: 200,
    })
    .add($target, {
      width: 64,
      height: 400,
      translateX: 200,
      translateY: 200,
    });
    tl.seek(1000);
    tl.cancel();
    expect(tl._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 0)._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 1)._cancelled).to.equal(1);
    expect(tl.paused).to.equal(true);
    expect(getChildAtIndex(tl, 0).paused).to.equal(true);
    expect(getChildAtIndex(tl, 1).paused).to.equal(true);
    expect($target.getAttribute('style')).to.equal('height: 200px; transform: translate(0px, 100px); width: 32px;');
  });

  test('Revert a timeline', () => {
    const timer1 = createTimer({ duration: 1000 });
    timer1.seek(500);
    timer1.revert();
    expect(timer1._cancelled).to.equal(1);
    expect(timer1.paused).to.equal(true);
  });

  test('Revert an animation with CSS properties', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      width: 200,
      height: 200,
    });
    animation1.seek(500);
    animation1.revert();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.paused).to.equal(true);
    expect($target.getAttribute('style')).to.equal(null);
  });

  test('Revert an animation with Transforms properties', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      translateX: 200,
      translateY: 200,
    });
    animation1.seek(500);
    animation1.revert();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.paused).to.equal(true);
    expect($target.getAttribute('style')).to.equal(null);
  });

  test('Revert an animation with CSS properties with existing inline styles and clean newly added inline styles', () => {
    const targets = document.querySelectorAll('.target-class');
    const cssText = [];
    targets.forEach(($target, i) => {
      const targetStyle = /** @type {HTMLElement} */($target).style;
      targetStyle.borderRadius = `${i * 10}%`;
      cssText[i] = targetStyle.cssText;
    });
    const animation1 = animate(targets, {
      borderRadius: '50%',
      width: 200,
      height: 200,
    });
    animation1.seek(500);
    animation1.revert();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.paused).to.equal(true);
    targets.forEach(($target, i) => {
      const targetStyle = /** @type {HTMLElement} */($target).style;
      expect(targetStyle.cssText).to.equal(cssText[i]);
    });
  });

  test('Revert an animation with transform properties with existing inline styles and clean newly added inline styles', () => {
    const targets = document.querySelectorAll('.target-class');
    const cssText = [];
    targets.forEach(($target, i) => {
      const targetStyle = /** @type {HTMLElement} */($target).style;
      targetStyle.borderRadius = `${i * 10}%`;
      cssText[i] = targetStyle.cssText;
    });
    const animation1 = animate(targets, {
      translateX: 200,
      translateY: 200,
    });
    animation1.seek(500);
    animation1.revert();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.paused).to.equal(true);
    targets.forEach(($target, i) => {
      const targetStyle = /** @type {HTMLElement} */($target).style;
      expect(targetStyle.cssText).to.equal(cssText[i]);
    });
  });

  test('Revert a timeline and and clean inline styles', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline({defaults: {ease: 'linear'}})
    .add($target, {
      width: 32,
      height: 200,
    })
    .add($target, {
      width: 64,
      height: 400,
      translateX: 200,
      translateY: 200,
    });
    tl.seek(1500);
    tl.revert();
    expect(tl._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 0)._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 1)._cancelled).to.equal(1);
    expect(tl.paused).to.equal(true);
    expect(getChildAtIndex(tl, 0).paused).to.equal(true);
    expect(getChildAtIndex(tl, 1).paused).to.equal(true);
    expect($target.getAttribute('style')).to.equal(null);
  });

  test('Revert a timeline with existing inline styles and clean newly added inline styles', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.style.height = '100px';
    $target.style.transform = 'translateY(100px)';
    const tl = createTimeline({defaults: {ease: 'linear'}})
    .add($target, {
      width: 32,
      height: 200,
    })
    .add($target, {
      width: 64,
      height: 400,
      translateX: 200,
      translateY: 200,
    });
    tl.seek(1500);
    tl.revert();
    expect(tl._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 0)._cancelled).to.equal(1);
    expect(getChildAtIndex(tl, 1)._cancelled).to.equal(1);
    expect(tl.paused).to.equal(true);
    expect(getChildAtIndex(tl, 0).paused).to.equal(true);
    expect(getChildAtIndex(tl, 1).paused).to.equal(true);
    expect($target.getAttribute('style')).to.equal('transform: translateY(100px); height: 100px;');
  });

  test('Reset a playing animation', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      translateX: 200,
      translateY: 200,
      autoplay: false,
      duration: 1000,
      loop: 1
    });
    expect(animation1.currentTime).to.equal(0);
    // expect(animation1.progress).to.equal(0);
    expect(animation1.paused).to.equal(true);
    expect(animation1.began).to.equal(false);
    expect(animation1.completed).to.equal(false);
    expect(animation1.currentIteration).to.equal(0);
    animation1.seek(1500);
    animation1.resume();
    expect(animation1.currentTime).to.equal(1500);
    // expect(animation1.progress).to.equal(.75);
    expect(animation1.paused).to.equal(false);
    expect(animation1.began).to.equal(true);
    expect(animation1.completed).to.equal(false);
    expect(animation1.currentIteration).to.equal(1);
    animation1.pause();
    animation1.seek(2000);
    expect(animation1.currentTime).to.equal(2000);
    // expect(animation1.progress).to.equal(1);
    expect(animation1.paused).to.equal(true);
    expect(animation1.began).to.equal(true);
    expect(animation1.completed).to.equal(true);
    expect(animation1.currentIteration).to.equal(1);
    animation1.seek(500);
    animation1.resume();
    animation1.reset();
    expect(animation1.currentTime).to.equal(0);
    // expect(animation1.progress).to.equal(0);
    expect(animation1.paused).to.equal(true);
    expect(animation1.began).to.equal(false);
    expect(animation1.completed).to.equal(false);
    expect(animation1.currentIteration).to.equal(0);
    animation1.pause();
  });

  test('Reset a playing timeline', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline({
      autoplay: false,
      duration: 1000,
      loop: 1
    })
    .add($target, {
      width: 32,
      height: 200,
    })
    .add($target, {
      width: 64,
      height: 400,
      translateX: 200,
      translateY: 200,
    });

    expect(tl.currentTime).to.equal(0);
    expect(tl.progress).to.equal(0);
    expect(tl.paused).to.equal(true);
    expect(tl.began).to.equal(false);
    expect(tl.completed).to.equal(false);
    expect(tl.currentIteration).to.equal(0);
    forEachChildren(tl, child => {
      expect(child.currentTime).to.equal(0);
      expect(child.progress).to.equal(0);
      expect(child.paused).to.equal(true);
      expect(child.began).to.equal(false);
      expect(child.completed).to.equal(false);
      expect(child.currentIteration).to.equal(0);
    });
    tl.seek(3000);
    tl.resume();
    expect(tl.currentTime).to.equal(3000);
    expect(tl.progress).to.equal(.75);
    expect(tl.paused).to.equal(false);
    expect(tl.began).to.equal(true);
    expect(tl.completed).to.equal(false);
    expect(tl.currentIteration).to.equal(1);
    tl.pause();
    tl.seek(4000);
    expect(tl.currentTime).to.equal(4000);
    expect(tl.progress).to.equal(1);
    expect(tl.paused).to.equal(true);
    expect(tl.began).to.equal(true);
    expect(tl.completed).to.equal(true);
    expect(tl.currentIteration).to.equal(1);
    forEachChildren(tl, child => {
      expect(child.paused).to.equal(true);
      expect(child.began).to.equal(true);
      expect(child.completed).to.equal(true);
    });
    tl.seek(500);
    tl.resume();
    tl.reset();
    expect(tl.currentTime).to.equal(0);
    expect(tl.progress).to.equal(0);
    expect(tl.paused).to.equal(true);
    expect(tl.began).to.equal(false);
    expect(tl.completed).to.equal(false);
    expect(tl.currentIteration).to.equal(0);
    forEachChildren(tl, child => {
      expect(child.currentTime).to.equal(0);
      expect(child.progress).to.equal(0);
      expect(child.paused).to.equal(true);
      expect(child.began).to.equal(false);
      expect(child.completed).to.equal(false);
      expect(child.currentIteration).to.equal(0);
    });
    tl.pause();
  });

  test('Reseting an animation should set its values back to their initial states', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const ogY = utils.get($target, 'y');
    animate($target, {
      y: -100,
      autoplay: false,
      duration: 1000,
      loop: 1,
    })
    .reset();
    const newY = utils.get($target, 'y');
    expect(newY).to.equal(ogY);
  });

  test('Reseting a timeline should set its values back to their initial states', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const ogY = utils.get($target, 'y');
    const tl = createTimeline({ autoplay: false })
    .add($target, { y: -100, duration: 500 }, 1000)
    .add($target, { y: 100, duration: 500 }, 2000)
    .reset();
    const newY = utils.get($target, 'y');
    expect(newY).to.equal(ogY);
  });

  test('Reset a cancelled animation', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      translateX: 200,
      translateY: 200,
      duration: 1000,
      loop: 1
    });
    expect(animation1._cancelled).to.equal(0);
    expect(animation1.currentTime).to.equal(0);
    // expect(animation1.progress).to.equal(0);
    expect(animation1.paused).to.equal(false);
    expect(animation1.began).to.equal(false);
    expect(animation1.completed).to.equal(false);
    expect(animation1.currentIteration).to.equal(0);
    animation1.seek(1500);
    animation1.cancel();
    expect(animation1._cancelled).to.equal(1);
    expect(animation1.currentTime).to.equal(1500);
    // expect(animation1.progress).to.equal(.75);
    expect(animation1.paused).to.equal(true);
    expect(animation1.began).to.equal(true);
    expect(animation1.completed).to.equal(false);
    expect(animation1.currentIteration).to.equal(1);
    animation1.reset();
    expect(animation1._cancelled).to.equal(0);
    expect(animation1.currentTime).to.equal(0);
    // expect(animation1.progress).to.equal(0);
    expect(animation1.paused).to.equal(true);
    expect(animation1.began).to.equal(false);
    expect(animation1.completed).to.equal(false);
    expect(animation1.currentIteration).to.equal(0);
    animation1.pause();
  });

  test('Reset a cancelled timeline', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline({
      duration: 1000,
      loop: 1
    })
    .add($target, {
      width: 32,
      height: 200,
    })
    .add($target, {
      width: 64,
      height: 400,
      translateX: 200,
      translateY: 200,
    });

    expect(tl._cancelled).to.equal(0);
    expect(tl.currentTime).to.equal(0);
    expect(tl.progress).to.equal(0);
    expect(tl.paused).to.equal(false);
    expect(tl.began).to.equal(false);
    expect(tl.completed).to.equal(false);
    expect(tl.currentIteration).to.equal(0);
    forEachChildren(tl, child => {
      expect(child._cancelled).to.equal(0);
      expect(child.currentTime).to.equal(0);
      expect(child.progress).to.equal(0);
      expect(child.paused).to.equal(true);
      expect(child.began).to.equal(false);
      expect(child.completed).to.equal(false);
    });
    tl.seek(3000);
    tl.cancel();
    expect(tl._cancelled).to.equal(1);
    expect(tl.currentTime).to.equal(3000);
    expect(tl.progress).to.equal(.75);
    expect(tl.paused).to.equal(true);
    expect(tl.began).to.equal(true);
    expect(tl.completed).to.equal(false);
    expect(tl.currentIteration).to.equal(1);
    forEachChildren(tl, child => {
      expect(child._cancelled).to.equal(1);
      expect(child.paused).to.equal(true);
    });
    tl.reset();
    expect(tl._cancelled).to.equal(0);
    expect(tl.currentTime).to.equal(0);
    expect(tl.progress).to.equal(0);
    expect(tl.paused).to.equal(true);
    expect(tl.began).to.equal(false);
    expect(tl.completed).to.equal(false);
    expect(tl.currentIteration).to.equal(0);
    forEachChildren(tl, child => {
      expect(child._cancelled).to.equal(0);
      expect(child.currentTime).to.equal(0);
      expect(child.progress).to.equal(0);
      expect(child.paused).to.equal(true);
      expect(child.began).to.equal(false);
      expect(child.completed).to.equal(false);
    });
    tl.pause();
  });

  test('Refresh an animation', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-width', '128px');
    const animation1 = animate($target, {
      width: $el => $el.dataset.width,
      duration: 100,
      autoplay: false
    });
    animation1.seek(100);
    expect($target.style.width).to.equal('128px');
    $target.setAttribute('data-width', '256px');
    animation1.refresh().restart().seek(100);
    expect($target.style.width).to.equal('256px');
  });

  test('Refresh an animation with relative values', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      x: '+=50',
      rotate: () => '+=10',
      duration: 100,
      autoplay: false
    });
    animation1.seek(100);
    expect(utils.get($target, 'x')).to.equal('50px');
    expect(utils.get($target, 'rotate')).to.equal('10deg');
    animation1.refresh().restart().seek(100);
    // Only function based value should refresh
    expect(utils.get($target, 'x')).to.equal('50px');
    expect(utils.get($target, 'rotate')).to.equal('20deg');
  });

  test('Refresh an animation from value', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-width', '200px');
    const animation1 = animate($target, {
      width: [() => $target.dataset.width, '400px'],
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    animation1.seek(0);
    expect($target.style.width).to.equal('200px');
    animation1.seek(50);
    expect($target.style.width).to.equal('300px');
    animation1.seek(100);
    expect($target.style.width).to.equal('400px');
    $target.setAttribute('data-width', '100px');
    animation1.refresh().restart().seek(0);
    expect($target.style.width).to.equal('100px');
    animation1.seek(50);
    expect($target.style.width).to.equal('250px');
    animation1.seek(100);
    expect($target.style.width).to.equal('400px');
  });

  test('Refresh an animation from value in object form', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-width', '200px');
    const animation1 = animate($target, {
      width: { from: () => $target.dataset.width, to: '400px' },
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    animation1.seek(0);
    expect($target.style.width).to.equal('200px');
    animation1.seek(100);
    expect($target.style.width).to.equal('400px');
    $target.setAttribute('data-width', '100px');
    animation1.refresh().restart().seek(0);
    expect($target.style.width).to.equal('100px');
    animation1.seek(50);
    expect($target.style.width).to.equal('250px');
    animation1.seek(100);
    expect($target.style.width).to.equal('400px');
  });

  test('Refresh an animation from value with fewer numbers than its to value', () => {
    let from = '0 0 0';
    const target = { d: '0 0 0' };
    const animation1 = animate(target, {
      d: { from: () => from, to: '10 20 30' },
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    from = '5 5';
    animation1.refresh();
    expect([0, 50, 100].map(time => (animation1.seek(time), target.d))).to.deep.equal(['5 5 0', '7.5 12.5 15', '10 20 30']);
    animation1.cancel();
  });

  test('Refresh an animation from value with unit conversion', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-width', '50vw');
    const animation1 = animate($target, {
      width: [() => $target.dataset.width, '400px'],
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    const initialFromWidth = parseFloat($target.style.width);
    animation1.seek(100);
    expect($target.style.width).to.equal('400px');
    $target.setAttribute('data-width', '25vw');
    animation1.refresh().restart().seek(0);
    const refreshedFromWidth = parseFloat($target.style.width);
    // After refresh, from value should be recalculated (25vw converted to px)
    expect(refreshedFromWidth).to.be.below(initialFromWidth);
    animation1.seek(100);
    expect($target.style.width).to.equal('400px');
  });

  test('Refresh an animation that reads its start value in another unit', () => {
    const $target = document.createElement('div');
    document.body.appendChild($target);
    const animation1 = animate($target, {
      rotate: () => '1turn',
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    try {
      utils.set($target, { rotate: '180deg' });
      animation1.refresh().seek(0);
      expect(utils.get($target, 'rotate')).to.equal('0.5turn');
      animation1.seek(50);
      expect(utils.get($target, 'rotate')).to.equal('0.75turn');
    } finally {
      animation1.cancel();
      $target.remove();
    }
  });

  test('Refresh an animation with from / to values', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-from', '100px');
    $target.setAttribute('data-to', '200px');
    const animation1 = animate($target, {
      width: [() => $target.dataset.from, () => $target.dataset.to],
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    animation1.seek(0);
    expect($target.style.width).to.equal('100px');
    animation1.seek(100);
    expect($target.style.width).to.equal('200px');
    $target.setAttribute('data-from', '50px');
    $target.setAttribute('data-to', '150px');
    animation1.refresh().restart().seek(0);
    expect($target.style.width).to.equal('50px');
    animation1.seek(50);
    expect($target.style.width).to.equal('100px');
    animation1.seek(100);
    expect($target.style.width).to.equal('150px');
  });

  test('Refresh an animation with from, to, unit conversion and relative operator', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-from', '10vw');
    const animation1 = animate($target, {
      width: [() => $target.dataset.from, () => '+=100'],
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    animation1.seek(0);
    const initialFromWidth = parseFloat($target.style.width);
    animation1.seek(100);
    const initialToWidth = parseFloat($target.style.width);
    // To value should be from + 100px
    expect(initialToWidth).to.equal(initialFromWidth + 100);
    $target.setAttribute('data-from', '20vw');
    animation1.refresh().restart().seek(0);
    const refreshedFromWidth = parseFloat($target.style.width);
    // After refresh, from value should be larger (20vw > 10vw)
    expect(refreshedFromWidth).to.be.above(initialFromWidth);
    animation1.seek(100);
    const refreshedToWidth = parseFloat($target.style.width);
    // To value should still be from + 100px (relative operator applied to new from)
    expect(refreshedToWidth).to.equal(refreshedFromWidth + 100);
  });

  test('Refresh relative from values against the target value', () => {
    const target = { add: 12, subtract: 12, multiply: 12, unit: '12px' };
    const animation1 = animate(target, {
      add: [() => '+=1', 20],
      subtract: [() => '-=1', 20],
      multiply: { from: () => '*=2', to: 20 },
      unit: [() => '+=2px', '20px'],
      duration: 100,
      autoplay: false
    });
    animation1.seek(0);
    expect([target.add, target.subtract, target.multiply, target.unit]).to.deep.equal([13, 11, 24, '14px']);
    animation1.seek(100);
    animation1.refresh().seek(0);
    // Ignoring the operators gives 1, 1, 2 and '2px'.
    expect([target.add, target.subtract, target.multiply, target.unit]).to.deep.equal([21, 19, 40, '22px']);
  });

  test('Refresh a set of a relative function value', () => {
    const target = { x: 12 };
    const setter = utils.set(target, { x: () => '+=2' });
    expect(target.x).to.equal(14);
    setter.refresh();
    // Ignoring the operator of the from value gives 4, applying it to both values gives 18.
    expect(target.x).to.equal(16);
    setter.seek(0);
    // Keeping the target value as the from value gives 14.
    expect(target.x).to.equal(16);
  });

  test('Refresh a set with one write', () => {
    const writes = [];
    let x = 0;
    let value = 5;
    const target = { get x() { return x; }, set x(v) { writes.push(v); x = v; } };
    const setter = utils.set(target, { x: () => value });
    value = 10;
    writes.length = 0;
    setter.refresh();
    // Rendering the start before the end writes 10 twice.
    expect(writes).to.deep.equal([10]);
  });

  test('Refresh a timeline without rendering a 0 ms child before its start', () => {
    const target = { x: 0 };
    let value = 5;
    let updates = 0;
    const tl = createTimeline({ autoplay: false })
      .set(target, { x: () => value, onUpdate: () => updates++ }, 500);
    tl.seek(0);
    value = 10;
    tl.refresh();
    // Playing the child outside the timeline sets 10 and calls onUpdate at time 0.
    expect([target.x, updates]).to.deep.equal([0, 0]);
    tl.seek(600);
    expect(target.x).to.equal(10);
  });

  test('Refresh a timeline 0 ms child that the playhead passed', () => {
    const target = { x: 0 };
    let value = 1;
    let updates = 0;
    const tl = createTimeline({ autoplay: false })
      .add({ duration: 1000 })
      .set(target, { x: () => value, onUpdate: () => updates++ }, 500);
    tl.seek(800);
    value = 2;
    tl.refresh();
    // Skipping every 0 ms child keeps 1 with no onUpdate call.
    expect([target.x, updates]).to.deep.equal([2, 2]);
  });

  test('Refresh a timeline', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    $target.setAttribute('data-width', '128px');
    const tl = createTimeline();
    tl.add($target, {
      width: $el => $el.dataset.width,
      duration: 100,
      autoplay: false
    }).add({
      duration: 100
    });
    tl.seek(200);
    expect($target.style.width).to.equal('128px');
    $target.setAttribute('data-width', '256px');
    tl.refresh().restart().seek(200);
    expect($target.style.width).to.equal('256px');
  });

  test('Stretch a timer', () => {
    const timer1 = createTimer({
      duration: 1273,
      autoplay: false,
    });
    expect(timer1.duration).to.equal(1273);
    for (let i = 0, l = 9999; i < l; i++) {
      const newTime = 1 + i;
      timer1.stretch(newTime);
      expect(timer1.duration).to.equal(newTime);
      expect(timer1.iterationDuration).to.equal(newTime);
    }
    timer1.stretch(0);
    expect(timer1.duration).to.equal(minValue);
    expect(timer1.iterationDuration).to.equal(minValue);
  });

  test('Stretch a looped timer', () => {
    const timer1 = createTimer({
      duration: 1273,
      autoplay: false,
      loop: 3,
    });
    expect(timer1.duration).to.equal(1273 * 4);
    for (let i = 0, l = 9999; i < l; i++) {
      const newTime = 1 + i;
      timer1.stretch(newTime);
      expect(timer1.duration).to.equal(newTime);
      expect(timer1.iterationDuration).to.equal(newTime / timer1.iterationCount);
    }
    timer1.stretch(0);
    expect(timer1.duration).to.equal(minValue);
    expect(timer1.iterationDuration).to.equal(minValue / 4);
  });

  test('Keeps the iteration duration exact over repeated stretches', () => {
    const timer1 = createTimer({ duration: 100, autoplay: false });
    const timer2 = createTimer({ duration: 100, autoplay: false, loop: 3 });
    for (let i = 1; i < 1000; i++) {
      timer1.stretch(i * 100);
      timer2.stretch(i * 100);
    }
    // Scaling the iteration on each stretch gave 23300.00000000001 at 23300.
    expect(timer1.iterationDuration).to.equal(99900);
    expect(timer2.iterationDuration).to.equal(24975);
  });

  test('Completes an animation stretched to a duration with floating point noise on a seek to the rounded duration', () => {
    let completes = 0;
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 100, delay: 50, ease: 'linear', autoplay: false, onComplete: () => completes++ });
    animation.stretch(30.000000000000004);
    animation.seek(30);
    expect(animation.duration).to.equal(30);
    expect(animation.completed).to.equal(true);
    expect(completes).to.equal(1);
    expect(target.x).to.equal(100);
  });

  test('Stretch an animation', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      width: [{to: 100, duration: 100}, {to: 200, duration: 200}],
      duration: 100,
      ease: 'linear',
      autoplay: false
    });
    expect(animation1.duration).to.equal(300);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(100);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(200);
    animation1.stretch(600);
    expect(animation1.duration).to.equal(600);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(200);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(400);
    animation1.stretch(30);
    expect(animation1.duration).to.equal(30);
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(10);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(20);
    animation1.stretch(0);
    expect(animation1.duration).to.equal(minValue);
    animation1.stretch(30);
    expect(animation1.duration).to.equal(30);
    // A stretch to 0 keeps the proportions of the tweens, so a later stretch gives them back.
    expect(getChildAtIndex(animation1, 0)._updateDuration).to.equal(10);
    expect(getChildAtIndex(animation1, 1)._updateDuration).to.equal(20);
    animation1.seek(10);
    expect($target.style.width).to.equal('100px');
    animation1.seek(20);
    expect($target.style.width).to.equal('150px');
  });

  test('Stretch an timeline', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline()
    .add($target, {
      width: [{to: 100, duration: 100}, {to: 100, duration: 200}],
    })
    .add($target, {
      width: [{to: 100, duration: 100}, {to: 100, duration: 200}],
    })
    expect(tl.duration).to.equal(600);
    expect(getChildAtIndex(tl, 0).duration).to.equal(300);
    expect(getChildAtIndex(tl, 1).duration).to.equal(300);
    tl.stretch(1200);
    expect(tl.duration).to.equal(1200);
    expect(getChildAtIndex(tl, 0).duration).to.equal(600);
    expect(getChildAtIndex(tl, 1).duration).to.equal(600);
    tl.stretch(300);
    expect(tl.duration).to.equal(300);
    expect(getChildAtIndex(tl, 0).duration).to.equal(150);
    expect(getChildAtIndex(tl, 1).duration).to.equal(150);
  });

  test('Stretch scales keyframe delays proportionally', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      width: [
        { from: 0, to: 100, duration: 100 },
        { to: 500, delay: 200, duration: 500 },
        { to: 300, delay: 150, duration: 100 },
      ],
      autoplay: false,
    });
    expect(animation1.duration).to.equal(1050);
    const tween0 = getChildAtIndex(animation1, 0);
    const tween1 = getChildAtIndex(animation1, 1);
    const tween2 = getChildAtIndex(animation1, 2);
    expect(getTweenDelay(tween0)).to.equal(0);
    expect(tween0._updateDuration).to.equal(100);
    expect(tween0._startTime).to.equal(0);
    expect(getTweenDelay(tween1)).to.equal(200);
    expect(tween1._updateDuration).to.equal(500);
    expect(tween1._startTime).to.equal(300);
    expect(getTweenDelay(tween2)).to.equal(150);
    expect(tween2._updateDuration).to.equal(100);
    expect(tween2._startTime).to.equal(950);

    animation1.stretch(2100);
    expect(animation1.duration).to.equal(2100);
    expect(getTweenDelay(tween0)).to.equal(0);
    expect(tween0._updateDuration).to.equal(200);
    expect(tween0._startTime).to.equal(0);
    expect(getTweenDelay(tween1)).to.equal(400);
    expect(tween1._updateDuration).to.equal(1000);
    expect(tween1._startTime).to.equal(600);
    expect(getTweenDelay(tween2)).to.equal(300);
    expect(tween2._updateDuration).to.equal(200);
    expect(tween2._startTime).to.equal(1900);

    animation1.stretch(525);
    expect(animation1.duration).to.equal(525);
    expect(getTweenDelay(tween0)).to.equal(0);
    expect(tween0._updateDuration).to.equal(50);
    expect(getTweenDelay(tween1)).to.equal(100);
    expect(tween1._updateDuration).to.equal(250);
    expect(tween1._startTime).to.equal(150);
    expect(getTweenDelay(tween2)).to.equal(75);
    expect(tween2._updateDuration).to.equal(50);
    expect(tween2._startTime).to.equal(475);
  });

  test('Stretch scales global delay and keyframe delays proportionally', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      width: [
        { from: 0, to: 100, duration: 100 },
        { to: 200, delay: 200, duration: 300 },
      ],
      delay: 50,
      autoplay: false,
    });
    expect(animation1.duration).to.equal(600);
    expect(animation1._delay).to.equal(50);
    const tween0 = getChildAtIndex(animation1, 0);
    const tween1 = getChildAtIndex(animation1, 1);
    expect(getTweenDelay(tween0)).to.equal(0);
    expect(tween0._updateDuration).to.equal(100);
    expect(getTweenDelay(tween1)).to.equal(200);
    expect(tween1._updateDuration).to.equal(300);
    expect(tween1._startTime).to.equal(300);

    animation1.stretch(1200);
    expect(animation1.duration).to.equal(1200);
    expect(animation1._delay).to.equal(100);
    expect(getTweenDelay(tween0)).to.equal(0);
    expect(tween0._updateDuration).to.equal(200);
    expect(getTweenDelay(tween1)).to.equal(400);
    expect(tween1._updateDuration).to.equal(600);
    expect(tween1._startTime).to.equal(600);
  });

  test('Stretch a timeline scales keyframe delays of animation children', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline({ autoplay: false })
    .add($target, {
      width: [
        { from: 0, to: 100, duration: 100 },
        { to: 200, delay: 200, duration: 300 },
      ],
    })
    .add($target, {
      height: [
        { from: 0, to: 100, duration: 100 },
        { to: 200, delay: 100, duration: 200 },
      ],
    });
    const child0 = getChildAtIndex(tl, 0);
    const child1 = getChildAtIndex(tl, 1);
    expect(child0.duration).to.equal(600);
    expect(child1.duration).to.equal(400);
    expect(tl.duration).to.equal(1000);
    const c0t0 = getChildAtIndex(child0, 0);
    const c0t1 = getChildAtIndex(child0, 1);
    const c1t0 = getChildAtIndex(child1, 0);
    const c1t1 = getChildAtIndex(child1, 1);
    expect(getTweenDelay(c0t1)).to.equal(200);
    expect(c0t1._updateDuration).to.equal(300);
    expect(getTweenDelay(c1t1)).to.equal(100);
    expect(c1t1._updateDuration).to.equal(200);

    tl.stretch(2000);
    expect(tl.duration).to.equal(2000);
    expect(child0.duration).to.equal(1200);
    expect(child1.duration).to.equal(800);
    expect(getTweenDelay(c0t0)).to.equal(0);
    expect(c0t0._updateDuration).to.equal(200);
    expect(getTweenDelay(c0t1)).to.equal(400);
    expect(c0t1._updateDuration).to.equal(600);
    expect(c0t1._startTime).to.equal(600);
    expect(getTweenDelay(c1t0)).to.equal(0);
    expect(c1t0._updateDuration).to.equal(200);
    expect(getTweenDelay(c1t1)).to.equal(200);
    expect(c1t1._updateDuration).to.equal(400);
    expect(c1t1._startTime).to.equal(400);
  });

  test('Seek an animation', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const animation1 = animate($target, {
      width: 200,
      duration: 200,
      autoplay: false
    });
    expect(animation1.currentTime).to.equal(0);
    expect(animation1.progress).to.equal(0);
    expect(animation1.began).to.equal(false);
    expect(animation1.completed).to.equal(false);
    animation1.seek(100);
    expect(animation1.currentTime).to.equal(100);
    expect(animation1.progress).to.equal(.5);
    expect(animation1.began).to.equal(true);
    expect(animation1.completed).to.equal(false);
    animation1.seek(200);
    expect(animation1.currentTime).to.equal(200);
    expect(animation1.progress).to.equal(1);
    expect(animation1.began).to.equal(true);
    expect(animation1.completed).to.equal(true);
    animation1.seek(150);
    expect(animation1.currentTime).to.equal(150);
    expect(animation1.progress).to.equal(.75);
    expect(animation1.began).to.equal(true);
    expect(animation1.completed).to.equal(false);
    animation1.resume();
    createTimer({
      duration: 65,
      onComplete: () => {
        animation1.pause();
        expect(animation1.currentTime).to.equal(200);
        expect(animation1.progress).to.equal(1);
        expect(animation1.completed).to.equal(true);
        resolve();
      }
    });
  });

  test('Seek a timeline', resolve => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline({ autoplay: false })
      .add($target, { width: 200, duration: 100 })
      .add($target, { width: 400, duration: 100 });
    expect(tl.currentTime).to.equal(0);
    expect(tl.progress).to.equal(0);
    expect(tl.began).to.equal(false);
    expect(tl.completed).to.equal(false);
    tl.seek(100);
    expect(tl.currentTime).to.equal(100);
    expect(tl.progress).to.equal(.5);
    expect(tl.began).to.equal(true);
    expect(tl.completed).to.equal(false);
    tl.seek(200);
    expect(tl.currentTime).to.equal(200);
    expect(tl.progress).to.equal(1);
    expect(tl.began).to.equal(true);
    expect(tl.completed).to.equal(true);
    tl.seek(150);
    expect(tl.currentTime).to.equal(150);
    expect(tl.progress).to.equal(.75);
    expect(tl.began).to.equal(true);
    expect(tl.completed).to.equal(false);
    tl.resume();
    createTimer({
      duration: 65,
      onComplete: () => {
        tl.pause();
        expect(tl.currentTime).to.equal(200);
        expect(tl.progress).to.equal(1);
        expect(tl.completed).to.equal(true);
        resolve();
      }
    });
  });

  test('Restores object originals across keyframes and render modes', () => {
    const shapes = {
      implicitFrom: () => ({ x: 100, duration: 200 }),
      explicitFrom: () => ({ x: [20, 100], duration: 200 }),
      keyframes: () => ({ x: [{ to: 50, duration: 100 }, { to: 100, duration: 100 }] }),
      mutedFirstKeyframe: () => ({ x: [{ to: 50, duration: 100, muted: true }, { to: 100, duration: 100 }] }),
    };
    const midValue = {
      implicitFrom: from => from + (100 - from) * .75,
      explicitFrom: () => 80,
      keyframes: () => 75,
      mutedFirstKeyframe: from => from + (100 - from) * .5,
    };
    for (const original of [null, undefined, '', '0', -0, 0, 10]) {
      for (const shape in shapes) {
        for (const render of [true, false]) {
          const target = { x: original };
          let modifierCalls = 0;
          const animation = animate(target, { ...shapes[shape](), ease: 'linear', autoplay: false, modifier: value => { modifierCalls++; return value; } });
          animation.seek(150, true);
          const label = `${shape}, original ${String(original)}, render ${render}`;
          expect(target.x, `${label}: mid value`).to.equal(midValue[shape](+original || 0));
          const clock = animation.currentTime;
          modifierCalls = 0;
          animation.revert(render);
          expect(Object.is(target.x, original), `${label}: original restored`).to.equal(true);
          if (!render) {
            expect(modifierCalls, `${label}: no modifier runs without a render`).to.equal(0);
            expect(animation.currentTime, `${label}: the clock stays`).to.equal(clock);
          }
        }
      }
    }
  });

  test('Restores an adapter value after an explicit start', () => {
    class Scalar { constructor() { this.n = 0; } }
    registerAdapter().registerTargetAdapter(target => target instanceof Scalar)
      .registerProperty('value', target => target.n, (target, value) => { target.n = value; });
    const target = new Scalar();
    const animation = animate(target, { value: [20, 100], autoplay: false });
    animation.seek(100, true);
    animation.revert();
    expect(target.n).to.equal(0);
  });

  test('Restores original values and cancels timeline children on revert', () => {
    const target = { x: 10, y: 20 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: [50, 110], duration: 100 }, 0)
      .add(target, { y: [60, 220], duration: 100 }, 0);
    const first = /** @type {JSAnimation} */(timeline._head);
    const second = /** @type {JSAnimation} */(timeline._tail);
    timeline.seek(50).revert();
    expect([target.x, target.y]).to.deep.equal([10, 20]);
    expect(timeline.cancelled && first.cancelled && second.cancelled).to.equal(true);
  });

  test('Leaves a later timeline child value to its earlier sibling on revert', () => {
    const target = { x: 3 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 100 })
      .add(target, { x: 200, duration: 100 });
    timeline.seek(150);
    /** @type {JSAnimation} */(timeline._tail).revert();
    expect(target.x).to.equal(100);
    timeline.revert();
    expect(target.x).to.equal(3);
  });

  test('Restores replacement playback after cancellation and restart', () => {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 100 })
      .add(target, { x: 200, duration: 100 });
    timeline.seek(200).cancel().cancel();
    timeline.restart().pause().seek(150);
    expect(target.x).to.equal(150);
    timeline.seek(50);
    expect(target.x).to.equal(50);
    timeline.cancel();
  });

  test('Refreshes adapter values from the current target and destination', () => {
    class Vector {
      constructor(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
      }
    }
    registerAdapter().registerTargetAdapter(target => target instanceof Vector).registerProperty('vector',
      target => `${target.x} ${target.y} ${target.z}`,
      (target, number, tween) => {
        target.x = tween._numbers[0];
        target.y = tween._numbers[1];
        target.z = tween._numbers[2];
      },
    );
    const target = new Vector(10, 20, 30);
    let end = '100 200 300';
    const animation = animate(target, { vector: () => end, duration: 100, ease: 'linear', autoplay: false });
    animation.seek(50);
    expect([target.x, target.y, target.z]).to.deep.equal([55, 110, 165]);
    end = '155 310 465';
    animation.refresh().seek(50);
    expect([target.x, target.y, target.z]).to.deep.equal([105, 210, 315]);
    animation.cancel();
  });

  test('Keeps literal start values when refreshing constant destinations', () => {
    for (const value of [[10, 100], { from: 10, to: 100 }]) {
      const target = { x: 0 };
      const animation = animate(target, { x: value, duration: 100, ease: 'linear', autoplay: false });
      animation.seek(50);
      expect(target.x).to.equal(55);
      target.x = 40;
      animation.refresh().seek(0);
      expect(target.x).to.equal(10);
      animation.seek(50);
      expect(target.x).to.equal(55);
      animation.cancel();
    }
  });

  test('Refreshes an implicit start from the current target', () => {
    const target = { x: 10 };
    const animation = animate(target, { x: () => 100, duration: 100, ease: 'linear', autoplay: false });
    animation.seek(50);
    expect(target.x).to.equal(55);
    target.x = 40;
    animation.refresh().seek(0);
    expect(target.x).to.equal(40);
    animation.seek(50);
    expect(target.x).to.equal(70);
    animation.cancel();
  });

  test('Reports positive zero times and progress on a new timer', () => {
    const timer = new Timer({ duration: 1000 });
    for (const value of [timer.currentTime, timer.iterationCurrentTime, timer.progress, timer.iterationProgress, timer.deltaTime]) {
      expect(Object.is(value, 0)).to.equal(true);
    }
  });

  test('Measures deltaTime in the timer time from the first frames', resolve => {
    const deltaTimes = [];
    createTimer({
      onUpdate: self => {
        deltaTimes.push(self.deltaTime);
        if (deltaTimes.length < 3) return;
        self.cancel();
        expect(deltaTimes.every(deltaTime => deltaTime >= 0 && deltaTime < 1000)).to.equal(true);
        resolve();
      },
    });
  });

  test('Removes empty styles after restoring a property with later keyframes', () => {
    for (const cleanOnly of [false, true]) {
      const target = document.createElement('div');
      document.body.appendChild(target);
      const animation = animate(target, {
        opacity: [{ to: .5, duration: 100 }, { to: .25, duration: 100 }],
        ease: 'linear', autoplay: false,
      });
      try {
        animation.seek(150);
        if (cleanOnly) utils.cleanInlineStyles(animation);
        else animation.revert(false);
        expect(target.hasAttribute('style')).to.equal(false);
      } finally {
        animation.cancel();
        target.remove();
      }
    }
  });

  test('Renders a delayed loop after seeking back from completion', () => {
    const cases = [[0, 100, 95], ['0px', '100px', '95px'], ['0px 0px', '100px 200px', '95px 190px']];
    for (const [from, to, expected] of cases) {
      const target = { x: from };
      const animation = animate(target, {
        x: to, duration: 100, delay: 20, loop: 1, ease: 'linear', autoplay: false,
      });
      try {
        animation.seek(200).seek(195);
        expect(target.x).to.equal(expected);
      } finally {
        animation.cancel();
      }
    }
  });

  test('Restores reversed values after seeking before a delayed start', () => {
    for (const [from, to] of [[0, 100], ['0px', '100px'], ['0px 0px', '100px 200px']]) {
      const target = { x: from };
      const animation = animate(target, {
        x: to, duration: 100, delay: 100, reversed: true, ease: 'linear', autoplay: false,
      });
      try {
        animation.seek(10).seek(-10);
        expect(target.x).to.equal(to);
        animation.seek(-20);
        expect(target.x).to.equal(to);
      } finally {
        animation.cancel();
      }
    }
  });

  test('Throws a TypeError on assignment to duration, iterationDuration or deltaTime', () => {
    const instances = [
      createTimer({ duration: 100, autoplay: false }),
      animate({ x: 0 }, { x: 100, duration: 100, autoplay: false }),
      createTimeline({ autoplay: false }).add({ x: 0 }, { x: 100, duration: 100 }),
    ];
    for (const instance of instances) {
      for (const name of ['duration', 'iterationDuration', 'deltaTime']) {
        const value = instance[name];
        expect(() => { instance[name] = 1000; }).to.throw(TypeError);
        expect(instance[name]).to.equal(value);
      }
      instance.cancel();
    }
  });

  test('Removes computeDeltaTime from timers, animations and timelines', () => {
    const instances = [
      createTimer({ duration: 100, autoplay: false }),
      animate({ x: 0 }, { x: 100, duration: 100, autoplay: false }),
      createTimeline({ autoplay: false }).add({ x: 0 }, { x: 100, duration: 100 }),
    ];
    for (const instance of instances) {
      // @ts-expect-error - computeDeltaTime is removed
      expect(instance.computeDeltaTime).to.equal(undefined);
      instance.cancel();
    }
  });

  test('Rounds the duration of a stretch to 7 decimals', () => {
    const animation = animate({ x: 0 }, { x: 100, duration: 1000, autoplay: false });
    animation.stretch(1000 / 3);
    expect(animation.duration).to.equal(333.3333333);
  });

  test('Restores the original inline styles on revert after a keyframes animation', () => {
    const $target = document.body.appendChild(document.createElement('div'));
    $target.setAttribute('style', 'opacity: 0.5; width: 0px;');
    const animation = animate($target, { opacity: [{ to: 0 }, { to: 1 }], width: [{ to: 100 }, { to: 200 }], autoplay: false });
    animation.seek(500);
    animation.revert();
    expect($target.getAttribute('style')).to.equal('opacity: 0.5; width: 0px;');
    $target.remove();
  });

});
