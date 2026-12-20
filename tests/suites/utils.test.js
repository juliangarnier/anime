import {
  utils,
  animate,
  createTimeline,
} from '../../dist/modules/index.js';

import {
  expect,
  addChild,
  removeChild,
  getChildAtIndex,
  getChildLength,
} from '../utils.js';

import {
  testObject,
  anOtherTestObject,
} from '../setup.js';

suite('Utils', () => {

  test('Get a single DOM element', () => {
    const [ $target ] = utils.$('#target-id');
    expect($target).to.deep.equal(document.querySelector('#target-id'));
  });

  test('Get a multiple DOM elements', () => {
    const targets = utils.$('.target-class');
    const $query = document.querySelectorAll('.target-class');
    expect(targets).to.deep.equal([$query[0], $query[1], $query[2], $query[3]]);
  });

  test('Get Object properties', () => {
    const plainValue = utils.get(testObject, 'plainValue');
    const valueWithUnit = utils.get(testObject, 'valueWithUnit');
    const multiplePLainValues = utils.get(testObject, 'multiplePLainValues');
    const multipleValuesWithUnits = utils.get(testObject, 'multipleValuesWithUnits');

    expect(plainValue).to.equal(10);
    expect(valueWithUnit).to.equal('10px');
    expect(multiplePLainValues).to.equal('16 32 64 128');
    expect(multipleValuesWithUnits).to.equal('16px 32em 64% 128ch');
  });

  test('Undefined targets should return an empty array', () => {
    const targets = utils.$('.targets-doesnt-exist');
    expect(targets).to.deep.equal([]);
  });

  test('Set Object properties', () => {
    utils.set(testObject, {
      plainValue: 42,
      valueWithUnit: '42px',
      multiplePLainValues: '40 41 42 43',
      multipleValuesWithUnits: '40px 41em 42% 43ch',
    });

    expect(testObject.plainValue).to.equal(42);
    expect(testObject.valueWithUnit).to.equal('42px');
    expect(testObject.multiplePLainValues).to.equal('40 41 42 43');
    expect(testObject.multipleValuesWithUnits).to.equal('40px 41em 42% 43ch');
  });

  test('Get DOM attributes', () => {
    const withWithAttributeWidth = utils.get('.with-width-attribute', 'width');
    const withWithAttributeIndex = utils.get('.with-width-attribute', 'data-index');
    const inputNumberMin = utils.get('#input-number', 'min');
    const inputNumberMax = utils.get('#input-number', 'max');

    expect(withWithAttributeWidth).to.equal('16px'); // 1rem
    expect(withWithAttributeIndex).to.equal('1');
    expect(inputNumberMin).to.equal('0');
    expect(inputNumberMax).to.equal('100');
  });

  test('Set DOM attributes', () => {
    utils.set('.with-width-attribute', {
      width: 41,
      'data-index': 42
    });

    utils.set('#input-number', {
      min: 41,
      max: 42
    });

    const withWithAttributeWidth = utils.get('.with-width-attribute', 'width');
    const withWithAttributeIndex = utils.get('.with-width-attribute', 'data-index');
    const inputNumberMin = utils.get('#input-number', 'min');
    const inputNumberMax = utils.get('#input-number', 'max');

    expect(withWithAttributeWidth).to.equal('41px');
    expect(withWithAttributeIndex).to.equal('42');
    expect(inputNumberMin).to.equal('41');
    expect(inputNumberMax).to.equal('42');
  });

  test('Get CSS properties', () => {
    const targetIdWidth = utils.get('#target-id', 'width');
    const cssPrpertiesWidth = utils.get('.css-properties', 'width');
    const withInlineStylesWidth = utils.get('.with-inline-styles', 'width');

    expect(targetIdWidth).to.equal('16px'); // 1rem
    expect(cssPrpertiesWidth).to.equal('150px');
    expect(withInlineStylesWidth).to.equal('200px');
  });

  test('Set CSS properties', () => {
    utils.set(['#target-id', '.css-properties', '.with-inline-styles'], {
      width: 42
    })

    expect(utils.get('#target-id', 'width')).to.equal('42px');
    expect(utils.get('.css-properties', 'width')).to.equal('42px');
    expect(utils.get('.with-inline-styles', 'width')).to.equal('42px');
  });

  test('Get CSS transforms', () => {
    utils.set(['#target-id', '.with-inline-transforms'], {
      translateX: 41,
      translateY: 1, // has inline rem unit
      rotate: 42,
      scale: 1,
    });

    expect(utils.get('.with-inline-transforms', 'translateX')).to.equal('41px');
    expect(utils.get('.with-inline-transforms', 'translateY')).to.equal('1rem');
    expect(utils.get('.with-inline-transforms', 'rotate')).to.equal('42deg');
    expect(utils.get('.with-inline-transforms', 'scale')).to.equal('1');
  });

  test('Get CSS transforms', () => {
    expect(utils.get('.with-inline-transforms', 'translateX')).to.equal('10px');
    expect(utils.get('.with-inline-transforms', 'translateY')).to.equal('-0.5rem'); // Has rem
  });

  test('Get Object properties and convert unit', () => {
    expect(utils.get('#target-id', 'width', 'rem')).to.equal('1rem');
    expect(utils.get('#target-id', 'width', 'px')).to.equal('16px');
  });

  test('Set Object properties to specific unit', () => {
    utils.set(testObject, {
      plainValue: '42px',
      valueWithUnit: '42rem',
      multiplePLainValues: '40% 41px 42rem 43vh',
      multipleValuesWithUnits: '40% 41px 42rem 43vh',
    });

    expect(testObject.plainValue).to.equal('42px');
    expect(testObject.valueWithUnit).to.equal('42rem');
    expect(testObject.multiplePLainValues).to.equal('40% 41px 42rem 43vh');
    expect(testObject.multipleValuesWithUnits).to.equal('40% 41px 42rem 43vh');
  });

  test('Set relative values applies the operator once', () => {
    const target = { add: 12, subtract: 12, multiply: 12, unit: '12px', fn: 12 };
    utils.set(target, {
      add: '+=2',
      subtract: '-=2',
      multiply: '*=2',
      unit: '+=2px',
      fn: () => '+=2',
    });
    // Applying the operator twice gives 16, 8, 48, '16px' and 16.
    expect(target.add).to.equal(14);
    expect(target.subtract).to.equal(10);
    expect(target.multiply).to.equal(24);
    expect(target.unit).to.equal('14px');
    expect(target.fn).to.equal(14);
  });

  test('Set a function value calls it once for each target', () => {
    const calls = [];
    utils.set([{ x: 0 }, { x: 0 }], { x: (_, i) => { calls.push(i); return 5; } });
    // Resolving the value for the start and the end calls it twice for each target.
    expect(calls).to.deep.equal([0, 1]);
  });

  test('Set values in object form', () => {
    const target = { x: 12, y: 12 };
    // Reading the object as a value throws.
    utils.set(target, { x: { to: '+=2' }, y: { from: 1, to: '+=2' } });
    expect([target.x, target.y]).to.deep.equal([14, 3]);
  });

  test('Set booleans as booleans on objects and attributes, CSS keeps 1 and 0', () => {
    const target = { on: false, off: true };
    const [ $target ] = utils.$('#target-id');
    utils.set(target, { on: true, off: false });
    utils.set($target, { 'aria-pressed': true, '--on': true });
    // Before 5.1.0 the object read 1 and 0 and the attribute '1'.
    expect([target.on, target.off]).to.deep.equal([true, false]);
    expect($target.getAttribute('aria-pressed')).to.equal('true');
    // CSS has no boolean, a variable stays usable in calc().
    expect($target.style.getPropertyValue('--on')).to.equal('1');
    $target.removeAttribute('aria-pressed');
    $target.style.removeProperty('--on');
  });

  test('Set values that carry metadata keys sets their to', () => {
    const target = { count: 0, quality: 'low' };
    utils.set(target, { count: { to: 80, min: 1, max: 200, step: 1 }, quality: { to: 'high', options: ['low', 'high'] } });
    // The other keys are metadata for an editor, the target gets the plain values.
    expect([target.count, target.quality]).to.deep.equal([80, 'high']);
  });

  test('Set relative CSS values applies the operator once', () => {
    utils.set('#target-id', { width: 16 });
    utils.set('#target-id', { width: '+=2' });
    // Applying the operator twice gives '20px'.
    expect(utils.get('#target-id', 'width')).to.equal('18px');
  });

  test('Set a value with fewer numbers than the current value', () => {
    const target = { points: '1 2 3 4' };
    const setter = utils.set(target, { points: '10 20' });
    // Reading the start value from the target fills the set value to '10 20 0 0'.
    expect(target.points).to.equal('10 20');
    setter.seek(0);
    expect(target.points).to.equal('10 20');
  });

  test('Add child to linked list', () => {
    const parentList = {
      _head: null,
      _tail: null,
    }

    const child1 = { id: 1, _prev: null, _next: null, _priority: 1 };
    const child2 = { id: 2, _prev: null, _next: null, _priority: 1 };
    const child3 = { id: 3, _prev: null, _next: null, _priority: 1 };

    addChild(parentList, child1);

    expect(parentList._head.id).to.equal(1);
    expect(parentList._tail.id).to.equal(1);

    addChild(parentList, child2);

    expect(parentList._head.id).to.equal(1);
    expect(parentList._tail.id).to.equal(2);
    expect(child1._prev).to.equal(null);
    expect(child1._next.id).to.equal(2);
    expect(child2._prev.id).to.equal(1);
    expect(child2._next).to.equal(null);

    addChild(parentList, child3);

    expect(parentList._head.id).to.equal(1);
    expect(parentList._tail.id).to.equal(3);
    expect(child1._prev).to.equal(null);
    expect(child1._next.id).to.equal(2);
    expect(child2._prev.id).to.equal(1);
    expect(child2._next.id).to.equal(3);
    expect(child3._prev.id).to.equal(2);
    expect(child3._next).to.equal(null);
  });

  test('Add child to linked list with sorting', () => {
    const parentList = {
      _head: null,
      _tail: null,
    }

    const child1 = { id: 1, _prev: null, _next: null, _priority: 999 };
    const child2 = { id: 2, _prev: null, _next: null, _priority: 42 };
    const child3 = { id: 3, _prev: null, _next: null, _priority: 100 };

    const sortMethod = (prev, child) => prev._priority > child._priority;

    addChild(parentList, child1, sortMethod);

    expect(parentList._head.id).to.equal(1);
    expect(parentList._tail.id).to.equal(1);

    addChild(parentList, child2, sortMethod);

    expect(parentList._head.id).to.equal(2);
    expect(parentList._tail.id).to.equal(1);

    expect(child2._prev).to.equal(null);
    expect(child2._next.id).to.equal(1);

    expect(child1._prev.id).to.equal(2);
    expect(child1._next).to.equal(null);

    addChild(parentList, child3, sortMethod);

    expect(parentList._head.id).to.equal(2);
    expect(parentList._tail.id).to.equal(1);
    expect(child2._prev).to.equal(null);
    expect(child2._next.id).to.equal(3);

    expect(child3._prev.id).to.equal(2);
    expect(child3._next.id).to.equal(1);

    expect(child1._prev.id).to.equal(3);
    expect(child1._next).to.equal(null);
  });

  test('Remove child from linked list', () => {
    const parentList = {
      _head: null,
      _tail: null,
    }

    const child1 = { id: 1, _prev: null, _next: null, _priority: 999 };
    const child2 = { id: 2, _prev: null, _next: null, _priority: 42 };
    const child3 = { id: 3, _prev: null, _next: null, _priority: 100 };

    addChild(parentList, child1);
    addChild(parentList, child2);
    addChild(parentList, child3);

    removeChild(parentList, child1);

    expect(child1._prev).to.equal(null);
    expect(child1._next).to.equal(null);

    expect(parentList._head.id).to.equal(2);
    expect(parentList._tail.id).to.equal(3);

    expect(child2._prev).to.equal(null);
    expect(child2._next.id).to.equal(3);

    expect(child3._prev.id).to.equal(2);
    expect(child3._next).to.equal(null);

    removeChild(parentList, child3);

    expect(child3._prev).to.equal(null);
    expect(child3._next).to.equal(null);

    expect(parentList._head.id).to.equal(2);
    expect(parentList._tail.id).to.equal(2);

    expect(child2._prev).to.equal(null);
    expect(child2._next).to.equal(null);
  });

  test('utils.shuffle', () => {
    const array = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    const sum = array.reduce((a, b) => a + b, 0);
    const a = [...array];
    for (let i = 0; i < 100; i++) {
      const s = utils.shuffle(a);
      expect(s.reduce((a, b) => a + b, 0)).to.equal(sum);
      expect(s.length).to.equal(array.length);
      expect(array).to.not.deep.equal(s);
    }
  });

  test('utils.random positional draws integers within range that vary', () => {
    const values = [];
    for (let i = 0; i < 100; i++) {
      const value = utils.random(10, 20);
      expect(value).to.be.within(10, 20);
      expect(value % 1).to.equal(0);
      values.push(value);
    }
    expect(new Set(values).size).to.be.above(1);
  });

  test('utils.random object form honours min, max and decimals', () => {
    let fractionalSeen = false;
    for (let i = 0; i < 100; i++) {
      const value = utils.random({ min: 1000, max: 2000, decimals: 2 });
      expect(value).to.be.within(1000, 2000);
      if (value % 1 !== 0) fractionalSeen = true;
    }
    expect(fractionalSeen).to.equal(true);
  });

  test('utils.random with a seed is reproducible and seed-dependent', () => {
    expect(utils.random({ min: 0, max: 1000000, seed: 7 })).to.equal(utils.random({ min: 0, max: 1000000, seed: 7 }));
    expect(utils.random({ min: 0, max: 1000000, seed: 7 })).to.not.equal(utils.random({ min: 0, max: 1000000, seed: 8 }));
  });

  test('utils.random with perTarget returns a generator drawing varying values in range', () => {
    const generator = utils.random({ min: 1000, max: 2000, perTarget: true });
    expect(generator).to.be.a('function');
    const values = [];
    for (let i = 0; i < 100; i++) {
      const value = generator();
      expect(value).to.be.within(1000, 2000);
      values.push(value);
    }
    expect(new Set(values).size).to.be.above(1);
  });

  test('utils.random with perTarget and a seed draws a reproducible varying sequence', () => {
    const a = utils.random({ min: 0, max: 1000, seed: 3, perTarget: true });
    const b = utils.random({ min: 0, max: 1000, seed: 3, perTarget: true });
    const sequence = [];
    for (let i = 0; i < 20; i++) {
      const value = a();
      expect(b()).to.equal(value);
      sequence.push(value);
    }
    expect(new Set(sequence).size).to.be.above(1);
  });

  test('Draws a separate value, delay and duration for each target with utils.random perTarget', () => {
    const generators = () => ({
      x: utils.random({ min: 100, max: 200, seed: 1, perTarget: true }),
      delay: utils.random({ min: 0, max: 50, seed: 2, perTarget: true }),
      duration: utils.random({ min: 100, max: 300, seed: 3, perTarget: true }),
    });
    const targets = [0, 1, 2, 3].map(() => ({ x: 0 }));
    const drawn = generators();
    const animation = animate(targets, { x: drawn.x, delay: drawn.delay, duration: drawn.duration, ease: 'inQuad', autoplay: false });
    // The same seeds replay the draws, one per target in target order.
    const expected = generators();
    const xs = targets.map(() => expected.x());
    const delays = targets.map(() => expected.delay());
    const durations = targets.map(() => expected.duration());
    expect(new Set(xs).size).to.equal(targets.length);
    // The smallest delay becomes the animation delay, seek times start after it.
    const firstDelay = Math.min(...delays);
    for (const time of [30, 120, 250, 400, 120]) {
      animation.seek(time);
      targets.forEach((target, i) => {
        const progress = Math.min(1, Math.max(0, (time - (delays[i] - firstDelay)) / durations[i]));
        expect(target.x).to.be.closeTo(xs[i] * progress * progress, 1e-9);
      });
    }
    animation.cancel();
  });

  test('utils.createSeededRandom draws a reproducible varying sequence and honours per-call range', () => {
    const a = utils.createSeededRandom(42);
    const b = utils.createSeededRandom(42);
    const sequence = [];
    let aboveDefaultMax = false;
    for (let i = 0; i < 20; i++) {
      const value = a(0, 1000);
      expect(b(0, 1000)).to.equal(value);
      expect(value).to.be.within(0, 1000);
      if (value > 1) aboveDefaultMax = true;
      sequence.push(value);
    }
    expect(new Set(sequence).size).to.be.above(1);
    expect(aboveDefaultMax).to.equal(true);
  });

  test('utils.createSeededRandom diverges for different seeds', () => {
    const a = utils.createSeededRandom(1);
    const b = utils.createSeededRandom(2);
    expect(a(0, 1000000)).to.not.equal(b(0, 1000000));
  });

  test('utils.createSeededRandom accepts a params object and perTarget honouring its range', () => {
    expect(utils.createSeededRandom(8)({ min: 1000, max: 2000 })).to.be.within(1000, 2000);
    const generator = utils.createSeededRandom(8)({ min: 1000, max: 2000, perTarget: true });
    expect(generator).to.be.a('function');
    const values = [];
    for (let i = 0; i < 20; i++) {
      const value = generator();
      expect(value).to.be.within(1000, 2000);
      values.push(value);
    }
    expect(new Set(values).size).to.be.above(1);
  });

  test('utils.randomPick returns an element and a seeded rng picks deterministically', () => {
    const array = [10, 20, 30, 40, 50];
    for (let i = 0; i < 50; i++) expect(array).to.include(utils.randomPick(array));
    const picks = [];
    for (let i = 0; i < 10; i++) picks.push(utils.randomPick(array, utils.createSeededRandom(2)));
    expect(new Set(picks).size).to.equal(1);
  });

  test('utils.snap', () => {
    const array = [25, 100, 400];
    const snap = 25;
    expect(utils.snap(10, snap)).to.equal(0);
    expect(utils.snap(20, snap)).to.equal(25);
    expect(utils.snap(50, snap)).to.equal(50);
    expect(utils.snap(60, snap)).to.equal(50);
    expect(utils.snap(70, snap)).to.equal(75);
    expect(utils.snap(10, array)).to.equal(25);
    expect(utils.snap(20, array)).to.equal(25);
    expect(utils.snap(50, array)).to.equal(25);
    expect(utils.snap(63, array)).to.equal(100);
    expect(utils.snap(75, array)).to.equal(100);
    expect(utils.snap(200, array)).to.equal(100);
    expect(utils.snap(300, array)).to.equal(400);
    expect(utils.snap(1000, array)).to.equal(400);
  });

  test('utils.remove(target, animation) keeps the animation seekable', () => {
    const target = { x: 0, y: 0 };
    const partial = animate(target, { x: 100, y: 100, duration: 100, ease: 'linear', autoplay: false });
    utils.remove(target, partial, 'x');
    partial.seek(50);
    expect([target.x, target.y]).to.deep.equal([0, 50]);
    const emptied = animate(target, { x: 100, y: 100, duration: 100, ease: 'linear', autoplay: false });
    utils.remove(target, emptied);
    emptied.seek(75);
    expect([target.x, target.y]).to.deep.equal([0, 50]);
  });

  test('Keeps updating the other transforms of an element after removing one of its transform properties', () => {
    const [first, second, third, fourth] = [0, 1, 2, 3].map(() => document.body.appendChild(document.createElement('div')));
    const transforms = animate([first, second], { x: 100, rotate: 90, duration: 100, ease: 'linear', autoplay: false });
    utils.remove(first, transforms, 'rotate');
    transforms.seek(50);
    expect(first.style.transform).to.contain('translateX(50px)');
    expect(second.style.transform).to.contain('translateX(50px)');
    const mixed = animate([third, fourth], { x: 100, opacity: .5, rotate: 90, duration: 100, ease: 'linear', autoplay: false });
    utils.remove(fourth, mixed, 'rotate');
    mixed.seek(50);
    expect(fourth.style.transform).to.contain('translateX(50px)');
    transforms.revert();
    mixed.revert();
    [first, second, third, fourth].forEach(element => element.remove());
  });

  test('Updates the total duration of a looped timeline after a removal', () => {
    const [ a, b ] = [{ x: 0 }, { x: 0 }];
    const tl = createTimeline({ loop: 1, autoplay: false })
    .add(a, { x: 100, duration: 1000 })
    .add(b, { x: 100, duration: 1000 });
    utils.remove(b, tl);
    expect(tl.iterationDuration).to.equal(1000);
    // The total duration stayed at 4000, so a seek to 2000 stopped in the middle of the second loop.
    expect(tl.duration).to.equal(2000);
  });

  test('Updates the duration of a timeline after a removal', () => {
    const [ a, b ] = [{ x: 0 }, { x: 0 }];
    let completes = 0;
    const tl = createTimeline({ autoplay: false, onComplete: () => completes++ })
    .add(a, { x: 100, duration: 1000 })
    .add(b, { x: 100, duration: 1000 });
    utils.remove(b, tl);
    tl.seek(1000);
    expect(tl.duration).to.equal(1000);
    expect(tl.completed).to.equal(true);
    expect(completes).to.equal(1);
  });

  test('Keeps the duration of a call child after a removal', () => {
    const [ a, b ] = [{ x: 0 }, { x: 0 }];
    const tl = createTimeline({ autoplay: false })
    .add(a, { x: 100, duration: 1000 })
    .add(b, { x: 100, duration: 1000 })
    .call(() => {}, 1500);
    utils.remove(b, tl);
    expect(tl.duration).to.equal(1500);
  });

  test('utils.remove(target)', () => {
    const [ $target ] = utils.$('#target-id');
    const animation1 = animate($target, { x: 100, y: 100 });
    const animation2 = animate($target, { rotate: 180 });
    const animation3 = animate($target, { scale: 2 });
    expect(animation1.targets[0]).to.equal($target);
    expect(animation1.paused).to.equal(false);
    expect(animation2.targets[0]).to.equal($target);
    expect(animation2.paused).to.equal(false);
    expect(animation3.targets[0]).to.equal($target);
    expect(animation3.paused).to.equal(false);
    utils.remove($target);
    expect(animation1._head).to.equal(null);
    expect(animation1.paused).to.equal(true);
    expect(animation2._head).to.equal(null);
    expect(animation2.paused).to.equal(true);
    expect(animation3._head).to.equal(null);
    expect(animation3.paused).to.equal(true);
  });

  test('Remove targets with Objects ref', () => {
    const animation = animate([testObject, anOtherTestObject], {
      plainValue: 200,
      duration: 100
    });
    expect(getChildLength(animation)).to.equal(2);

    utils.remove(testObject);
    expect(getChildLength(animation)).to.equal(1);

    utils.remove(anOtherTestObject);
    expect(getChildLength(animation)).to.equal(0);
    expect(animation._hasChildren).to.equal(false);
  });

  test('Remove targets from multiple animations at once', () => {
    const animation1 = animate([testObject, anOtherTestObject], {
      plainValue: 200,
      duration: 100
    });
    const animation2 = animate(anOtherTestObject, {
      plainValue: 300,
      duration: 100
    });
    expect(getChildLength(animation1)).to.equal(2);
    expect(getChildLength(animation2)).to.equal(1);

    utils.remove(testObject);
    expect(getChildLength(animation1)).to.equal(1);
    expect(getChildLength(animation2)).to.equal(1);

    utils.remove(anOtherTestObject);
    expect(getChildLength(animation1)).to.equal(0);
    expect(getChildLength(animation2)).to.equal(0);
  });

  test('Remove targets from timeline', () => {
    const tl = createTimeline({
      defaults: { duration: 100 }
    })
    .add([testObject, anOtherTestObject], {
      plainValue: 200,
    })
    .add(anOtherTestObject, {
      plainValue: 300,
    })

    expect(tl._hasChildren).to.equal(true);
    expect(getChildLength(getChildAtIndex(tl, 0))).to.equal(2);
    expect(getChildLength(getChildAtIndex(tl, 1))).to.equal(1);

    utils.remove(testObject);
    expect(getChildLength(getChildAtIndex(tl, 0))).to.equal(1);
    expect(getChildLength(getChildAtIndex(tl, 1))).to.equal(1);
    expect(tl._hasChildren).to.equal(true);

    utils.remove(anOtherTestObject);
    expect(tl._head).to.equal(null);
    expect(tl._tail).to.equal(null);
    expect(tl._hasChildren).to.equal(false);
  });

  test('Remove targets on a specific animation', () => {
    const animation1 = animate([testObject, anOtherTestObject], {
      plainValue: 200,
      duration: 100
    });
    const animation2 = animate([anOtherTestObject, testObject], {
      plainValue: 300,
      duration: 100
    });
    expect(getChildLength(animation1)).to.equal(2);
    expect(getChildLength(animation2)).to.equal(2);

    utils.remove(anOtherTestObject, animation1);
    expect(getChildLength(animation1)).to.equal(1);
    expect(getChildLength(animation2)).to.equal(2);

    utils.remove(testObject, animation2);
    expect(getChildLength(animation1)).to.equal(1);
    expect(getChildLength(animation2)).to.equal(1);

    utils.remove(testObject, animation1);
    expect(getChildLength(animation1)).to.equal(0);
    expect(getChildLength(animation2)).to.equal(1);

    utils.remove(anOtherTestObject, animation2);
    expect(getChildLength(animation1)).to.equal(0);
    expect(getChildLength(animation2)).to.equal(0);
  });

  test('Remove targets with CSS selectors', () => {
    const animation = animate(['#target-id', '.target-class', 'div[data-index="0"]'], {
      x: 100,
      duration: 100
    });
    expect(getChildLength(animation)).to.equal(4);

    utils.remove('#target-id');
    expect(getChildLength(animation)).to.equal(3);

    utils.remove('[data-index="2"]');
    expect(getChildLength(animation)).to.equal(2);

    utils.remove('.target-class');
    expect(getChildLength(animation)).to.equal(0);
  });

  test('Cancel animations with no tweens left after calling remove', () => {
    const animation = animate('#target-id', { x: 100 });
    expect(getChildLength(animation)).to.equal(1);

    utils.remove('#target-id');
    expect(getChildLength(animation)).to.equal(0);
    expect(animation._cancelled).to.equal(1);
    expect(animation.paused).to.equal(true);
  });

  test('Do not cancel animations if tweens left after calling remove', () => {
    const animation = animate(['#target-id', '.target-class'], { x: 100 });
    expect(getChildLength(animation)).to.equal(4);

    utils.remove('#target-id');
    expect(getChildLength(animation)).to.equal(3);
    expect(animation._cancelled).to.equal(0);
    animation.pause();
  });

  test('Remove specific tween property', () => {
    const animation = animate('#target-id', { x: 100, y: 100 });
    expect(getChildLength(animation)).to.equal(2);

    utils.remove('#target-id', animation, 'x');
    expect(getChildLength(animation)).to.equal(1);
    expect(animation._cancelled).to.equal(0);
    animation.pause();
  });

  test('Remove specific tween property and cancel the animation if no tweens are left', () => {
    const animation = animate('#target-id', { x: 100, y: 100 });
    expect(getChildLength(animation)).to.equal(2);

    utils.remove('#target-id', animation, 'x');
    utils.remove('#target-id', animation, 'y');
    expect(getChildLength(animation)).to.equal(0);
    expect(animation._cancelled).to.equal(1);
    expect(animation.paused).to.equal(true);
  });

  test('Remove the last CSS Transform tween property should not stops the other tweens from updating', resolve => {
    const animation = animate('#target-id', { x: 100, y: 100, onComplete: () => {
      expect(utils.get('#target-id', 'x', false)).to.equal(100);
      expect(utils.get('#target-id', 'y', false)).to.equal(0);
      resolve();
    }, duration: 30 });
    expect(utils.get('#target-id', 'x', false)).to.equal(0);
    utils.remove('#target-id', animation, 'y');
  });

  test('Track instance loop alternate progress with a Timekeeper', () => {
    const timekeeper = utils.keepTime((duration) => animate('#target-id', {
      x: 100, ease: 'linear', duration, loop: true, alternate: true,
    }));
    let animation = timekeeper(1000);
    expect(animation.currentTime).to.equal(0);
    animation.seek(500);
    expect(animation.currentTime).to.equal(500);
    animation = timekeeper(2000);
    expect(animation.currentTime).to.equal(1000);
    animation.seek(500);
    expect(animation.currentTime).to.equal(500);
    animation = timekeeper(500);
    expect(animation.currentTime).to.equal(125);
    animation.seek(875);
    expect(animation.currentTime).to.equal(875);
    expect(animation.iterationProgress).to.equal(.25); // It alternates, so we should be at the begining
    animation.seek(1375);
    expect(animation.currentTime).to.equal(1375);
    expect(animation.iterationProgress).to.equal(.75); // It alternates, so we should now be at the end
    animation.pause();
  });

  test('Chained utility functions', () => {
    const chain = utils.mapRange(0, 100, 0, 1000).clamp(0, 100);
    expect(chain(1)).to.equal(10);
    expect(chain(5)).to.equal(50);
    expect(chain(50)).to.equal(100);
  });

  test('Rounds values at standard and custom precisions', () => {
    expect(utils.round(1.23456789, 4)).to.equal(1.2346);
    expect(utils.round(1.23456789012345, 11)).to.equal(1.23456789012);
    expect(utils.round(1.23456789012345, 12)).to.equal(1.234567890123);
    expect(Object.is(utils.round(-0.0000000000001, 12), -0)).to.equal(true);
    expect(utils.round(-1.23456789, 4)).to.equal(-1.2346);
    expect(utils.round(1.23456789, -1)).to.equal(1.23456789);
    expect(Object.is(utils.round(-0.00001, 4), -0)).to.equal(true);
    expect(utils.round(1.5, 0)).to.equal(2);
    expect(utils.round(1.2345e-22, 24)).to.equal(1.23e-22);
    expect(utils.round(1.2, .5)).to.equal(4 / Math.sqrt(10));
  });

  test('Keeps the other transforms of a target updating after removing one of them from an animation with several targets', () => {
    const [$first, $second] = utils.$('.target-class');
    const animation = animate([$first, $second], { x: 100, y: 100, duration: 100, ease: 'linear', autoplay: false });
    utils.remove($first, animation, 'y');
    animation.seek(50);
    expect(utils.get($first, 'x', false)).to.equal(50);
    expect(utils.get($first, 'y', false)).to.equal(0);
    expect(utils.get($second, 'y', false)).to.equal(50);
    animation.revert();
  });

});
