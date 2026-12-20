import {
  expect,
  getChildAtIndex,
  withManualLoop,
} from '../utils.js';

import {
  createTimeline,
  eases,
  steps,
  utils,
  createTimer,
  animate,
  stagger,
} from '../../dist/modules/index.js';

import {
  compositionTypes,
  minValue,
} from '../../dist/modules/core/consts.js';

/** @import { JSAnimation } from '../../dist/modules/index.js' */

suite('Timelines', () => {
  function createTL() {
    return createTimeline({
      id: 'Test',
      defaults: {
        duration: 50, // Can be inherited
        ease: 'outExpo', // Can be inherited
        delay: function(_, i) { return 10 + (i * 20) }, // Can be inherited
      },
      alternate: true, // Is not inherited
      loop: 1 // Is not inherited
    })
    .add('.target-class', {
      translateX: 250,
    })
    .add('.target-class', {
      opacity: .5,
      scale: 2
    })
    .add('#target-id', {
      rotate: 180
    })
    .add('.target-class', {
      translateX: 0,
      scale: 1
    });
  }

  test('Timeline children position should be added to their delay', () => {
    const tl = createTimeline({
      autoplay: false,
      defaults: {
        duration: 50
      }
    })
    .add('#target-id', {
      translateX: 100,
      delay: 200
    })
    .add('#target-id', {
      translateX: -100,
      delay: 300
    })
    .add('#target-id', {
      translateX: 0,
      delay: 50
    }, '+=150')
    .add('#target-id', {
      translateX: 100,
    }, '+=50')

    expect(getChildAtIndex(tl, 0)._offset + getChildAtIndex(tl, 0)._delay).to.equal(200);
    expect(getChildAtIndex(tl, 1)._offset + getChildAtIndex(tl, 1)._delay).to.equal(550);
    expect(getChildAtIndex(tl, 2)._offset + getChildAtIndex(tl, 2)._delay).to.equal(800);
    expect(getChildAtIndex(tl, 3)._offset + getChildAtIndex(tl, 3)._delay).to.equal(900);
  });

  test('Timeline duration should be equal to the sum of all the animation absoluteEndTime multiply by the iterations count', () => {
    const parameterInheritanceTL = createTL();
    expect(parameterInheritanceTL.duration).to.equal(420 * 2);
  });

  test('Timeline default parameters', () => {
    const tl = createTimeline({
      loop: 1,
      reversed: true,
      defaults: {
        duration: 10,
        ease: 'inOut',
        alternate: true,
        loop: 3,
        composition: 'none',
      }
    })
    .add('#target-id', {
      translateX: 100,
      duration: 15
    })
    .add('#target-id', {
      translateX: 200,
      reversed: false,
      ease: 'outExpo',
      composition: 'blend'
    })

    expect(getChildAtIndex(tl, 0)._reversed).to.equal(0);
    expect(getChildAtIndex(tl, 1)._reversed).to.equal(0);
    expect(tl.duration).to.equal(200); // (( 15 * 4 ) + ( 10 * 4 )) * 2 = 200
    expect(getChildAtIndex(tl, 0)._head._ease(.75)).to.equal(eases.inOut()(.75));
    expect(getChildAtIndex(tl, 1)._head._ease(.75)).to.equal(eases.outExpo(.75));
    expect(getChildAtIndex(tl, 0)._head._composition).to.equal(compositionTypes['none']);
    expect(getChildAtIndex(tl, 1)._head._composition).to.equal(compositionTypes['blend']);
  });

  test('Basic timeline time positions', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 })
    .add('#target-id', { translateX: 200 })
    .add('#target-id', { translateX: 300 });

    expect(getChildAtIndex(tl, 0)._offset).to.equal(0);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(10);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(20);
    expect(tl.duration).to.equal(30);
  });

  test('Abslolute timeline time positions', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, 50)
    .add('#target-id', { translateX: 200 }, 25)
    .add('#target-id', { translateX: 300 }, 100);

    expect(getChildAtIndex(tl, 0)._offset).to.equal(50);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(25);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(100);
    expect(tl.duration).to.equal(110);
  });

  test('Abslolute timeline time positions with shared child params object', () => {
    const childParams = { translateX: 100 };
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', childParams, 50)
    .add('#target-id', childParams, 25)
    .add('#target-id', childParams, 100);

    expect(getChildAtIndex(tl, 0)._offset).to.equal(50);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(25);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(100);
    expect(tl.duration).to.equal(110);
  });

  test('Relative timeline time positions', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, '+=20') // 0 + 20 = 20
    .add('#target-id', { translateX: 200 }, '*=2') // (20 + 10) * 2 = 60
    .add('#target-id', { translateX: 300 }, '-=50'); // (60 + 10) - 50 = 20

    expect(getChildAtIndex(tl, 0)._offset).to.equal(20);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(60);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(20);
    expect(tl.duration).to.equal(70); // 60 + 10
  });

  test('Previous operator with relative values should be properly parsed', () => {
    const $target = document.querySelector('#target-id');
    const tl = createTimeline({ defaults: { duration: 10 } }).add($target, {
      translateX: 100
    }).add($target, {
      rotate: 100
    }, '<<+=100')

    expect(getChildAtIndex(tl, 1)._offset).to.equal(100);
  });

  test('Previous animation end position', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, '+=40')
    .add('#target-id', { translateX: 200 }, '-=30') // 40 + 10 - 30 = 20
    .add('#target-id', { translateX: 300 }, '<'); // 20 + 10 = 30

    expect(getChildAtIndex(tl, 0)._offset).to.equal(40);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(20);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(30);
    expect(tl.duration).to.equal(50);
  });

  test('Previous animation end position with relative value', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, '+=40')
    .add('#target-id', { translateX: 200 }, '-=30') // 40 + 10 - 30 = 20
    .add('#target-id', { translateX: 300 }, '<+=5'); // 20 + 10 + 5 = 35

    expect(getChildAtIndex(tl, 2)._offset).to.equal(35);
  });

  test('Previous animation start position', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, '+=40')
    .add('#target-id', { translateX: 200 }, '-=30') // 40 + 10 - 30 = 20
    .add('#target-id', { translateX: 300 }, '<<'); // 20 = 20

    expect(getChildAtIndex(tl, 0)._offset).to.equal(40);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(20);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(20);
    expect(tl.duration).to.equal(50);
  });

  test('Starts a child at 0 with a previous animation position on an empty timeline', () => {
    const tl = createTimeline({ autoplay: false, defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, '<')
    .add('#target-id', { translateX: 200 }, '<+=5');

    expect(getChildAtIndex(tl, 0)._offset).to.equal(0);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(15);
  });

  test('Previous animation start position with relative values', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, '+=40')
    .add('#target-id', { translateX: 200 }, '-=30') // 40 + 10 - 30 = 20
    .add('#target-id', { translateX: 300 }, '<<+=5'); // 20 + 5 = 25

    expect(getChildAtIndex(tl, 0)._offset).to.equal(40);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(20);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(25);
    expect(tl.duration).to.equal(50);
  });

  test('Mixed timeline time positions types', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .add('#target-id', { translateX: 100 }, 50)
    .add('#target-id', { translateX: 200 }, '-=20') // (50 + 10) - 20 = 40
    .add('#target-id', { translateX: 300 }, 0);

    expect(getChildAtIndex(tl, 0)._offset).to.equal(50);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(40);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(0);
    expect(tl.duration).to.equal(60); // 50 + 10
  });

  test('Timeline labels positions', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .label('A starts', 50)
    .label('B starts', 100)
    .label('C') // Added without a position before any animations
    .add('#target-id', { translateX: 50 }, 'A starts')
    .label('A ends', '<')
    .label('D') // Added without a position after an animation
    .add('#target-id', { translateX: -50 }, 'B starts')
    .add('#target-id', { translateX: 0 }, 'A ends')
    .add('#target-id', { translateX: 100 }, 'C')
    .add('#target-id', { translateX: 150 }, 'D')

    expect(tl.labels['A starts']).to.equal(50);
    expect(tl.labels['B starts']).to.equal(100);
    expect(tl.labels['A ends']).to.equal(50 + 10);
    expect(tl.labels['C']).to.equal(0);
    expect(tl.labels['D']).to.equal(50 + 10);
    expect(getChildAtIndex(tl, 0)._offset).to.equal(tl.labels['A starts']);
    expect(getChildAtIndex(tl, 1)._offset).to.equal(tl.labels['B starts']);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(tl.labels['A ends']);
    expect(getChildAtIndex(tl, 3)._offset).to.equal(tl.labels['C']);
    expect(getChildAtIndex(tl, 4)._offset).to.equal(tl.labels['D']);
    expect(tl.duration).to.equal(110); // 100 + 10
  });

  test('Timeline relative positions on a missing label start from the timeline end', () => {
    const tl = createTimeline({ defaults: { duration: 10 } })
    .label('A', 50)
    .add('#target-id', { translateX: 50 }, 'A')
    .add('#target-id', { translateX: 0 }, 'missing')
    .add('#target-id', { translateX: 100 }, 'missing+=20')
    .add('.target-class', { translateX: 100 }, stagger(10, { start: 'missing+=20' }));

    // A bare missing label already starts from the end, 60. A relative one gave NaN, and a stagger
    // start then threw on the NaN.
    expect(getChildAtIndex(tl, 1)._offset).to.equal(60);
    expect(getChildAtIndex(tl, 2)._offset).to.equal(70 + 20);
    for (let i = 0; i < 4; i++) expect(getChildAtIndex(tl, 3 + i)._offset).to.equal(100 + 20 + i * 10);
  });

  test('Correct tween overiding when adding an animation before multiple keyframe start time on the same property', () => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      autoplay: false,
      defaults: {
        duration: 100,
        ease: 'linear',
      }
    })
    .add($target, { translateX: 100, top: 100 })
    .add($target, {
      translateX: [
        { to: 250, duration: 50, delay: 50 },
        { to: 350, duration: 100 },
        { to: 150, duration: 150 }
      ]
    })
    .add($target, { translateX: 15, duration: 200 }, '-=275')
    .add($target, { top: 25, duration: 50 }, 0)

    // expect($target.style.transform).to.equal('translateX(0px)');
    // expect($target.style.top).to.equal('0px');
    expect($target.style.transform).to.equal('');
    expect($target.style.top).to.equal('');
    tl.seek(175);
    expect($target.style.transform).to.equal('translateX(175px)');
    expect($target.style.top).to.equal('25px');
    tl.seek(275);
    expect($target.style.transform).to.equal('translateX(95px)');
    tl.seek(375);
    expect($target.style.transform).to.equal('translateX(15px)');
    tl.seek(tl.duration);
    expect($target.style.transform).to.equal('translateX(15px)');
    tl.seek(275);
    expect($target.style.transform).to.equal('translateX(95px)');
  });

  test('Correct tween composition with multiple timelines', () => {
    const [ $target ] = utils.$('#target-id');
    const tl1 = createTimeline({
      autoplay: false,
      defaults: {
        duration: 100,
        ease: 'linear',
      }
    })
    .add($target, { x: 100 })
    .add($target, { x: 200 })
    .init();

    tl1.seek(200);

    const tl2 = createTimeline({
      autoplay: false,
      defaults: {
        duration: 100,
        ease: 'linear',
      }
    })
    .add($target, { x: -100 })
    .init();

    tl2.seek(0);

    // TL 2 should correctly starts at 200px
    expect($target.style.transform).to.equal('translateX(200px)');
  });

  test('Correct initial tween value on loop', () => {
    const [ $target1, $target2 ] = utils.$('.target-class');
    const tl = createTimeline({
      autoplay: false,
      loop: 2,
      defaults: {
        duration: 100,
        ease: 'linear',
      }
    })
    .add($target1, { translateX: 100 })
    .add($target1, { opacity: 0 })
    .add($target2, { translateX: 100 })
    .add($target2, { opacity: 0 })

    expect($target1.style.transform).to.equal('');
    expect($target1.style.top).to.equal('');
    expect($target2.style.transform).to.equal('');
    expect($target2.style.top).to.equal('');
    tl.seek(50);
    expect($target1.style.transform).to.equal('translateX(50px)');
    expect($target1.style.opacity).to.equal('');
    expect($target2.style.transform).to.equal('');
    expect($target2.style.opacity).to.equal('');
    tl.seek(100);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('1');
    expect($target2.style.transform).to.equal('');
    expect($target2.style.opacity).to.equal('');
    tl.seek(150);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('0.5');
    expect($target2.style.transform).to.equal('');
    expect($target2.style.opacity).to.equal('');
    tl.seek(200);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('0');
    expect($target2.style.transform).to.equal('translateX(0px)');
    expect($target2.style.opacity).to.equal('');
    tl.seek(250);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('0');
    expect($target2.style.transform).to.equal('translateX(50px)');
    expect($target2.style.opacity).to.equal('');
    tl.seek(300);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('0');
    expect($target2.style.transform).to.equal('translateX(100px)');
    expect($target2.style.opacity).to.equal('1');
    tl.seek(350);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('0');
    expect($target2.style.transform).to.equal('translateX(100px)');
    expect($target2.style.opacity).to.equal('0.5');
    tl.seek(400);
    expect($target1.style.transform).to.equal('translateX(0px)');
    expect($target1.style.opacity).to.equal('1');
    expect($target2.style.transform).to.equal('translateX(0px)');
    expect($target2.style.opacity).to.equal('1');
    tl.seek(550);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target1.style.opacity).to.equal('0.5');
    expect($target2.style.transform).to.equal('translateX(0px)');
    expect($target2.style.opacity).to.equal('1');
  });

  test('Correct tween playback with multiple timelines', () => {
    const target = {x: 0};
    const parameters = {
      defaults: {
        duration: 100,
        ease: 'linear',
      }
    };
    withManualLoop(frame => {
      const tl1 = createTimeline(parameters)
      .add(target, { x: 100 })
      .init();
      frame(tl1, 48);
      expect(target.x).to.be.closeTo(48, 1e-6);
      const tl2 = createTimeline(parameters)
      .add(target, { x: -100 })
      .init();
      frame(tl2, 64);
      // The second timeline takes x from the first at 48 and plays 64 ms to -100, 48 - 148 * .64.
      expect(target.x).to.be.closeTo(-46.72, 1e-6);
      // The first timeline has no property left to animate.
      expect(tl1.paused).to.equal(true);
      tl1.cancel();
      tl2.cancel();
    });
  });

  test('Timeline values', () => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      autoplay: false,
      defaults: {
        duration: 100,
        ease: 'linear',
      }
    })
    .add($target, { translateX: 100 })
    .add($target, { translateX: 200 }, '-=50')
    .add($target, { translateX: 300 }, '-=50')
    .add($target, {
      translateX: [
        { to: 250, duration: 50, delay: 50 },
        { to: 350, duration: 100 },
        { to: 150, duration: 150 }
      ]
    });

    expect($target.style.transform).to.equal('');
    tl.seek(25);
    expect($target.style.transform).to.equal('translateX(25px)');
    tl.seek(100);
    expect($target.style.transform).to.equal('translateX(125px)');
    tl.seek(150);
    expect($target.style.transform).to.equal('translateX(212.5px)');
    tl.seek(tl.duration);
    expect($target.style.transform).to.equal('translateX(150px)');
  });

  test('Alternate direction timeline children should correctly render on seek after the animation end', resolve => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      loop: 2,
      alternate: true,
      onComplete: self => {
        self.seek(40);
        expect($target.style.transform).to.equal('translateX(175px)');
        resolve();
      }
    })
    .add($target, {
      translateX: -100,
      duration: 10,
      loop: 2,
      alternate: true,
      ease: 'linear',
    })
    .add($target, {
      translateX: 400,
      duration: 10,
      loop: 2,
      alternate: true,
      ease: 'linear',
    }, '-=5')
  });

  test('Alternate direction timeline children should correctly render on seek midway', () => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      loop: 1,
      alternate: true,
      autoplay: false,
    })
    .add($target, {
      translateX: 100,
      duration: 10,
      alternate: true,
      ease: 'linear',
    })
    .add($target, {
      translateX: 200,
      translateY: 100,
      duration: 10,
      alternate: true,
      ease: 'linear',
    }, '-=5')

    tl.seek(15)
    expect($target.style.transform).to.equal('translate(200px, 100px)');
    tl.seek(16)
    expect($target.style.transform).to.equal('translate(185px, 90px)');
    tl.seek(15)
    expect($target.style.transform).to.equal('translate(200px, 100px)');
    tl.seek(14)
    expect($target.style.transform).to.equal('translate(185px, 90px)');
  });

  test('Previous tween before last shouln\'t render on loop', resolve => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      loop: 3,
      onLoop: self => {
        self.pause();
        expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.be.above(39);
        resolve();
      }
    })
    .add($target, {
      translateY: -100,
      duration: 100,
    })
    .add($target, {
      translateY: 50,
      duration: 100,
    })
  });

  test('Nested timelines', resolve => {
    const [ $target ] = utils.$('#target-id');
    let timerLog = false;

    const timer = createTimer({
      duration: 30,
      onUpdate: () => { timerLog = true }
    });

    const animation = animate($target, {
      x: 100,
      duration: 30,
    });

    createTimeline({
      onComplete: self => {
        expect(self.duration).to.equal(50);
        expect(timerLog).to.equal(true);
        expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(100);
        resolve();
      }
    })
    .sync(timer)
    .sync(animation, 20);

    expect(timerLog).to.equal(false);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(0);
  });

  test('Syncs an array of timers sequentially', () => {
    const timers = [
      createTimer({ duration: 100, autoplay: false }),
      createTimer({ duration: 100, autoplay: false }),
      createTimer({ duration: 100, autoplay: false }),
    ];
    const tl = createTimeline({ autoplay: false }).sync(timers);
    expect(tl.duration).to.equal(300);
  });

  test('Syncs an array of timers with a stagger position', () => {
    const timers = [
      createTimer({ duration: 100, autoplay: false }),
      createTimer({ duration: 100, autoplay: false }),
      createTimer({ duration: 100, autoplay: false }),
    ];
    const tl = createTimeline({ autoplay: false }).sync(timers, stagger(50));
    expect(tl.duration).to.equal(200);
  });

  test('Plays a timeline whose first add uses a stagger position', resolve => {
    const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
    const tl = createTimeline().add(targets, { x: 100, duration: 100 }, stagger(10));
    setTimeout(() => {
      expect(tl.currentTime).to.be.above(0);
      expect(targets[0].x).to.be.above(0);
      tl.revert();
      resolve();
    }, 50);
  });

  test('Add animation and timers as targets', resolve => {
    const [ $target ] = utils.$('#target-id');
    let timerLog = false;

    const timer = createTimer({
      onUpdate: () => { timerLog = true }
    });

    const animation = animate($target, {
      x: 100,
    });

    createTimeline({
      onComplete: self => {
        expect(self.duration).to.equal(50);
        expect(timerLog).to.equal(true);
        expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(100);
        resolve();
      }
    })
    .add(timer, {
      currentTime: timer.duration,
      duration: 30,
    })
    .add(animation, {
      currentTime: animation.duration,
      duration: 30,
    }, 20);

    expect(timerLog).to.equal(false);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(0);
  });

  test('Add timers', resolve => {
    let timer1Log = false;
    let timer2Log = false;
    createTimeline({
      onComplete: () => {
        expect(timer1Log).to.equal(true);
        expect(timer2Log).to.equal(true);
        resolve();
      }
    })
    .add({
      duration: 30,
      onUpdate: () => { timer1Log = true }
    })
    .add({
      duration: 30,
      onUpdate: () => { timer2Log = true }
    }, 20)
  });

  test('Timeline .add() 0 duration animation', () => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({ autoplay: false })
    .add($target, {
      y: -100,
      duration: 0,
    }, 2000)
    .seek(2000) // y should be -100
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(-100);
  });

  test('Timeline .set()', () => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      autoplay: false
    })
    .set($target, {
      y: -300,
    }, 2000)
    .seek(2000)
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(-300);
  });

  test('Timeline mix .set() and .add()', () => {
    const [ $target ] = utils.$('#target-id');
    const tl = createTimeline({
      autoplay: false,
      defaults: {
        ease: 'linear',
      }
    })
    .set($target, { translateX: 50 })
    .add($target, {
      duration: 200,
      translateX: 100,
    })
    .set($target, { translateX: 200 })
    .add($target, {
      duration: 200,
      translateX: 400,
    })
    .set($target, {
      translateX: -100,
    }, 800)
    tl.seek(0);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(50);
    tl.seek(100);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(75);
    tl.seek(200);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(200);
    tl.seek(300);
    expect(Math.round(+$target.style.transform.replace(/[^\d.-]/g, ''))).to.equal(300);
    tl.seek(800);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(-100);
  });

  test('Call callbacks', resolve => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    const tl = createTimeline({
      onComplete: self => {
        expect(timer1Log).to.equal(1);
        expect(timer2Log).to.equal(1);
        expect(timer3Log).to.equal(1);
        expect(self.duration).to.equal(40);
        resolve();
      }
    })
    .call(() => {
      timer1Log += 1;
    }, 0)
    .call(() => {
      timer2Log += 1;
    }, 20)
    .call(() => {
      timer3Log += 1;
    }, 40);
  });

  test('Fires a call at position 0 once per loop when the progress of a looping timeline moves forward', () => {
    let calls = 0;
    const timeline = createTimeline({ loop: 9, autoplay: false })
      .add({ scale: 1 }, { scale: [1, .97, 1], duration: 100 }, 0)
      .call(() => calls++, 0);
    // Half a loop per frame, like a timeline whose progress another animation drives, so each frame crosses at most one loop start.
    for (let progress = .05; progress <= 1.0001; progress += .05) timeline.progress = Math.min(progress, 1);
    expect(calls).to.equal(10);
    timeline.cancel();
  });

  test('Call callbacks on a 0 duration timeline', resolve => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    const tl = createTimeline({
      onComplete: self => {
        expect(timer1Log).to.equal(1);
        expect(timer2Log).to.equal(1);
        expect(timer3Log).to.equal(1);
        expect(self.duration).to.equal(minValue);
        resolve();
      }
    })
    .call(() => {
      timer1Log += 1;
    }, 0)
    .call(() => {
      timer2Log += 1;
    }, 0)
    .call(() => {
      timer3Log += 1;
    }, 0)
  });

  test('Call callbaks multiple time via seek', () => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    const tl = createTimeline({ autoplay: false })
    .call(() => { timer1Log += 1; }, 0)
    .call(() => { timer2Log += 1; }, 1000)
    .call(() => { timer3Log += 1; }, 2000);

    expect(timer1Log).to.equal(0);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);

    tl.seek(500);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);

    tl.seek(1000);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(0);

    tl.seek(2000);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(1);

    tl.seek(1000);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(2);
    expect(timer3Log).to.equal(2);

    tl.seek(0);

    expect(timer1Log).to.equal(2);
    expect(timer2Log).to.equal(2);
    expect(timer3Log).to.equal(2);

  });

  test('Seek does not re-fire .call() when not crossing its position', () => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    const tl = createTimeline({ autoplay: false })
      .call(() => { timer1Log += 1; }, 0)
      .call(() => { timer2Log += 1; }, 500)
      .call(() => { timer3Log += 1; }, 1000);

    tl.seek(600);
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(0);

    tl.seek(550);
    expect(timer2Log).to.equal(1);

    tl.seek(540);
    expect(timer2Log).to.equal(1);

    tl.seek(501);
    expect(timer2Log).to.equal(1);

    tl.seek(800);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(0);

    tl.seek(600);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(0);
  });

  test('Repeated seek to the same position does not re-fire .call()', () => {
    let timer1Log = 0;
    let timer2Log = 0;
    const tl = createTimeline({ autoplay: false })
      .call(() => { timer1Log += 1; }, 0)
      .call(() => { timer2Log += 1; }, 500);

    tl.seek(600);
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);

    tl.seek(600);
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);

    tl.seek(600);
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
  });

  test('Seek direction reversal past a .call() in the middle of a timeline does not re-fire it', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    let timer2Log = 0;
    const tl = createTimeline({ autoplay: false })
      .add($target, { x: 100, duration: 1000 }, 0)
      .call(() => { timer2Log += 1; }, 500);

    tl.seek(600);
    expect(timer2Log).to.equal(1);

    tl.seek(550);
    expect(timer2Log).to.equal(1);

    tl.seek(580);
    expect(timer2Log).to.equal(1);

    tl.seek(560);
    expect(timer2Log).to.equal(1);

    tl.seek(700);
    expect(timer2Log).to.equal(1);
  });

  test('Call callbaks with alternate loops', () => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    const tl = createTimeline({ autoplay: false, alternate: true, loop: 3 })
    .call(() => { timer1Log += 1; }, 0)
    .call(() => { timer2Log += 1; }, 1000)
    .call(() => { timer3Log += 1; }, 2000);

    expect(timer1Log).to.equal(0);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);

    tl.seek(500);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);

    tl.seek(1500);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(0);

    tl.seek(2000);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(1);

    tl.seek(3000);

    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(2);
    expect(timer3Log).to.equal(1);

    tl.seek(4000);

    expect(timer1Log).to.equal(2);
    expect(timer2Log).to.equal(2);
    expect(timer3Log).to.equal(1);

  });

  test('Mixed .call and .add', () => {
    const $targets = utils.$(['.target-class:nth-child(1)', '.target-class:nth-child(2)', '.target-class:nth-child(3)']);
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    const tl = createTimeline({
      loop: 2,
      autoplay: false
    })
    .set($targets, {
      opacity: .5,
    }, 0)
    .add($targets, {
      id: 'test',
      duration: 500,
      opacity: [1, .5],
      delay: (el, i) => i * 500,
      ease: steps(1),
    }, 0)
    .call(() => { timer1Log += 1; }, 0)
    .call(() => { timer2Log += 1; }, 500)
    .call(() => { timer3Log += 1; }, 1000)
    .init()

    expect(timer1Log).to.equal(0);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);
    tl.seek(50);
    expect($targets[2].style.opacity).to.equal('0.5');
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(0);
    expect(timer3Log).to.equal(0);
    tl.seek(600);
    expect($targets[2].style.opacity).to.equal('0.5');
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(0);
    tl.seek(1000);
    expect(timer1Log).to.equal(1);
    expect(timer2Log).to.equal(1);
    expect(timer3Log).to.equal(1);
    expect($targets[2].style.opacity).to.equal('1');
  });

  test('.call with odd floating points values A', resolve => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    let timer4Log = 0;
    const tl = createTimeline({
      onComplete: () => {
        expect(timer1Log).to.equal(1);
        expect(timer2Log).to.equal(1);
        expect(timer3Log).to.equal(1);
        expect(timer4Log).to.equal(1);
        resolve();
      }
    })
    .call(() => ++timer1Log, 0)
    .call(() => ++timer2Log, 800)
    .call(() => ++timer3Log, 8700)
    .call(() => ++timer4Log, 8650)
    .seek(8650);
  });

  test('.call with odd floating points values B', resolve => {
    let timer1Log = 0;
    let timer2Log = 0;
    let timer3Log = 0;
    let timer4Log = 0;
    const tl = createTimeline({
      onComplete: () => {
        expect(timer1Log).to.equal(1);
        expect(timer2Log).to.equal(1);
        expect(timer3Log).to.equal(1);
        expect(timer4Log).to.equal(1);
        resolve();
      }
    })
    .call(() => ++timer1Log, 0)
    .call(() => ++timer2Log, 800)
    .call(() => ++timer3Log, 8000)
    .call(() => ++timer4Log, 8450)
    .seek(8400);
  });

  test('Set values should properly update on loop', () => {
    const $targets = utils.$(['.target-class:nth-child(1)', '.target-class:nth-child(2)', '.target-class:nth-child(3)']);
    const tl = createTimeline({
      loop: 2,
      autoplay: false
    })
    .set($targets, {
      opacity: .5,
    }, 0)
    .add($targets, {
      id: 'test',
      duration: 500,
      opacity: [1, .5],
      delay: (el, i) => i * 500,
      ease: steps(1),
    }, 0)
    .init()

    tl.seek(1250);
    expect($targets[2].style.opacity).to.equal('1');
    tl.seek(1750);
    expect($targets[2].style.opacity).to.equal('0.5');
  });

  test('Syncs looped timelines that fill one day at the exact length of a day', () => {
    const day = 86400000;
    const tl = createTimeline({ autoplay: false });
    // Cycles of 100 ms, 10 s and 1 h, each looped to fill the day, like the wheels of a clock.
    [100, 10000, 3600000].forEach(cycle => {
      const wheel = createTimeline({ loop: day / cycle - 1, defaults: { ease: 'linear' } })
      .add({ x: 0 }, { x: 360, duration: cycle });
      tl.sync(wheel, 0);
    });
    expect(tl.duration).to.equal(day);
    tl.seek(day / 2 + 50);
    expect(tl.currentTime).to.equal(day / 2 + 50);
  });

  test('Completes a looped timeline and a looped timer on a seek to the written sum of their loops', () => {
    let completes = 0;
    // Three loops of .1 sum to 0.30000000000000004 in floating point.
    const timeline = createTimeline({ loop: 2, autoplay: false, onComplete: () => completes++ })
    .add({ x: 0 }, { x: 360, duration: .1 });
    const timer = createTimer({ duration: .1, loop: 2, autoplay: false, onComplete: () => completes++ });
    timeline.seek(.3);
    timer.seek(.3);
    expect(timeline.duration).to.equal(.3);
    expect(timer.duration).to.equal(.3);
    expect(completes).to.equal(2);
  });

  test('Remove nested animations', resolve => {
    const [ $target ] = utils.$('#target-id');
    let timerLog = false;

    const timer = createTimer({
      duration: 30,
      onUpdate: () => { timerLog = true }
    });

    const animation = animate($target, {
      x: 100,
      duration: 30,
    });

    const tl = createTimeline({
      onComplete: self => {
        // The removal of the synced animation at 20 leaves the timer, which ends at 30.
        expect(self.duration).to.equal(30);
        expect(timerLog).to.equal(true);
        expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(0);
        resolve();
      }
    })
    .sync(timer)
    .sync(animation, 20);

    expect(timerLog).to.equal(false);
    expect(+$target.style.transform.replace(/[^\d.-]/g, '')).to.equal(0);

    tl.remove(animation);
  });

  test('Animating a child timeline progress should not corrupt parent render state via nested tick', () => {
    const [ $target1, $target2 ] = utils.$('.target-class');

    const innerTL = createTimeline({
      autoplay: false,
      defaults: { duration: 100, ease: 'linear' },
    })
    .add($target1, { translateX: 200 });

    let call1Count = 0;
    let call2Count = 0;

    const parentTL = createTimeline({
      autoplay: false,
      defaults: { ease: 'linear' },
    })
    .call(() => { call1Count += 1; }, 0)
    .add(innerTL, { progress: 1, duration: 200 })
    .add($target2, { translateY: 200, duration: 200 }, 0)
    .call(() => { call2Count += 1; }, 200);

    parentTL.seek(100);
    expect(call1Count).to.equal(1);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target2.style.transform).to.equal('translateY(100px)');

    parentTL.seek(200);
    expect(call2Count).to.equal(1);
    expect($target1.style.transform).to.equal('translateX(200px)');
    expect($target2.style.transform).to.equal('translateY(200px)');

    parentTL.seek(100);
    expect($target1.style.transform).to.equal('translateX(100px)');
    expect($target2.style.transform).to.equal('translateY(100px)');
    expect(call2Count).to.equal(2);

    parentTL.seek(0);
    expect(call1Count).to.equal(2);
  });

  test('Backward seek through a sibling-chain timeline writes the active child value, not the stale to-value of an earlier past-end sibling', () => {
    const target = { x: 0 };
    const tl = createTimeline({ autoplay: false, loop: true, defaults: { duration: 1000, ease: 'linear' } })
      .add(target, { x: 10 })
      .add(target, { x: 20 })
      .add(target, { x: 30 });
    // Forward seek to mid of the last segment so siblings 0/1 become past-end.
    tl.seek(3000.01);
    expect(target.x).to.be.closeTo(0.0001, 1e-12);
    // Backward seek (still inside last segment's range, but iteration order is now reversed). Without the fix, past-end siblings render at progress=1 in backward iteration order and segment 0 writes its to-value (10) last, masking the active segment's correct value.
    tl.seek(3000);
    expect(target.x).to.equal(0);
    // Continue backward into the dead-zone of segment 0 (still past the end of segments 0 / 1 in a hypothetical longer chain, but here we just verify segment 0 wins legitimately).
    tl.seek(2999.99);
    expect(target.x).to.be.closeTo(29.9999, 1e-9);
  });

  test('Seek into the delay of a child keeps the child before it in play', () => {
    const target = { x: 0 };
    const tl = createTimeline({ autoplay: false })
      .add(target, { x: { from: 0, to: 100, duration: 1000 }, ease: 'linear' }, 0)
      .add(target, { x: { to: 200, duration: 500, delay: 300 }, ease: 'linear' }, 500);
    tl.seek(400);
    expect(target.x).to.equal(40);
    // First forward entry into the delay of the second child
    tl.seek(600);
    expect(target.x).to.equal(60);
    tl.seek(900);
    expect(target.x).to.equal(104);
    tl.seek(600);
    expect(target.x).to.equal(60);
    tl.seek(1300);
    expect(target.x).to.equal(200);
    tl.seek(650);
    expect(target.x).to.equal(65);
    tl.seek(400);
    expect(target.x).to.equal(40);
    tl.seek(0);
    tl.seek(700);
    expect(target.x).to.equal(70);
  });

  test('Keeps the start value of a property with two names in a child when the timeline composes again', () => {
    const $target = /** @type {HTMLElement} */(document.querySelector('#target-id'));
    const tl = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add($target, { x: 100, opacity: 0, duration: 1000 })
      .add($target, { x: -300, translateX: 200, duration: 500 }, 500);
    const read = () => [500, 600, 1000].map(time => (tl.seek(time), $target.style.transform));
    expect(read()).to.deep.equal(['translateX(50px)', 'translateX(80px)', 'translateX(200px)']);
    // Remove another property so the timeline composes its takeovers again.
    tl.remove($target, 'opacity');
    expect(read()).to.deep.equal(['translateX(50px)', 'translateX(80px)', 'translateX(200px)']);
    tl.revert();
  });

  test('Backward seek before a negative delay sibling start restores the previous child end value', () => {
    const targets = [{ y: 0 }, { y: 0 }, { y: 0 }];
    const tl = createTimeline({ autoplay: false })
      .add(targets, { y: { to: 1, duration: 100 }, ease: 'linear' }, 0)
      .add(targets, { y: { to: 2, duration: 100, delay: (t, i) => [-50, 0, 300][i] }, ease: 'linear' }, 200);
    expect(tl.duration).to.equal(600);
    tl.seek(600);
    expect(targets[0].y).to.equal(2);
    expect(targets[1].y).to.equal(2);
    expect(targets[2].y).to.equal(2);
    // The last target tween spans 500 to 600, seeking back before its start must restore the first child end value
    tl.seek(400);
    expect(targets[0].y).to.equal(2);
    expect(targets[1].y).to.equal(2);
    expect(targets[2].y).to.equal(1);
    tl.seek(175);
    expect(targets[0].y).to.equal(1.25);
    expect(targets[1].y).to.equal(1);
    expect(targets[2].y).to.equal(1);
    tl.seek(50);
    expect(targets[0].y).to.equal(0.5);
    expect(targets[1].y).to.equal(0.5);
    expect(targets[2].y).to.equal(0.5);
    tl.seek(550);
    expect(targets[0].y).to.equal(2);
    expect(targets[1].y).to.equal(2);
    expect(targets[2].y).to.equal(1.5);
  });

  test('Backward seek re-entering an earlier child range keeps the active child value', () => {
    const target = { v: 0 };
    const tl = createTimeline({ autoplay: false })
      .add(target, { v: [{ to: 1, duration: 100 }, { to: 2, duration: 100 }, { to: 3, duration: 200 }], ease: 'linear' }, 0)
      .add(target, { v: { to: 4.5, duration: 300 }, ease: 'linear' }, 300);
    expect(tl.duration).to.equal(600);
    tl.seek(600);
    expect(target.v).to.equal(4.5);
    // The first child re-renders on backward re-entry, its keyframes must yield to the second child write
    tl.seek(360);
    expect(target.v).to.be.closeTo(2.9, 1e-12);
    tl.seek(250);
    expect(target.v).to.equal(2.25);
    tl.seek(150);
    expect(target.v).to.equal(1.5);
  });

  test('A past-end child whose delay exceeds its duration must not overwrite a later sibling on a forward seek', () => {
    // The dot pop child animates to 14.5 by 1250, then holds it until the outro at 1600, so y is 14.5 across [1250,1600].
    // The expand child has delay 300 greater than its 200 duration, so once past its end its iteration time equals its
    // duration, which is below its delay. That used to re-trigger a render of the finished tween on a forward seek and
    // overwrite dot pop's held value with expand's 0.75. A fresh seek was always correct, only a sequential seek broke.
    const target = { y: 0 };
    const tl = createTimeline({ autoplay: false })
      .add(target, { y: [{ to: -2.5, duration: 150 }, { to: -2.53, duration: 150 }], ease: 'linear' }, 500)
      .add(target, { y: { to: 0.75, duration: 200, delay: 300 }, ease: 'linear' }, 550)
      .add(target, { y: { to: 14.5, duration: 150 }, ease: 'linear' }, 1100)
      .add(target, { y: 5.5, duration: 200, ease: 'linear' }, 1600);
    // Seek forward into the hold so the previous time is set, then step forward again across it.
    tl.seek(1250);
    expect(target.y).to.equal(14.5);
    tl.seek(1300);
    expect(target.y).to.equal(14.5);
    tl.seek(1450);
    expect(target.y).to.equal(14.5);
  });

  test('An implicit from chains from the latest live sibling, skipping an overridden mid-chain keyframe', () => {
    // The dot pop child leaves y at 14.5 before the outro, so the outro's bare to value must start from 14.5.
    // expand squeeze-overrides recover's last keyframe in place, so that keyframe sits overridden mid-chain before dot pop.
    // The from walk must skip the overridden keyframe and reach dot pop, not stop at it and chain from the stale -2.5.
    const target = { y: 0 };
    const tl = createTimeline({ autoplay: false })
      .add(target, { y: [{ to: -2.5, duration: 200 }, { to: -2.53, duration: 200 }], ease: 'linear' }, 1000)
      .add(target, { y: { to: 0.75, duration: 2000, delay: 700 }, ease: 'linear' }, 1100)
      .add(target, { y: { to: 14.5, duration: 200 }, ease: 'linear' }, 5000)
      .add(target, { y: 5.5, duration: 200, ease: 'linear' }, 8000)
      .init();
    tl.seek(5200);
    expect(target.y).to.equal(14.5); // dot pop landed, the live value before the outro
    tl.seek(8000);
    expect(target.y).to.equal(14.5); // outro starts continuous, the bug chained from the stale -2.5
    tl.seek(8100);
    expect(target.y).to.equal(10); // midpoint of 14.5 down to 5.5, the bug gives 1.5 from the snapped start
  });

  test('Keeps unrelated timeline properties and callbacks after removal', () => {
    const a = { x: 10, y: 20 };
    const b = { x: 30 };
    let calls = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(a, { x: 110, y: 220, duration: 100 }, 0)
      .add(b, { x: 230, duration: 200 }, 0)
      .call(() => calls++, 150);
    timeline.seek(50);
    timeline.remove(a, 'x').seek(75);
    expect([a.x, a.y, b.x]).to.deep.equal([60, 170, 105]);
    timeline.remove(a).seek(160);
    expect([a.x, a.y, b.x]).to.deep.equal([60, 170, 190]);
    expect(calls).to.equal(1);
    expect(timeline.duration).to.equal(200);
    expect(timeline.cancelled).to.equal(false);
    timeline.seek(200);
    expect(b.x).to.equal(230);
    timeline.cancel();
  });

  test('Keeps the longest child duration after staggered additions', () => {
    const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
    const timeline = createTimeline({ autoplay: false, loop: 2 })
      .add(targets, { x: 100, duration: (_, i) => [500, 20, 10][i] }, (_, i) => i * 100);
    expect(timeline.iterationDuration).to.equal(500);
    expect(timeline.duration).to.equal(1500);
    timeline.cancel();
  });

  test('Includes a stretched child when extending a timeline', () => {
    /** @type {JSAnimation} */
    let child;
    const timeline = createTimeline({ autoplay: false })
      .add({ x: 0 }, { x: [0, 100], duration: 100, onRender: self => { child = self; } });
    child.stretch(400);
    timeline.add({ x: 0 }, { x: 100, duration: 50 }, 0);
    expect(timeline.duration).to.equal(400);
    timeline.cancel();
  });

  test('Updates timeline duration before appending after a child stretches', () => {
    /** @type {JSAnimation} */
    let child;
    const next = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add({ x: 0 }, { x: [0, 100], duration: 100, onRender: self => { child = self; } });
    child.stretch(200);
    expect(timeline.duration).to.equal(200);
    child.stretch(50);
    expect(timeline.duration).to.equal(50);
    timeline.add(next, { x: 100, duration: 50 });
    expect(timeline.duration).to.equal(100);
    timeline.seek(75);
    expect(next.x).to.equal(50);
    timeline.cancel();
  });

  test('Seeks a completed animation after syncing it to a timeline', async () => {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 100, ease: 'linear', autoplay: false });
    animation.seek(100);
    const completed = await animation;
    const timeline = createTimeline({ autoplay: false }).sync(completed);
    timeline.seek(50);
    expect(target.x).to.equal(50);
    timeline.cancel();
    animation.cancel();
  });

  test('Ends a delayed duration 0 child tween on its to value at the timeline end', () => {
    const target = { v: 1 };
    const timeline = createTimeline({ autoplay: false })
      .add(target, { v: { to: 0, duration: 0, delay: 8 } }, 130);
    timeline.seek(timeline.duration);
    // Before the fix, the default ease left 7.9e-9, which a boolean property such as visible reads as true.
    expect(target.v).to.equal(0);
    timeline.cancel();
  });

  test('Ends a child with a playback rate on its end value when a later child animates the same property', () => {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 2, duration: 50, playbackRate: 2 }, 100)
      .add(target, { x: 80, duration: 50 }, 300);
    timeline.seek(228.57);
    expect(target.x).to.equal(2);
    timeline.seek(100.2);
    timeline.seek(228.57);
    expect(target.x).to.equal(2);
    timeline.cancel();
  });

  test('Shows the end value of a reversed child with keyframes in its delay after a seek before the child', () => {
    const target = { u: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { u: 78, duration: 150 }, 0)
      .add(target, { u: [{ to: 84, duration: 150, delay: 25 }, { to: 72, duration: 50 }], reversed: true }, 400)
      .init();
    timeline.seek(313.57);
    timeline.seek(413.77);
    expect(target.u).to.equal(72);
    timeline.cancel();
  });

  test('Updates a parent when a backward seek leaves its final endpoint', () => {
    const target = { x: 0 };
    const events = [];
    const timeline = createTimeline({
      autoplay: false, loop: 1, defaults: { ease: 'linear' },
      onUpdate: () => events.push('update'), onRender: () => events.push('render'),
    }).add(target, { x: 100, duration: 100 });
    try {
      timeline.seek(200);
      events.length = 0;
      timeline.seek(195);
      expect(target.x).to.equal(95);
      expect(events).to.deep.equal(['update', 'render']);
    } finally {
      timeline.cancel();
    }
  });

  test('Checks each child type once when removing a timeline property', () => {
    const targets = Array.from({ length: 100 }, () => ({ x: 0, y: 0 }));
    const timeline = createTimeline({ autoplay: false });
    for (let i = 0; i < targets.length; i++) {
      timeline.add(targets[i], { x: 100, y: 200, duration: 100, ease: 'linear' }, 0);
    }
    const restore = [];
    let reads = 0;
    let writes = 0;
    for (let child = timeline._head; child; child = child._next) {
      const current = child;
      let value = child._hasChildren;
      Object.defineProperty(current, '_hasChildren', {
        configurable: true,
        get() { reads++; return value; },
        set(next) { writes++; value = next; },
      });
      restore.push(() => Object.defineProperty(current, '_hasChildren', { value, writable: true, configurable: true }));
    }
    try {
      timeline.remove(targets[0], 'x');
      expect(reads).to.equal(targets.length);
      expect(writes).to.equal(0);
      timeline.seek(50);
      expect(targets.map(target => target.x)).to.deep.equal(targets.map((target, i) => i ? 50 : 0));
      expect(targets.every(target => target.y === 100)).to.equal(true);
    } finally {
      for (let i = 0; i < restore.length; i++) restore[i]();
      timeline.cancel();
    }
  });

  test('Completes a stretched timeline on a seek to its new duration', () => {
    let completes = 0;
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, onComplete: () => completes++ })
    .add(target, { x: 100, duration: 200, delay: 100, ease: 'linear' });
    timeline.stretch(250);
    // The child ended at 250.00000000000334 and never completed.
    timeline.seek(250);
    expect(timeline.completed).to.equal(true);
    expect(completes).to.equal(1);
    expect(target.x).to.equal(100);
  });

  test('Gives the labels and the children back after a stretch to 0', () => {
    const timeline = createTimeline({ autoplay: false })
    .add({ x: 0 }, { x: 1, duration: 100 })
    .label('L', 50)
    .add({ x: 0 }, { x: 1, duration: 100 });
    timeline.stretch(0);
    timeline.stretch(400);
    // The labels and the offsets stayed at 0 for good.
    expect(timeline.labels.L).to.equal(100);
    expect(getChildAtIndex(timeline, 1)._offset).to.equal(200);
    expect(getChildAtIndex(timeline, 1).duration).to.equal(200);
    expect(timeline.duration).to.equal(400);
  });

  test('Stops a child with a playbackRate below 1 halfway at the end of its timeline', () => {
    const target = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000, playbackRate: .5, onComplete: () => completes++ }, 0);
    timeline.seek(500);
    timeline.seek(1000);
    // The child plays at half speed, so the end of the timeline reaches only half of it.
    expect(target.x).to.equal(50);
    expect(completes).to.equal(0);
  });

  test('Completes a child with a playbackRate below 1 at each loop of its timeline', () => {
    const target = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, loop: 1, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000, playbackRate: .5, onComplete: () => completes++ }, 0);
    timeline.seek(500);
    timeline.seek(2000);
    expect(target.x).to.equal(100);
    expect(completes).to.equal(2);
  });

  test('Completes a child with a negative position when its timeline loops', () => {
    const target = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, loop: 1, defaults: { ease: 'linear' } })
    .add({ x: 0 }, { x: 100, duration: 1000 }, 0)
    .add(target, { x: 100, duration: 1100, onComplete: () => completes++ }, -200);
    timeline.seek(850);
    timeline.seek(1050);
    expect(completes).to.equal(1);
  });

  test('Moves a call with a stretch that rounds its duration back to zero', () => {
    let calls = 0;
    const timeline = createTimeline({ autoplay: false })
    .call(() => calls++, 500)
    .add({ x: 0 }, { x: 1, duration: 1000 }, 0);
    timeline.stretch(1400);
    timeline.seek(699);
    expect(calls).to.equal(0);
    timeline.seek(700);
    expect(calls).to.equal(1);
  });

  test('Reaches the last keyframe value of a child at the end of a stretched timeline', () => {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false })
    .add(target, { x: [117, .4, -118], duration: 1658.7, ease: 'linear' }, 439);
    timeline.stretch(1331.4);
    timeline.seek(1331.4);
    expect(target.x).to.equal(-118);
  });

  test('Scales the position of a call with its stretched timeline', () => {
    let calls = 0;
    const timeline = createTimeline({ autoplay: false })
    .add({ x: 0 }, { x: 100, duration: 300 }, 0)
    .call(() => calls++, 300);
    timeline.stretch(1873.5);
    timeline.seek(1850);
    expect(calls).to.equal(0);
    timeline.seek(1873.5);
    expect(calls).to.equal(1);
  });

  test('Completes every child of a stretched timeline with decimal times', () => {
    const target = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add({ x: 0 }, { x: 100, duration: 139, delay: 156 }, 278)
    .add({ x: 0 }, { x: 100, duration: 67, delay: 19 }, 289)
    .add(target, { x: 100, duration: 392, delay: 94, onComplete: () => completes++ }, 251);
    timeline.stretch(414.9);
    timeline.seek(timeline.duration);
    // The end time minus the delay gave 220.67951153324285 below the duration of 220.67951153324287.
    expect(target.x).to.equal(100);
    expect(completes).to.equal(1);
  });

  test('Completes each child of a stretched timeline at its scaled end', () => {
    const first = { x: 0 };
    const last = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(first, { x: 100, duration: 200, delay: 50, onComplete: () => completes++ }, 100)
    .add(last, { x: 100, duration: 400, delay: 100, onComplete: () => completes++ }, 200);
    timeline.stretch(310.9);
    // The end time of the first child minus its delay gives its rounded duration of 88.8285714.
    timeline.seek(155.45);
    expect(first.x).to.equal(100);
    expect(completes).to.equal(1);
    // The stretch rounds the duration of the last child up, and places the child from its end at 310.9.
    timeline.seek(timeline.duration);
    expect(last.x).to.equal(100);
    expect(completes).to.equal(2);
  });

  test('Completes a child at its scaled end after a stretch', () => {
    const target = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 12, delay: 111, onComplete: () => completes++ }, 37)
    .add({ x: 0 }, { x: 100, duration: 768 }, 0);
    timeline.stretch(201);
    // The child ends at 160 of 768, so at 41.875 of 201, a position and a delay rounded to 7 decimals end it 1e-7 later.
    timeline.seek(41.875);
    expect(target.x).to.equal(100);
    expect(completes).to.equal(1);
  });

  test('Scales the delay of a child like its stretched timeline', () => {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false })
    .add(target, { x: 100, duration: 1, delay: 999, ease: 'linear' }, 0);
    timeline.stretch(1000 / 3);
    // The child starts at 333, a delay scaled like the rounded duration of 0.3333333 starts it at 332.9999667.
    timeline.seek(333.1666667);
    expect(target.x).to.be.closeTo(50, .001);
  });

  test('Completes the last child of a stretched timeline once on repeated seeks to the end', () => {
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add({ x: 0 }, { x: 100, duration: 201, delay: 87 }, 215)
    .add({ x: 0 }, { x: 100, duration: 91, delay: 147 }, 138)
    .add({ x: 0 }, { x: 100, duration: 208, delay: 65, onComplete: () => completes++ }, 358);
    timeline.stretch(1011.2);
    timeline.seek(1011.2);
    timeline.seek(1011.2);
    expect(completes).to.equal(1);
  });

  test('Starts a loop of a looped child of a stretched timeline at its exact start', () => {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false })
    .add(target, { x: 100, duration: 200, loop: 3, delay: 80, ease: 'linear' }, 0);
    timeline.stretch(timeline.duration * .37);
    // An iteration of 74.00000000000001 showed the end of the second loop at the start of the third.
    timeline.seek(148 + 80 * .37);
    expect(getChildAtIndex(timeline, 0).iterationDuration).to.equal(74);
    expect(getChildAtIndex(timeline, 0).currentIteration).to.equal(2);
    expect(target.x).to.equal(0);
  });

  test('Starts the second loop of a looped child of a stretched timeline at its exact start', () => {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false })
    .add(target, { x: 100, duration: 100, loop: 3, delay: 80, ease: 'linear' }, 0);
    timeline.stretch(timeline.duration * .37);
    // The start of the second loop at 66.6 minus the delay of 29.6 gives 36.99999999999999, below the iteration of 37.
    timeline.seek(66.6);
    expect(getChildAtIndex(timeline, 0).currentIteration).to.equal(1);
    expect(target.x).to.equal(0);
  });

  test('Keeps the iteration duration of a looped child of a timeline stretched to 100 and back', () => {
    const timeline = createTimeline({ autoplay: false })
    .add({ x: 0 }, { x: 100, duration: 100, loop: 3, delay: 80 }, 0);
    timeline.stretch(177.6);
    // A scale of the iteration on each stretch gave 36.9999999 after a stretch to 100 and back.
    timeline.stretch(100).stretch(177.6);
    expect(getChildAtIndex(timeline, 0).iterationDuration).to.equal(37);
  });

  test('Applies the from values of children when they are added', () => {
    const first = { opacity: 1 };
    const second = { y: 0 };
    const tl = createTimeline({ autoplay: false })
      .add(first, { opacity: [0, 1], duration: 300 }, 500)
      .add(second, { y: [50, 0], duration: 300 }, 800);
    expect([first.opacity, second.y]).to.deep.equal([0, 50]);
    tl.revert();
  });

  test('Skips a call whose callback is not a function', () => {
    const calls = [];
    const timeline = createTimeline({ autoplay: false })
    .call(null, 5)
    // @ts-expect-error - not a valid callback
    .call('call', 6)
    .call(() => calls.push(7), 7)
    .add({ x: 0 }, { x: 1, duration: 10 }, 0);
    timeline.seek(10);
    timeline.seek(0);
    expect(calls).to.deep.equal([7, 7]);
    timeline.cancel();
  });

  test('Reads an iteration duration of 0 on set children and children of 0 ms properties', () => {
    const timeline = createTimeline({ autoplay: false })
    .set({ x: 0 }, { x: 1 }, 100)
    .add({ y: 0 }, { y: 1, duration: 0 }, 100)
    .call(() => {}, 100);
    for (let i = 0; i < 3; i++) expect(getChildAtIndex(timeline, i).iterationDuration).to.equal(0);
    timeline.cancel();
  });

  test('Reads an iteration progress of 0 on a 0 ms timer', () => {
    // A division by the zero length gives NaN.
    expect(createTimer({ duration: 0, autoplay: false }).iterationProgress).to.equal(0);
  });

  test('Completes a looped timeline of calls at once when it reverses', () => {
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, loop: 2, onComplete: () => completes++ })
    .call(() => {}, 0);
    timeline.reverse();
    expect(timeline.completed).to.equal(true);
    expect(completes).to.equal(1);
    timeline.cancel();
  });

});
