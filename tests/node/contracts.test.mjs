import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(process.env.ANIME_TEST_SRC || 'src');
const { animate, createAnimatable, createTimeline, engine, cubicBezier, steps, linear, utils, stagger, eases, parseEaseString } = await import(pathToFileURL(root + '/index.js'));
const { tickModes } = await import(pathToFileURL(root + '/core/consts.js'));
const { tick } = await import(pathToFileURL(root + '/core/render.js'));
const { additive } = await import(pathToFileURL(root + '/animation/additive.js'));
engine.useDefaultMainLoop = false;
engine.reqId = 1;

beforeEach(() => {
  engine._startTime = engine._lastTickTime = 0;
});

// A todo contract states the required behavior and fails on the current source.
// The change that makes it pass removes its todo option.

// Ownership

test('Renders an advancing replacement once and attributes onRender to its owner', () => {
  let x = 0;
  const writes = [];
  const target = { get x() { return x; }, set x(value) { writes.push(value); x = value; } };
  const callbacks = [];
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100, onRender: () => callbacks.push('first') })
    .add(target, { x: 200, duration: 100, onRender: () => callbacks.push('second') });
  try {
    for (const [from, to, value, owner] of [[90, 110, 110, 'second'], [110, 90, 90, 'first']]) {
      timeline.seek(from);
      writes.length = callbacks.length = 0;
      timeline.seek(to);
      assert.deepEqual(writes, [value]);
      assert.deepEqual(callbacks, [owner]);
    }
  } finally {
    timeline.cancel();
  }
});

test('Restores a replacement when its frame rate skips its own render on an engine frame', () => {
  let startTime = performance.now();
  for (const delay of [0, 50]) {
    const target = { x: 0 };
    const timeline = createTimeline({ defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 100 })
      .add(target, { x: 200, duration: 100, delay, frameRate: 1 });
    timeline._tail.requestTick = () => 0;
    // Start each timeline after the last frame of the engine, a frame at an earlier time does not tick.
    timeline._startTime = startTime += 1000;
    try {
      engine.update(startTime + 90);
      engine.update(startTime + 110);
      assert.equal(+target.x.toFixed(6), delay ? 100 : 110);
      engine.update(startTime + 120);
      assert.equal(+target.x.toFixed(6), delay ? 100 : 110);
    } finally {
      timeline.cancel();
      engine.update(startTime + 130);
    }
  }
});

test('Restores a held value when an alternate loop regains ownership', () => {
  const target = { y: 0, z: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, {
      y: { to: 100, delay: 50, duration: 50 },
      z: { to: 100, duration: 100 },
      loop: 1, alternate: true,
    }, 0)
    .add(target, { y: [200, 300], duration: 100 }, 250);
  try {
    timeline.seek(200);
    timeline.seek(350);
    assert.equal(target.y, 300);
    timeline.seek(175);
    assert.equal(target.y, 0);
  } finally {
    timeline.cancel();
  }
});

test('Selects the active keyframe across timeline loops without composition', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, loop: 2, defaults: { ease: 'linear' } })
    .add(target, {
      composition: 'none',
      x: [
        { from: -10, to: 100, duration: 100 },
        { from: 20, to: 200, duration: 100 },
        { from: 30, to: 300, duration: 100 },
      ],
    });
  try {
    for (const [time, value] of [[900, 300], [350, 45], [0, -10], [550, 165], [625, 17.5]]) {
      timeline.seek(time);
      assert.equal(target.x, value, `time=${time}`);
    }
  } finally {
    timeline.cancel();
  }
});

test('Restores a delayed child hold in small backward steps', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100, delay: 50 }, 0)
    .add(target, { x: [50, 200], duration: 100 }, 250);
  try {
    for (let time = 400; time >= 200; time -= 5) timeline.seek(time);
    assert.equal(target.x, 100);
  } finally {
    timeline.cancel();
  }
});

test('Renders the owner once at its endpoint', () => {
  const target = { x: 0 };
  const calls = [];
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 50, onRender: () => calls.push('first') }, 0)
    .add(target, { x: 200, duration: 50, onRender: () => calls.push('second') }, 100);
  try {
    calls.length = 0;
    timeline.seek(150);
    assert.equal(target.x, 200);
    assert.deepEqual(calls, ['second']);
  } finally { timeline.cancel(); }
});

test('Renders a completed replacement once in its own visit', () => {
  let x = 0;
  const writes = [];
  const target = { get x() { return x; }, set x(value) { writes.push(value); x = value; } };
  const calls = [];
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 50, onRender: () => calls.push('first') }, 0)
    .add(target, { x: 200, duration: 50, onRender: () => calls.push('second') }, 100)
    .add({ y: 0 }, { y: 100, duration: 300 }, 0);
  try {
    calls.length = writes.length = 0;
    timeline.seek(200);
    assert.equal(target.x, 200);
    assert.deepEqual(writes, [200]);
    assert.deepEqual(calls, ['second']);
  } finally { timeline.cancel(); }
});

test('Attributes a restored hold to the child that owns it', () => {
  const target = { x: 0 };
  const calls = [];
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100, onRender: () => calls.push('first') }, 0)
    .add(target, { x: [200, 300], duration: 100, onRender: () => calls.push('second') }, 250);
  try {
    timeline.seek(350);
    calls.length = 0;
    timeline.seek(200);
    assert.equal(target.x, 100);
    assert.deepEqual(calls, ['first']);
  } finally { timeline.cancel(); }
});

test('Restores a held owner after crossing a reversed loop', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, reversed: true, loop: 2, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: [200, 300], duration: 100 }, 250);
  try {
    timeline.seek(200);
    assert.equal(target.x, 100);
    timeline.seek(500);
    assert.equal(target.x, 100);
  } finally { timeline.cancel(); }
});

test('Restores a delayed child that starts before a later delayed child', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: [200, 300], duration: 100, delay: 50 }, 200)
    .add(target, { x: [400, 500], duration: 100, delay: 75 }, 200);
  try {
    timeline.seek(350).seek(260);
    assert.equal(target.x, 210);
    timeline.seek(240);
    assert.equal(target.x, 100);
  } finally { timeline.cancel(); }
});

test('Keeps a property in play during its own delay in a later child', () => {
  const target = { x: 0, y: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, y: 100, duration: 1000 })
    .add(target, { x: { to: 200, delay: 300 }, y: 200, duration: 500 }, 500);
  try {
    for (const [time, x, y] of [[400, 40, 40], [600, 60, 80], [800, 80, 140], [1050, 140, 200], [1300, 200, 200], [650, 65, 95]]) {
      timeline.seek(time);
      assert.deepEqual([target.x, target.y], [x, y], `time=${time}`);
    }
  } finally { timeline.cancel(); }
});

test('Keeps a property in play during the delay of a later child with a playback rate', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 })
    .add(target, { x: 200, duration: 500, delay: 300, playbackRate: 2 }, 500);
  try {
    // The rate halves the delay and the duration, the second child plays from 650 to 900.
    assert.deepEqual([600, 700, 900].map(time => (timeline.seek(time), target.x)), [60, 92, 200]);
  } finally { timeline.cancel(); }
});

test('Keeps each target in play during its staggered delay', () => {
  const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(targets, { x: 100, duration: 1000 })
    .add(targets, { x: 0, duration: 200, delay: stagger(200) }, 400);
  try {
    for (const [time, ...values] of [[400, 40, 40, 40], [500, 20, 50, 50], [700, 0, 30, 70], [900, 0, 0, 40], [1000, 0, 0, 0], [500, 20, 50, 50]]) {
      timeline.seek(time);
      assert.deepEqual(targets.map(target => target.x), values, `time=${time}`);
    }
  } finally { timeline.cancel(); }
});

test('Keeps the children that end before a delayed child starts', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: 200, duration: 100 }, 150)
    // The delay moves the start of the last child to 250, after the end of the two children before it.
    .add(target, { x: 300, duration: 100, delay: 200 }, 50);
  try {
    for (const [time, value] of [[75, 75], [125, 100], [200, 150], [250, 200], [300, 250], [75, 75]]) {
      timeline.seek(time);
      assert.equal(target.x, value, `time=${time}`);
    }
  } finally { timeline.cancel(); }
});

test('Takes the properties of a reversed child or a child with a playback ease at its position', () => {
  for (const [params, values] of [
    [{ x: 200, reversed: true }, [200, 200, 125]],
    // A from value takes at the start of its tween, the child before it plays until then.
    [{ x: [300, 200], reversed: true }, [60, 200, 250]],
    [{ x: 200, playbackEase: 'inQuad' }, [50, 50, 87.5]],
    [{ x: [300, 200], playbackEase: 'inQuad' }, [60, 300, 275]],
  ]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 })
      .add(target, { ...params, duration: 500, delay: 300 }, 500);
    try {
      assert.deepEqual([600, 800, 1050].map(time => (timeline.seek(time), target.x)), values);
    } finally {
      timeline.cancel();
    }
  }
});

test('Discards a later child when a reversed child takes its property before it', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: [50, 60], duration: 100 }, 300)
    .add(target, { x: 200, duration: 100, delay: 50, reversed: true }, 275);
  try {
    for (const [time, value] of [[250, 100], [275, 200], [300, 200], [375, 150], [450, 100], [250, 100]]) {
      timeline.seek(time);
      assert.equal(target.x, value, `time=${time}`);
    }
  } finally { timeline.cancel(); }
});

test('Keeps the takeover of a child that changes direction after it is added', () => {
  const target = { x: 0, y: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, y: 100, duration: 1000 })
    .add(target, { x: 200, duration: 500, delay: 300 }, 500);
  timeline._tail.alternate();
  try {
    const read = () => [600, 800, 1050, 1300, 650].map(time => (timeline.seek(time), target.x));
    const before = read();
    // Remove another property so the timeline composes its takeovers again.
    timeline.remove(target, 'y');
    assert.deepEqual(read(), before);
  } finally { timeline.cancel(); }
});

test('Gives a property to the child added last when two children start at the same time', () => {
  const target = { x: 0 };
  // The second child starts at .1 + .2, one floating point step after the start of the third child at .3.
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 10, duration: .1 }, 0)
    .add(target, { x: [20, 30], duration: .1, delay: .2 }, .1)
    .add(target, { x: 50, duration: .1 }, .3);
  try {
    for (const [time, value] of [[.4, 50], [.3, 20], [.2, 10], [.35, 35], [.3, 20]]) {
      timeline.seek(time);
      assert.equal(target.x, value, `time=${time}`);
    }
  } finally { timeline.cancel(); }
});

test('Keeps the start value of a keyframe after a none or blend keyframe when the timeline composes again', () => {
  for (const composition of ['none', 'blend']) {
    const target = { x: 0, y: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, y: 100, duration: 1000 })
      .add(target, { x: [{ to: 50, duration: 300, composition }, { to: 300, duration: 300 }] }, 500);
    try {
      const read = () => [800, 900, 1100].map(time => (timeline.seek(time), target.x));
      const before = read();
      // Remove another property so the timeline composes its takeovers again.
      timeline.remove(target, 'y');
      assert.deepEqual(read(), before, composition);
    } finally { timeline.cancel(); }
  }
});

test('Keeps the start value of a child that takes a property from an animation outside its timeline', () => {
  const target = { x: 0, y: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, y: 100, duration: 1000 })
    .add(target, { y: 200, duration: 500 }, 500);
  target.x = 30;
  const animation = animate(target, { x: 500, duration: 1000, autoplay: false });
  try {
    // Cancel the timeline so its next seek revives it and takes x back from the animation.
    timeline.cancel();
    assert.deepEqual([0, 500].map(time => (timeline.seek(time), target.x)), [0, 50]);
  } finally {
    timeline.cancel();
    animation.cancel();
  }
});

test('Reads the start value again after a timeline refresh', () => {
  for (const seek of [0, 1300]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 })
      .add(target, { x: () => 200, duration: 500, delay: 300 }, 500);
    try {
      // Seek first so the value that the refresh reads from the target differs from the start value.
      timeline.seek(seek);
      timeline.refresh();
      assert.deepEqual([600, 900, 1300].map(time => (timeline.seek(time), target.x)), [60, 104, 200], `seek=${seek}`);
    } finally {
      timeline.cancel();
    }
  }
});

test('Uses the parent clock at a replacement boundary with fractional playback rate', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100, playbackRate: 1 / 3 }, 0)
    .add(target, { x: [200, 300], duration: 100 }, 40);
  try {
    timeline.seek(100);
    timeline.seek(40);
    assert.equal(target.x, 200);
  } finally {
    timeline.cancel();
  }
});

test('Keeps the first timeline value before a replacement with a negative delay', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: [83, 83], duration: 175, delay: -25 }, 400)
    .add(target, { x: [11, 95], duration: 75, delay: -25 }, 400);
  try {
    timeline.seek(0);
    assert.equal(target.x, 83);
    timeline.seek(500);
    assert.equal(target.x, 95);
    timeline.seek(0);
    assert.equal(target.x, 83);
  } finally {
    timeline.cancel();
  }
});

test('Updates the direction of a completed child that no longer owns a value', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 50 }, 0)
    .add(target, { x: 200, duration: 100 }, 100);
  try {
    timeline.seek(200);
    const first = timeline._head;
    assert.equal(first.backwards, false);
    timeline.seek(150);
    assert.equal(first.backwards, true);
    assert.equal(target.x, 150);
  } finally { timeline.cancel(); }
});

test('Restores a final value after cancelling an earlier animation', () => {
  const target = { x: 0 };
  engine._lastTickTime = 125;
  const first = animate(target, {
    x: [{ to: 14, duration: 100 }, { to: 75, duration: 75, delay: 50 }],
    ease: 'linear', autoplay: false,
  });
  first.seek(125);
  engine._lastTickTime = 225;
  const second = animate(target, {
    x: 2, duration: 50, delay: 50, loop: 2, alternate: true,
    ease: 'linear', autoplay: false,
  });
  try {
    second.seek(50);
    assert.equal(target.x, 2);
    first.seek(125);
    first.cancel();
    assert.equal(target.x, 14);
    second.seek(225);
    assert.equal(target.x, 2);
  } finally {
    first.cancel();
    second.cancel();
  }
});

test('Keeps an active replacement after reviving an animation with no ownership interval', () => {
  const target = { y: 0 };
  engine._lastTickTime = 148;
  const first = animate(target, { y: 80, duration: 1000, ease: 'out(2)', autoplay: false });
  engine._lastTickTime = 155;
  const second = animate(target, { y: 50, duration: 1000, delay: 300, ease: 'linear', autoplay: false });
  first.cancel();
  engine._lastTickTime = 110;
  const next = animate(target, { y: 50, duration: 500, delay: 300, ease: 'out(2)', autoplay: false });
  try {
    first.seek(1202);
    next.seek(259).restart().pause();
    assert.equal(target.y, 0);
  } finally { first.cancel(); second.cancel(); next.cancel(); }
});

test('Begins a delayed zero-duration child after the timeline crosses zero', () => {
  for (const loop of [0, 1]) {
    const calls = [];
    const timeline = createTimeline({ delay: 1000, loop, autoplay: false,
      onBegin: () => calls.push('timeline.begin'),
      onComplete: () => calls.push('timeline.complete'),
    }).add({ x: 0 }, { x: 100, duration: 0,
      onBegin: () => calls.push('child.begin'),
      onComplete: () => calls.push('child.complete'),
    }).init();
    try {
      timeline.seek(-75).seek(0);
      assert.deepEqual(calls, []);
      timeline.seek(1);
      // The child begins and completes once per loop.
      const childCalls = loop ? ['child.begin', 'child.complete', 'child.begin', 'child.complete'] : ['child.begin', 'child.complete'];
      assert.deepEqual(calls, ['timeline.begin', ...childCalls, 'timeline.complete']);
    } finally {
      timeline.cancel();
    }
  }
});

test('Begins a child with a negative delay after its timeline starts', () => {
  let begins = 0;
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false }).add(target, {
    x: [0, 100], duration: 100, delay: -25, ease: 'linear',
    onBegin: () => begins++,
  }, 0);
  try {
    timeline.seek(0);
    assert.equal(target.x, 25);
    assert.equal(begins, 0);
    timeline.seek(1).seek(2);
    assert.equal(target.x, 27);
    assert.equal(begins, 1);
  } finally {
    timeline.cancel();
  }
});

// Stretch

test('Reads the start value again when a delayed child stretches alone', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 })
    .add(target, { x: 200, duration: 500, delay: 300 }, 500);
  try {
    // The stretch moves the start of the second child from 800 to 1100, after the end of the first child.
    timeline._tail.stretch(1000);
    assert.deepEqual([800, 1000, 1100, 1600, 2100].map(time => (timeline.seek(time), target.x)), [80, 100, 100, 150, 200]);
  } finally { timeline.cancel(); }
});

test('Reads the start value again after a muted first keyframe when its child stretches', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 2000 })
    .add(target, { x: [{ to: 500, duration: 250, muted: true }, { to: 250, duration: 250 }], delay: 300 }, 500);
  try {
    // The stretch moves the start of the second keyframe from 1050 to 1600.
    timeline._tail.stretch(timeline._tail.duration * 2);
    assert.deepEqual([1500, 1600, 1850, 2100].map(time => (timeline.seek(time), target.x)), [75, 80, 165, 250]);
  } finally { timeline.cancel(); }
});

test('Inherits the unit of the previous sibling in time order when stretching changes replacement order', () => {
  const target = { x: '0px', y: 0 };
  engine._lastTickTime = 100;
  const first = animate(target, { x: '100px', y: 100, delay: 100, duration: 1000, autoplay: false });
  engine._lastTickTime = 200;
  target.x = '0em';
  const second = animate(target, { x: '200em', duration: 1000, autoplay: false });
  // The stretch scales the delay of the first animation, which now starts at 500, after the second one.
  first.stretch(4400);
  target.x = '9vh';
  engine._lastTickTime = 300;
  const replacement = animate(target, { x: [0, 300], duration: 1000, ease: 'linear', autoplay: false });
  replacement.seek(500);
  assert.equal(target.x, '150em');
  replacement.seek(1000);
  assert.equal(target.x, '300em');
  for (const instance of [first, second, replacement]) instance.cancel();
});

test('Inherits sibling units when stretching preserves replacement order', () => {
  const target = { x: '0px', y: 0 };
  engine._lastTickTime = 100;
  const first = animate(target, { x: '100px', y: 100, duration: 1000, autoplay: false });
  engine._lastTickTime = 200;
  target.x = '0em';
  const second = animate(target, { x: '200em', duration: 1000, autoplay: false });
  first.stretch(4000);
  target.x = '9vh';
  engine._lastTickTime = 300;
  const replacement = animate(target, { x: [0, 300], duration: 1000, ease: 'linear', autoplay: false });
  replacement.seek(500);
  assert.equal(target.x, '150em');
  replacement.seek(1000);
  assert.equal(target.x, '300em');
  for (const instance of [first, second, replacement]) instance.cancel();
});

test('Keeps the start of a standalone animation when it stretches', () => {
  const target = { x: 0 };
  engine._lastTickTime = 1000;
  const first = animate(target, { x: 100, duration: 1000, ease: 'linear', autoplay: false });
  engine._lastTickTime = 1200;
  const second = animate(target, { x: 50, duration: 500, delay: 1000, ease: 'linear', autoplay: false });
  first.stretch(2000);
  // The first animation still starts at 1000, so it owns the property until the second one takes it over at 1400.
  first.seek(300);
  assert.equal(target.x, 15);
  for (const instance of [first, second]) instance.cancel();
});

test('Moves the ownership end when stretch sorts an animation after its replacement', () => {
  const target = { x: 10 };
  engine._lastTickTime = 74;
  const first = animate(target, { x: 100, duration: 200, delay: 100, ease: 'out(2)', autoplay: false });
  engine._lastTickTime = 377;
  const next = animate(target, { x: [10, 90], duration: 1000, ease: 'linear', autoplay: false });
  try {
    first.seek(200).stretch(1500);
    next.stretch(100);
    first.seek(563);
    assert.ok(Math.abs(target.x - 64.88124) < 1e-9, `Expected 64.88124, got ${target.x}`);
  } finally { first.cancel(); next.cancel(); }
});

test('Renders an interior loop value after reducing its duration', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: [10, 90], duration: 1000, loop: 1, ease: 'linear', autoplay: false });
  try {
    animation.seek(1628).stretch(1500).seek(1308);
    assert.equal(target.x, 69.52);
  } finally { animation.cancel(); }
});

test('Renders the final loop after stretch moves the clock past completion', () => {
  const target = { x: 0 };
  let completions = 0;
  const animation = animate(target, {
    x: [0, 100], duration: 1000, loop: 1, ease: 'linear', autoplay: false,
    onComplete: () => completions++,
  });
  try {
    animation.seek(657).stretch(100).seek(1000);
    assert.equal(target.x, 100);
    assert.equal(completions, 1);
    animation.seek(1000);
    assert.equal(target.x, 100);
    assert.equal(completions, 1);
  } finally {
    animation.cancel();
  }
});

for (const [name, initial, middle, end] of [
  ['number', 0, 77, 38],
  ['complex value', '0 0 0', '77 154 231', '38 76 114'],
]) {
  test(`Writes the final ${name} when a stretched loop completes`, () => {
    const target = { value: initial };
    const completed = [];
    const animation = animate(target, {
      value: [{ to: middle, duration: 75 }, { to: end, duration: 100, delay: 50 }],
      loop: 2, alternate: true, ease: 'linear', autoplay: false,
      onComplete: () => completed.push(target.value),
    });
    try {
      animation.seek(350).stretch(225).seek(300);
      assert.equal(target.value, end);
      animation.seek(400);
      assert.deepEqual(completed, [end]);
    } finally {
      animation.cancel();
    }
  });
}

for (const [name, initial, middle, end] of [
  ['number', 0, 77, 38],
  ['complex value', '0 0 0', '77 154 231', '38 76 114'],
]) {
  test(`Completes the final blended ${name} after stretching`, () => {
    const target = { value: initial };
    let completed = 0;
    const animation = animate(target, {
      value: [{ to: middle, duration: 75 }, { to: end, duration: 100, delay: 50 }],
      composition: 'blend', loop: 2, alternate: true, ease: 'linear', autoplay: false,
      onComplete: () => completed++,
    });
    try {
      animation.seek(350);
      additive.update();
      animation.stretch(225).seek(300);
      additive.update();
      assert.equal(target.value, end);
      animation.seek(400);
      assert.equal(completed, 1);
    } finally {
      animation.cancel();
    }
  });
}

test('Eases a duration 0 animation over the duration it is stretched to', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 0, ease: 'linear', autoplay: false });
  try {
    animation.stretch(1000);
    assert.deepEqual([250, 500, 1000].map(time => (animation.seek(time), target.x)), [25, 50, 100]);
  } finally { animation.cancel(); }
});

test('Snaps a zero-duration keyframe to its value at the start', () => {
  const target = { opacity: 1 };
  const animation = animate(target, {
    opacity: [{ to: 0, duration: 0 }, { to: 1, duration: 500 }],
    ease: 'linear',
    autoplay: false,
  });
  try {
    assert.equal(target.opacity, 0);
    animation.seek(250);
    assert.ok(Math.abs(target.opacity - 0.5) < 1e-6);
    animation.seek(0);
    assert.equal(target.opacity, 0);
  } finally {
    animation.cancel();
  }
});

test('Snaps a lone zero-duration keyframe to its value at the start', () => {
  const target = { opacity: 1 };
  const animation = animate(target, {
    opacity: [{ to: 0, duration: 0 }],
    autoplay: false,
  });
  try {
    assert.equal(target.opacity, 0);
  } finally {
    animation.cancel();
  }
});

test('Applies a relative zero-duration keyframe operator once', () => {
  const target = { x: 10 };
  const animation = animate(target, {
    x: [{ to: '+=5', duration: 0 }, { to: 20, duration: 100 }],
    autoplay: false,
  });
  try {
    assert.equal(target.x, 15);
  } finally {
    animation.cancel();
  }
});

test('Animates an animatable property of duration 0 over the duration given to its setter', () => {
  const target = { x: 0 };
  const animatable = createAnimatable(target, { x: 0, ease: 'linear' });
  try {
    animatable.x(100, 1000);
    animatable.animations.x.seek(250);
    assert.equal(target.x, 25);
  } finally { animatable.revert(); }
});

// Construction

test('Composes the start value of an animatable when it is set', () => {
  const target = { x: 0 };
  const animatable = createAnimatable(target, { x: 200, ease: 'linear' });
  const animation = animatable.animations.x;
  try {
    // The reset of a set composes the value at the start of the new curve without a write, the getter reads it.
    animatable.x(100, 200, progress => .5 + progress / 2);
    animation.pause();
    assert.equal(animatable.x(), 50);
    assert.equal(target.x, 0);
    animation.seek(100);
    assert.equal(target.x, 75);
  } finally {
    animatable.revert();
  }
});
test('Adds an unrelated child without evaluating existing values', () => {
  let evaluations = 0;
  const first = { x: 0 };
  const second = { x: 0 };
  const timeline = createTimeline({ autoplay: false })
    .add(first, { x: 100, duration: 100, ease: 'linear', modifier: value => { evaluations++; return value; } });
  try {
    evaluations = 0;
    timeline.add(second, { x: 200, duration: 100, ease: 'linear' }, 50);
    assert.equal(evaluations, 0);
    timeline.seek(75);
    assert.deepEqual([first.x, second.x], [75, 50]);
  } finally {
    timeline.cancel();
  }
});

test('Reads each start value of a staggered child from one tween of the child before it', () => {
  const targets = Array.from({ length: 999 }, () => ({ x: 0 }));
  let composedValues = 0;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(targets, { x: 1000, duration: 1000, modifier: v => (composedValues++, v) });
  try {
    composedValues = 0;
    timeline.add(targets, { x: 0, duration: 500, delay: stagger(1) }, 0);
    // A render of the whole first child for each start value composes 999 values 999 times.
    assert.ok(composedValues <= 999 * 2, `composed ${composedValues} values`);
    timeline.seek(600);
    assert.deepEqual([targets[0].x, targets[500].x, targets[998].x], [0, 400, 600]);
  } finally {
    timeline.cancel();
  }
});

test('Samples the child that plays at the start of a delayed child', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: [50, 60], duration: 100 }, 300)
    .add(target, { x: 200, duration: 100, delay: 50 }, 275);
  try {
    for (const [time, value] of [[250, 100], [275, 100], [300, 50], [375, 126.25], [250, 100]]) {
      timeline.seek(time);
      assert.equal(target.x, value, `time=${time}`);
    }
  } finally {
    timeline.cancel();
  }
});

test('Gives a delay function the earlier child at the start of its keyframe', () => {
  const seen = [];
  const delay = (el, i, l, prev) => (seen.push(prev._value), 300);
  // The keyframe after the muted one starts at 800.
  for (const x of [{ to: 200, delay }, [{ to: 500, duration: 300, muted: true }, { to: 200, delay }]]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 })
      .add(target, { x, duration: 500 }, 500);
    timeline.cancel();
  }
  assert.deepEqual(seen, [50, 80]);
});

test('Gives a value function the earlier child at the start of a delayed child', () => {
  for (const [value, values] of [
    [(target, index, targets, previous) => +previous._value + 100, [60, 80, 130, 180]],
    [{ from: (target, index, targets, previous) => +previous._value, to: 200 }, [60, 80, 140, 200]],
  ]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 })
      .add(target, { x: value, duration: 500, delay: 300 }, 500);
    try {
      assert.deepEqual([600, 800, 1050, 1300].map(time => (timeline.seek(time), target.x)), values);
    } finally {
      timeline.cancel();
    }
  }
});

test('Gives a value function the earlier child at the start of a keyframe after a muted one', () => {
  const seen = [];
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 })
    .add(target, { x: [{ to: 500, duration: 300, muted: true }, { to: (el, i, l, prev) => (seen.push(prev._value), prev._value + 100), duration: 500 }] }, 500);
  try {
    assert.deepEqual(seen, [80]);
    assert.deepEqual([400, 600, 800, 1050, 1300].map(time => (timeline.seek(time), target.x)), [40, 60, 80, 130, 180]);
  } finally { timeline.cancel(); }
});

test('Calls a value function again when the delay that it returns moves the start of its tween', () => {
  for (const [params, calls, values] of [
    // The function gives a delay of 300, so it reads the first child again at 800.
    [{ returned: 300 }, 2, [60, 80, 130, 180]],
    // The function gives no delay, so the delay of the animation stays and one call is enough.
    [{ delay: 300 }, 1, [60, 80, 130, 180]],
    // The delay of 0 that the function gives replaces the delay of the animation, so it reads the first child again at 500.
    [{ returned: 0, delay: 300 }, 2, [70, 110, 150, 150]],
  ]) {
    const target = { x: 0 };
    let count = 0;
    const value = (element, index, targets, previous) => (count++, { to: +previous._value + 100, delay: params.returned });
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 })
      .add(target, { x: value, duration: 500, delay: params.delay }, 500);
    try {
      assert.equal(count, calls);
      assert.deepEqual([600, 800, 1050, 1300].map(time => (timeline.seek(time), target.x)), values);
    } finally {
      timeline.cancel();
    }
  }
});

test('Calls a delay function once when a value function returns an object', () => {
  let calls = 0;
  const animation = animate({ x: 0 }, { x: () => ({ to: 100 }), delay: () => (calls++, 100), duration: 100, autoplay: false });
  try {
    assert.equal(calls, 1);
  } finally { animation.cancel(); }
});

test('Takes the property at the delay of an object value inside a keyframe object', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 })
    .add(target, { x: { to: { to: 200, delay: 300 } }, duration: 500 }, 500);
  try {
    assert.deepEqual([400, 600, 800, 1050, 1300].map(time => (timeline.seek(time), target.x)), [40, 60, 80, 140, 200]);
  } finally { timeline.cancel(); }
});

test('Completes once when a later seek stays past the end', () => {
  const target = { x: 0 };
  let updates = 0;
  let completions = 0;
  const animation = animate(target, {
    x: 100, duration: 100, ease: 'linear', autoplay: false,
    onUpdate: () => updates++, onComplete: () => completions++,
  });
  try {
    animation.seek(200);
    animation.seek(300);
    assert.equal(target.x, 100);
    assert.equal(updates, 1);
    assert.equal(completions, 1);
  } finally {
    animation.cancel();
  }
});

test('Passes the modified color endpoint to the next value function', () => {
  const target = { color: 'rgba(0,0,0,1)' };
  let previousValue;
  const animation = animate(target, {
    autoplay: false,
    ease: 'linear',
    color: [
      { to: 'rgba(100,150,200,1)', duration: 100, modifier: value => value / 2 },
      { to: (target, index, total, previous) => {
        previousValue = previous._value;
        return 'rgba(200,200,200,1)';
      }, duration: 100 },
    ],
  });
  try {
    assert.equal(previousValue, 'rgba(50,75,100,0.5)');
    animation.seek(50);
    assert.equal(target.color, 'rgba(35,53,71,0.5)');
    animation.seek(200);
    assert.equal(target.color, 'rgba(200,200,200,1)');
  } finally {
    animation.cancel();
  }
});

// Guards

test('Moves a takeover when a child stretches alone', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 200 }, 0)
    .add(target, { x: [150, 200], duration: 100, delay: 50 }, 50);
  try {
    // The first child keeps the property during the delay of the second one, which starts at 100.
    timeline.seek(80);
    assert.equal(target.x, 40);
    // The stretch scales the delay too, so the second child now starts at 62.5 and takes the property there.
    timeline._tail.stretch(25);
    timeline.seek(80);
    assert.equal(target.x, 185);
    timeline.seek(60);
    assert.equal(target.x, 30);
    timeline.seek(25);
    assert.equal(target.x, 12.5);
  } finally {
    timeline.cancel();
  }
});

test('Keeps the takeovers of a timeline that is cancelled and sought again', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: [150, 200], duration: 100 }, 100);
  try {
    timeline.seek(150);
    assert.equal(target.x, 175);
    timeline.cancel();
    for (const [time, value] of [[50, 50], [150, 175], [50, 50], [100, 150]]) {
      timeline.seek(time);
      assert.equal(target.x, value, `time=${time}`);
    }
    assert.equal(timeline._takeovers.length, 1);
  } finally {
    timeline.cancel();
  }
});

test('Keeps a blend between replacement keyframes', () => {
  const target = { x: 0 };
  const animation = animate(target, {
    x: [
      { from: 0, to: 10, duration: 10 },
      { from: 10, to: 20, duration: 10, composition: 'blend' },
      { from: 20, to: 30, duration: 10 },
    ],
    ease: 'linear', autoplay: false,
  });
  try {
    animation.seek(15);
    assert.equal(target.x, 10, 'replacement holds while the blend accumulates separately');
    additive.update();
    assert.equal(target.x, 15);
    animation.seek(25);
    assert.equal(target.x, 25);
    additive.update();
    assert.equal(target.x, 20);
    animation.seek(15);
    additive.update();
    assert.equal(target.x, 15);
  } finally {
    animation.cancel();
  }
});

test('Keeps numeric writes when a setter replaces earlier properties', () => {
  let x = 0;
  let armed = false;
  let replacement;
  const target = {
    y: 0, z: 0,
    get x() { return x; },
    set x(value) {
      x = value;
      if (armed) {
        armed = false;
        replacement = animate(target, {
          x: [100, 200], y: [100, 200],
          duration: 100, ease: 'linear', autoplay: false,
        });
      }
    },
  };
  const first = animate(target, {
    x: 100, y: 100, z: 100,
    duration: 100, ease: 'linear', autoplay: false,
  });
  try {
    armed = true;
    first.seek(50);
    assert.deepEqual([target.x, target.y, target.z], [100, 100, 50]);
  } finally {
    first.cancel();
    replacement?.cancel();
  }
});

test('Keeps remaining writes when a setter replaces earlier properties', () => {
  let x = '0px';
  let armed = false;
  let replacement;
  const target = {
    y: '0px', z: '0px',
    get x() { return x; },
    set x(value) {
      x = value;
      if (armed) {
        armed = false;
        replacement = animate(target, {
          x: ['100px', '200px'], y: ['100px', '200px'],
          duration: 100, ease: 'linear', autoplay: false,
        });
      }
    },
  };
  const first = animate(target, {
    x: '100px', y: '100px', z: '100px',
    duration: 100, ease: 'linear', autoplay: false,
  });
  try {
    armed = true;
    first.seek(50);
    assert.deepEqual([target.x, target.y, target.z], ['100px', '100px', '50px']);
  } finally {
    first.cancel();
    replacement?.cancel();
  }
});

test('Keeps the other targets when a setter removes its current target', () => {
  for (const units of [false, true]) {
    const values = [0, 0, 0];
    let armed = false;
    let animation;
    const targets = values.map((_, index) => ({
      get x() { return units ? `${values[index]}px` : values[index]; },
      set x(value) {
        values[index] = parseFloat(value);
        if (armed && index === 0) {
          armed = false;
          utils.remove(targets[0], animation, 'x');
        }
      },
    }));
    animation = animate(targets, { x: units ? '100px' : 100, duration: 100, ease: 'linear', autoplay: false });
    try {
      armed = true;
      animation.seek(50);
      assert.deepEqual(values, [50, 0, 0]);
      animation.seek(75);
      assert.deepEqual(values, [50, 75, 75]);
    } finally {
      animation.cancel();
    }
  }
});

test('Keeps a replaced loop from writing after its replacement starts', () => {
  const target = { x: 0 };
  const first = animate(target, { x: 100, duration: 100, loop: 2, ease: 'linear', autoplay: false });
  engine._lastTickTime = 150;
  const next = animate(target, { x: [200, 300], duration: 100, ease: 'linear', autoplay: false });
  try {
    next.seek(50);
    assert.equal(target.x, 250);
    // The loop owns the property at its own times before the replacement, like an animation without a loop.
    first.seek(50);
    assert.equal(target.x, 50);
    first.seek(250);
    assert.equal(target.x, 50);
  } finally {
    first.cancel();
    next.cancel();
  }
});

test('Keeps a delayed replacement boundary when an earlier animation revives', () => {
  const target = { y: 5 };
  engine._lastTickTime = 248;
  const first = animate(target, { y: 80, duration: 1000, loop: 1, ease: 'linear', autoplay: false });
  first.cancel().stretch(100);
  engine._lastTickTime = 175;
  const next = animate(target, { y: 50, duration: 500, delay: 300, ease: 'linear', autoplay: false });
  try {
    first.seek(140);
    next.seek(1414).restart().pause();
    assert.equal(target.y, 5);
  } finally { first.cancel(); next.cancel(); }
});

test('Keeps a finished curve available when a later animation starts after its end', () => {
  engine._lastTickTime = 0;
  const target = { x: 0 };
  const first = animate(target, { x: 100, duration: 100, ease: 'linear', autoplay: false });
  engine._lastTickTime = 200;
  const next = animate(target, { x: 200, duration: 100, ease: 'linear', autoplay: false });
  try {
    assert.equal(first.cancelled, false);
    next.cancel();
    first.stretch(400).seek(300);
    assert.equal(target.x, 75);
  } finally { first.cancel(); next.cancel(); }
});

test('Keeps the later child active before an earlier child delay', () => {
  const target = { x: 0, y: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: { to: 100, duration: 100, delay: 50 }, y: 100, duration: 100 }, 0)
    .add(target, { x: 200, duration: 100 }, 0);
  try {
    for (const [time, x, y] of [[25, 50, 25], [75, 150, 75], [25, 50, 25]]) {
      timeline.seek(time);
      assert.deepEqual([target.x, target.y], [x, y]);
    }
  } finally { timeline.cancel(); }
});

test('Samples a delayed predecessor before its first keyframe', () => {
  for (const scale of [1, .001]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: [
        { to: 85, duration: 25 * scale, delay: 75 * scale },
        { to: 53, duration: 125 * scale, delay: -25 * scale },
      ] }, 0)
      .add(target, { x: 69, duration: 125 * scale, delay: 25 * scale }, 0);
    try {
      timeline.seek(50 * scale);
      assert.ok(Math.abs(target.x - 13.8) < 1e-9, `Expected 13.8, got ${target.x}`);
    } finally { timeline.cancel(); }
  }
});

test('Samples the latest owner at a shared timeline position', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: [10, 100], duration: 100 }, 0)
    .add(target, { x: [20, 200], duration: 100 }, 0)
    .add(target, { x: 300, duration: 100, delay: 50 }, 0);
  try {
    timeline.seek(100);
    assert.equal(target.x, 205);
  } finally { timeline.cancel(); }
});

test('Replaces a later curve with a new child that has a negative delay', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 100)
    .add(target, { x: 200, duration: 100, delay: -25 }, 100);
  try {
    for (const [time, value] of [[100, 50], [150, 150], [200, 200], [100, 50]]) {
      timeline.seek(time);
      assert.equal(target.x, value);
    }
  } finally { timeline.cancel(); }
});

test('Resets a delayed child when leaving its timeline offset', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, reversed: true, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100, delay: 50 }, 100)
    .add(target, { x: 200, duration: 100, delay: 25 }, 100);
  try {
    timeline.seek(timeline.duration - 140);
    assert.equal(target.x, 30);
    timeline.seek(timeline.duration);
    assert.equal(target.x, 0);
  } finally { timeline.cancel(); }
});

test('Keeps the authored child endpoint when calculating timeline duration', () => {
  const timeline = createTimeline({ autoplay: false }).add({ x: 0 }, { x: 1, duration: .1 }, .2);
  try {
    assert.equal(timeline.duration, .3);
    timeline.seek(.3);
    assert.equal(timeline.completed, true);
  } finally { timeline.cancel(); }
});

test('Completes on a seek to the written duration in both time units', () => {
  for (const [unit, duration, loop, loopDelay, end] of [['s', .0392, 0, 0, .0392], ['s', .2711, 3, .3003, 1.9853], ['ms', 271.1, 3, 300.3, 1985.3], ['ms', 2050.01, 1, 0, 4100.02]]) {
    engine.timeUnit = unit;
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration, loop, loopDelay, ease: 'linear', autoplay: false });
    try {
      animation.seek(end);
      assert.equal(animation.completed, true, `${unit} ${duration}`);
      assert.equal(target.x, 100);
    } finally {
      animation.cancel();
      engine.timeUnit = 'ms';
    }
  }
});

test('Enters an iteration on a seek to its start after thousands of iterations', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 609.4044366, loop: 4000, ease: 'linear', autoplay: false });
  try {
    // 3670 times the duration, the division gives 3669.999999999999.
    animation.seek(2236514.282322);
    assert.equal(animation.currentIteration, 3670);
    assert.equal(target.x, 0);
  } finally { animation.cancel(); }
});

test('Completes on a seek to a computed duration in milliseconds', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: .8, ease: 'linear', autoplay: false });
  try {
    // .7 + .1 gives 0.7999999999999999, the seek rounds it to .8.
    animation.seek(.7 + .1);
    assert.equal(animation.completed, true);
    assert.equal(target.x, 100);
  } finally { animation.cancel(); }
});

test('Enters an iteration on a seek to its decimal start', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: .1, loop: 3, ease: 'linear', autoplay: false });
  try {
    animation.seek(.3);
    assert.equal(animation.currentIteration, 3);
    assert.equal(target.x, 0);
  } finally { animation.cancel(); }
});

test('Completes a timeline child on a seek to its decimal end', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
  .add(target, { x: 100, duration: .7, delay: 16.7 }, .1)
  .add({ x: 0 }, { x: 100, duration: 100 });
  try {
    // The child time is 17.5 - .1 - 16.7, 0.6999999999999993 below the duration of .7.
    timeline.seek(17.5);
    assert.equal(timeline._head.completed, true);
    assert.equal(target.x, 100);
  } finally { timeline.cancel(); }
});

test('Completes a child of a stretched timeline on a seek to its end', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
  .add(target, { x: 100, duration: 160, delay: 16.7 }, 0)
  .add({ x: 0 }, { x: 100, duration: 1000 });
  try {
    timeline.stretch(2216.3);
    const child = timeline._head;
    // The stretch scales the delay to 31.454244924, the seek rounds the end to 7 decimals, so the child time is 2.4e-8 below its duration.
    timeline.seek(child._offset + child._delay + child._duration);
    assert.equal(child.completed, true);
    assert.equal(target.x, 100);
  } finally { timeline.cancel(); }
});

test('Applies a set of a reversed looped timeline after an iteration change', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ loop: 1, reversed: true, autoplay: false }).set(target, { x: 87 }, 40);
  try {
    timeline.currentIteration = 1;
    assert.equal(target.x, 87);
  } finally { timeline.cancel(); }
});

test('Completes a child that outlasts the loop of its timeline after an iteration change', () => {
  let completes = 0;
  const target = { x: 0 };
  // The negative delay starts the child 50 before the timeline, so it ends at 50, the end of each loop.
  const timeline = createTimeline({ loop: 1, autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100, delay: -50, onComplete: () => completes++ }, 0);
  try {
    timeline.seek(25);
    timeline.currentIteration = 1;
    assert.deepEqual([target.x, completes], [50, 1]);
  } finally { timeline.cancel(); }
});

test('Seeks a child from its own playback position', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: 200, duration: 100 }, 100);
  try {
    timeline.seek(50);
    timeline._tail.seek(50);
    assert.equal(target.x, 150);
    assert.equal(timeline.currentTime, 50);
  } finally { timeline.cancel(); }
});

test('Keeps the requested timeline progress visible during loop callbacks', () => {
  const target = { x: 0 };
  const progress = [];
  const timeline = createTimeline({ autoplay: false, loop: 1, onLoop: self => progress.push(self.iterationProgress) })
    .add(target, { x: 100, duration: 100, ease: 'linear' });
  try {
    timeline.seek(150);
    assert.deepEqual(progress, [.5]);
    assert.equal(target.x, 50);
  } finally { timeline.cancel(); }
});

for (let callbackChild = 0; callbackChild < 2; callbackChild++) {
  test(`Preserves the outer render when child ${callbackChild} seeks its parent`, () => {
    const target = { x: 0 };
    let entered = false;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } });
    const seekParent = () => {
      if (entered) return;
      entered = true;
      timeline.seek(100, true);
    };
    timeline.add(target, { x: [0, 100], duration: 1000,
      onBeforeUpdate: callbackChild === 0 ? seekParent : undefined }, 0);
    timeline.add(target, { x: [50, 200], duration: 1000,
      onBeforeUpdate: callbackChild === 1 ? seekParent : undefined }, 500);
    try {
      timeline.seek(750);
      assert.equal(entered, true);
      assert.equal(target.x, 87.5);
      assert.equal(timeline.currentTime, 100);
    } finally { timeline.cancel(); }
  });
}

test('Preserves the outer render when a callback seeks another child', () => {
  const target = { x: 0 };
  let entered = false;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } });
  timeline.add(target, { x: [0, 100], duration: 1000 }, 0);
  timeline.add(target, {
    x: [50, 200], duration: 1000,
    onBeforeUpdate: () => {
      if (entered) return;
      entered = true;
      timeline._head.seek(100, true);
    },
  }, 500);
  try {
    timeline.seek(750);
    assert.equal(entered, true);
    assert.equal(target.x, 87.5);
    assert.equal(timeline.currentTime, 750);
  } finally { timeline.cancel(); }
});

for (let childSeek = 0; childSeek < 2; childSeek++) {
  test(`Restores the render clock after a nested ${childSeek ? 'child' : 'parent'} callback throws`, () => {
    const target = { x: 0 };
    const error = new Error('nested seek');
    let entered = false;
    let caught = false;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } });
    timeline.add(target, {
      x: [0, 100], duration: 1000,
      onBeforeUpdate: () => { if (entered) throw error; },
    }, 0);
    timeline.add(target, {
      x: [50, 200], duration: 1000,
      onBeforeUpdate: () => {
        if (entered) return;
        entered = true;
        try { (childSeek ? timeline._head : timeline).seek(100); }
        catch (thrown) { assert.equal(thrown, error); caught = true; }
      },
    }, 500);
    try {
      timeline.seek(750);
      assert.equal(caught, true);
      assert.equal(target.x, 87.5);
    } finally { timeline.cancel(); }
  });
}

test('Keeps the current render time when a callback starts a nested seek', () => {
  const target = { x: '0px' };
  let seeking = false;
  const animation = animate(target, {
    x: '100px', duration: 100, ease: 'linear', autoplay: false,
    onBeforeUpdate: self => {
      if (!seeking) {
        seeking = true;
        self.seek(75);
        seeking = false;
      }
    },
  });
  try {
    animation.seek(25);
    assert.equal(target.x, '25px', 'the outer render finishes at its own time');
    assert.equal(animation.currentTime, 75, 'the nested seek updates the public clock');
  } finally {
    animation.cancel();
  }
});

test('Samples recomposed blend values before skipping a finished curve', () => {
  const values = [];
  for (const mode of [tickModes.FORCE, tickModes.AUTO]) {
    const target = { x: '0px 0px', y: 0 };
    const animation = animate(target, {
      x: { to: '100px 200px', duration: 100 },
      y: { to: 100, duration: 1000 },
      ease: 'linear', composition: 'blend', autoplay: false,
    });
    try {
      animation.seek(500);
      additive.update();
      assert.equal(target.x, '100px 200px');
      animation.cancel().seek(600, false, mode);
      additive.update();
      values.push([target.x, target.y]);
    } finally {
      animation.cancel();
    }
  }
  assert.deepEqual(values[1], values[0]);
});

for (const complex of [false, true]) {
  test(`Finishes a short ${complex ? 'complex' : 'numeric'} property after stretch`, () => {
    const target = { x: complex ? '0px 0px' : 0, y: 0 };
    const animation = animate(target, {
      x: { to: complex ? '100px 200px' : 100, duration: 100 },
      y: { to: 100, duration: 1000 }, ease: 'linear', autoplay: false,
    });
    try {
      animation.seek(50).stretch(500).seek(100);
      assert.equal(target.x, complex ? '100px 200px' : 100);
      assert.equal(target.y, 20);
    } finally {
      animation.cancel();
    }
  });
}

test('Keeps a new blended property when cancelling an old blend again', () => {
  const target = { x: 0, y: 0 };
  const params = { duration: 100, ease: 'linear', composition: 'blend', autoplay: false };
  const first = animate(target, { ...params, x: 100 });
  first.cancel();
  const second = animate(target, { ...params, y: 200 });
  try {
    first.cancel();
    second.seek(50);
    additive.update();
    assert.equal(target.y, 100);
  } finally {
    second.cancel();
  }
});

test('Keeps touching keyframes whole when a stretched animation composes again', () => {
  // About 1.7 hours after the engine started, the absolute times are large enough for floating point drift.
  engine._lastTickTime = 5954170.8100000005;
  const target = { x: 0 };
  const animation = animate(target, { x: [{ to: 50, duration: 25 }, { to: 100, duration: 200 }], ease: 'linear', autoplay: false });
  animation.stretch(130);
  animation.cancel();
  // The seek revives the animation, which composes its keyframes again; the first one ends where the second one starts.
  animation.seek(0);
  animation.seek(25 * 130 / 225);
  assert.ok(Math.abs(target.x - 50) < 1e-9);
  animation.cancel();
});

test('Evaluates factory eases for every property', () => {
  for (const [ease, value] of [[cubicBezier(.5, 0, .5, 1), 50], [steps(4), 50], [linear(0, .25, 1), 25]]) {
    const target = { x: 0, y: 0 };
    const animation = animate(target, { x: 100, y: 200, duration: 100, ease, autoplay: false });
    try {
      animation.seek(50);
      assert.deepEqual([target.x, target.y], [value, value * 2]);
    } finally {
      animation.cancel();
    }
  }
});

test('Refreshes mixed keyframes in authored order', () => {
  const calls = [];
  const target = { x: 0 };
  const animation = animate(target, {
    x: [
      { to: () => { calls.push(1); return 10; } },
      { to: () => { calls.push(2); return 20; }, composition: 'blend' },
      { to: () => { calls.push(3); return 30; } },
    ],
    duration: 300, ease: 'linear', autoplay: false,
  });
  try {
    calls.length = 0;
    animation.refresh();
    assert.deepEqual(calls, [1, 2, 3]);
  } finally {
    animation.cancel();
  }
});

test('Restores a held keyframe after cancelling its replacement', () => {
  const target = { x: 0 };
  engine._lastTickTime = 75;
  const first = animate(target, {
    x: [{ to: 71, duration: 50, delay: 50 }, { to: 72, duration: 125, delay: 50 }],
    ease: 'linear', autoplay: false,
  });
  first.seek(225);
  engine._lastTickTime = 200;
  const second = animate(target, { x: 100, duration: 100, delay: 25, ease: 'linear', autoplay: false });
  try {
    first.seek(100);
    first.stretch(200);
    second.seek(0);
    second.cancel();
    assert.equal(target.x, 72);
    // The seek revives the first animation, which takes the property back with all its keyframes.
    first.seek(225);
    assert.equal(target.x, 72);
  } finally {
    first.cancel();
    second.cancel();
  }
});

test('Keeps captured values before a delayed animation starts', () => {
  let x = 0;
  const writes = [];
  const target = { get x() { return x; }, set x(value) { writes.push(value); x = value; } };
  const timeline = createTimeline({ autoplay: false })
    .add(target, { x: 100, duration: 100, delay: 50, ease: 'linear' }, 0);
  try {
    timeline.seek(0);
    assert.deepEqual(writes, []);
    timeline.seek(100);
    assert.equal(target.x, 50);
  } finally {
    timeline.cancel();
  }
});

test('Keeps numeric playback when a middle property is replaced', () => {
  const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
  const first = animate(targets, { x: 100, duration: 100, ease: 'linear', autoplay: false });
  const second = animate(targets[1], { x: 200, duration: 100, ease: 'linear', autoplay: false });
  try {
    first.seek(50);
    assert.deepEqual(targets.map(target => target.x), [50, 0, 50]);
    second.seek(50);
    assert.deepEqual(targets.map(target => target.x), [50, 100, 50]);
    first.seek(25);
    assert.deepEqual(targets.map(target => target.x), [25, 100, 25]);
  } finally {
    first.cancel();
    second.cancel();
  }
});

test('Writes completed children when the first seek crosses loops', () => {
  const target = { x: 0, y: 0 };
  const timeline = createTimeline({ autoplay: false, loop: 2, defaults: { ease: 'linear' } })
    .add(target, { x: [0, 100], y: [-29, 26], duration: 100 }, 0)
    .add(target, { x: 200, duration: 200 }, 100);
  try {
    timeline.seek(timeline.duration);
    assert.deepEqual([target.x, target.y], [200, 26]);
  } finally {
    timeline.cancel();
  }
});

test('Renders a held curve when an alternate child regains ownership', () => {
  const target = { x: 0, z: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { z: 100, duration: 1000 }, 0)
    .add(target, { x: 1, z: { to: 200, duration: 100 }, duration: 300, loop: 2, alternate: true }, 200);
  try {
    timeline.seek(timeline.duration);
    timeline.seek(100);
    assert.equal(target.z, 10);
    timeline.seek(550);
    assert.equal(target.z, 200);
  } finally {
    timeline.cancel();
  }
});

test('Orders revived replacements by their start after the delay', () => {
  const target = { x: 0 };
  engine._lastTickTime = 200;
  const first = animate(target, { x: 80, duration: 200, ease: 'linear', autoplay: false });
  first.cancel();
  engine._lastTickTime = 0;
  const delayed = animate(target, { x: 50, duration: 200, delay: 300, ease: 'linear', autoplay: false });
  delayed.cancel();
  try {
    first.seek(100);
    assert.equal(target.x, 40);
    delayed.seek(200);
    assert.equal(target.x, 50);
  } finally {
    first.cancel();
    delayed.cancel();
  }
});

test('Renders a completed endpoint before a later replacement starts', () => {
  const target = { x: 0 };
  const first = animate(target, { x: 100, duration: 100, ease: 'linear', autoplay: false });
  engine._lastTickTime = 200;
  const next = animate(target, { x: 200, duration: 100, ease: 'linear', autoplay: false });
  try {
    first.seek(1000);
    assert.equal(target.x, 100);
    first.seek(50);
    assert.equal(target.x, 50);
    first.seek(1000);
    assert.equal(target.x, 100);
  } finally {
    first.cancel();
    next.cancel();
  }
});

test('Keeps the last value when a cancelled replacement leaves a discarded property', () => {
  const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
  const first = animate(targets, { x: 100, duration: 100, ease: 'linear', autoplay: false });
  const second = animate(targets[1], { x: 200, duration: 100, ease: 'linear', autoplay: false });
  try {
    first.seek(50);
    second.seek(50).cancel();
    first.seek(25);
    assert.deepEqual(targets.map(target => target.x), [25, 100, 25]);
  } finally {
    first.cancel();
    second.cancel();
  }
});

test('Refreshes every target in authored order after one is replaced', () => {
  const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
  const authored = [];
  const first = animate(targets, { x: target => { authored.push(target); return 100; }, duration: 100, autoplay: false });
  let second;
  try {
    second = animate(targets[1], { x: 200, duration: 100, autoplay: false });
    authored.length = 0;
    first.refresh();
    assert.deepEqual(authored, targets);
  } finally {
    first.cancel();
    second?.cancel();
  }
});

test('Gives the property to the animation that restarts last', () => {
  const target = { x: 0 };
  const first = animate(target, { x: 200, duration: 50, autoplay: false });
  const second = animate(target, { x: 200, duration: 50, delay: 10, autoplay: false });
  try {
    first.seek(100).cancel();
    second.seek(100).cancel();
    first.restart().pause();
    second.restart().pause();
    // The animation that restarts last takes the property, so the first one has nothing left to play.
    assert.equal(first.cancelled, true);
    assert.equal(second.cancelled, false);
  } finally {
    first.cancel();
    second.cancel();
  }
});

test('Keeps a stretched replacement active after an overridden loop seeks', () => {
  for (const values of [[0, 7, 19], ['0px', '7px', '19px'], ['0 0', '7 14', '19 38'], ['#000000', '#070e15', '#132639']]) {
    const [from, firstTo, secondTo] = values;
    const target = { x: from };
    engine._lastTickTime = 75;
    const first = animate(target, { x: firstTo, duration: 125, delay: 50, loop: 2, ease: 'out(2)', autoplay: false });
    first.seek(75);
    const reference = { x: target.x };
    engine._lastTickTime = 200;
    const second = animate(target, { x: secondTo, duration: 25, delay: 25, loop: 1, ease: 'out(2)', autoplay: false });
    const isolated = animate(reference, { x: secondTo, duration: 25, delay: 25, loop: 1, ease: 'out(2)', autoplay: false });
    try {
      first.seek(275);
      second.seek(50);
      second.stretch(925).seek(175);
      isolated.stretch(925).seek(175);
      assert.equal(target.x, reference.x);
    } finally {
      first.cancel();
      second.cancel();
      isolated.cancel();
    }
  }
});

test('Keeps authored tween timing local when stretching a timeline', () => {
  engine._lastTickTime = 5000;
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: [{ to: 100, duration: 100, delay: 50 }, { to: 200, duration: 100, delay: 50 }] }, 100);
  try {
    timeline.stretch(800);
    for (const [time, value] of [[400, 50], [600, 100], [700, 150], [400, 50]]) {
      timeline.seek(time);
      assert.equal(target.x, value);
    }
  } finally {
    timeline.cancel();
  }
});

test('Scales the current time of a timeline child once when stretching the timeline', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 })
    .add(target, { x: 200, duration: 1000 });
  try {
    timeline.seek(500).stretch(4000);
    assert.equal(timeline._head.currentTime, 1000);
    assert.equal(timeline._head.progress, .5);
  } finally {
    timeline.cancel();
  }
});

test('Hands a property over to a child added inside an earlier child', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0);
  try {
    timeline.add(target, { x: 200, duration: 100 }, 50);
    for (const [time, value] of [[25, 25], [50, 50], [100, 125], [25, 25]]) {
      timeline.seek(time);
      assert.equal(target.x, value);
    }
  } finally {
    timeline.cancel();
  }
});

test('Keeps a child handoff at a negative engine start time and after a timeline stretch', () => {
  engine._startTime = -173.27;
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: 200, duration: 100 }, 50);
  try {
    timeline.seek(25);
    assert.equal(target.x, 25);
    timeline.seek(100);
    assert.equal(target.x, 125);
    timeline.stretch(300);
    timeline.seek(200);
    assert.equal(target.x, 125);
  } finally { timeline.cancel(); }
});

test('Restores numeric rendering after the previous animation cancels', () => {
  const target = { x: 0, y: 0, z: 0 };
  const first = animate(target, { x: 100, y: 100, z: 100, duration: 1000, ease: 'linear', autoplay: false });
  first.seek(500);
  engine._lastTickTime = 500;
  const replacement = animate(target, { x: 200, y: 200, z: 200, duration: 1000, ease: 'linear', autoplay: false });
  try {
    assert.equal(first.cancelled, true);
    replacement.seek(500);
    assert.deepEqual([target.x, target.y, target.z], [125, 125, 125]);
  } finally {
    first.cancel();
    replacement.cancel();
  }
});

test('Keeps discarded history out of composition after stretching', () => {
  const target = { x: 0 };
  const first = animate(target, { x: 100, duration: 1000, loop: 1, ease: 'linear', autoplay: false });
  engine._lastTickTime = 500;
  const second = animate(target, { x: 200, duration: 1000, ease: 'linear', autoplay: false });
  try {
    first.seek(100);
    second.stretch(2000).seek(500);
    assert.equal(target.x, 50);
  } finally {
    first.cancel();
    second.cancel();
  }
});

// Colors

test('Parses every CSS color syntax to the same RGBA channels', () => {
  const colors = {
    'rgb(255, 168, 40)': [255, 168, 40, 1],
    'rgba(255, 168, 40, .2)': [255, 168, 40, .2],
    'rgb(255 168 40 / 20%)': [255, 168, 40, .2],
    'rgb(100%, 0%, 0%)': [255, 0, 0, 1],
    'hsl(44, 100%, 59%)': [255, 199, 46, 1],
    'hsla(44, 100%, 59%, .2)': [255, 199, 46, .2],
    'hsl(44deg 100% 59% / .2)': [255, 199, 46, .2],
    'hsl(0, 0%, 50%)': [128, 128, 128, 1],
    'oklch(0.628 0.2577 29.23 / 50%)': [255, 0, 0, .5],
    'color(srgb 1 0 0)': [255, 0, 0, 1],
    '#FF4B4B33': [255, 75, 75, .2],
    'red': [0, 0, 0, 1],
  };
  for (const color in colors) assert.deepEqual(utils.parseColor(color), colors[color], color);
});

test('Returns a color from get in the rgba form that animate writes', () => {
  const target = { color: 'hsl(0, 0%, 50%)', width: '10px', count: 3 };
  assert.equal(utils.get(target, 'color'), 'rgba(128,128,128,1)');
  assert.equal(utils.get(target, 'width'), '10px');
  assert.equal(utils.get(target, 'count'), 3);
});

// Editor

test('Gives the editor the name and arguments of each factory ease', async () => {
  const { globals } = await import(pathToFileURL(root + '/core/globals.js'));
  const { eases } = await import(pathToFileURL(root + '/easings/eases/parser.js'));
  const tweaks = [];
  globals.editor = /** @type {any} */({ createTweak: (result, type, name, args) => { tweaks.push([type, name, args]); return result; } });
  try {
    assert.equal(eases.out(3)(.5), .875);
    assert.equal(typeof eases.inOutBack(2)(.5), 'number');
    assert.equal(typeof eases.outInElastic()(.5), 'number');
    assert.equal(eases.outQuad(.5), .75);
    assert.deepEqual(tweaks, [['Ease', 'out', [3]], ['Ease', 'inOutBack', [2]], ['Ease', 'outInElastic', []]]);
  } finally {
    globals.editor = null;
  }
});

test('Gives the editor the ease that an ease string plays', () => {
  // A built in ease plays its curve, out(3) gives .875 at .5. A factory name, params on an ease
  // without params, or none give the none ease, which plays linear.
  assert.equal(parseEaseString('out(3)')(.5), .875);
  assert.equal(parseEaseString('outQuad'), eases.outQuad);
  for (const string of ['steps(4)', 'outQuad(2)', 'none']) assert.equal(parseEaseString(string), eases.none, string);
});

test('Reads the time of an animation with a negative delay from its start', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 1000, delay: -500, ease: 'linear', autoplay: false });
  try {
    assert.deepEqual([target.x, animation.currentTime], [50, 500]);
    animation.seek(0);
    assert.deepEqual([target.x, animation.currentTime], [0, 0]);
    animation.seek(250);
    assert.deepEqual([target.x, animation.currentTime], [25, 250]);
  } finally { animation.cancel(); }
});

test('Renders a child that ends before 0 on the first seek after its end', () => {
  // Add it first, then after another child, where only its own reset renders it before the seek.
  for (const isFirst of [true, false]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } });
    if (!isFirst) timeline.add({ duration: 100 }, 0);
    timeline.add(target, { x: 100, duration: 25, delay: -100 }, 0);
    if (isFirst) timeline.add({ duration: 100 }, 0);
    try {
      timeline.seek(10);
      assert.equal(target.x, 100, isFirst ? 'first child' : 'second child');
    } finally { timeline.cancel(); }
  }
});

test('Renders a child that ends before 0 on the first seek after a stretch', () => {
  let updates = 0;
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: -60, duration: 100, delay: -150, onUpdate: () => updates++ }, 0)
    .add({ duration: 3000 }, 0);
  try {
    // The scaled time of the last render of the child exceeded its rounded duration of 33.3333333, so the seek skipped it.
    timeline.stretch(1000);
    timeline.seek(10);
    assert.deepEqual([target.x, updates], [-60, 1]);
  } finally { timeline.cancel(); }
});

test('Renders the end of an animation that ends before 0 on a reset', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 25, delay: -100, ease: 'linear', autoplay: false });
  try {
    target.x = 0;
    animation.reset();
    assert.equal(target.x, 100);
  } finally { animation.cancel(); }
});

test('Renders the seek time of an animation that ends before 0 after a reset', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 25, delay: -100, ease: 'linear', autoplay: false });
  try {
    animation.reset();
    // A seek shows the time it seeks to, the delay skips only the start of the playback.
    animation.seek(10);
    assert.equal(target.x, 40);
  } finally { animation.cancel(); }
});

test('Calls no onUpdate of a child that ends before 0 after a reset that rendered its end', () => {
  let updates = 0;
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 25, delay: -100, onUpdate: () => updates++ }, 0)
    .add({ duration: 100 }, 0);
  try {
    timeline.reset();
    updates = 0;
    timeline.seek(10);
    assert.deepEqual([target.x, updates], [100, 0]);
  } finally { timeline.cancel(); }
});

test('Shows the from value of a child with a negative delay when it is added', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: { from: 50, to: 100 }, duration: 100, delay: -50 }, 500);
  try {
    assert.equal(target.x, 50);
  } finally { timeline.cancel(); }
});

test('Keeps an earlier child in play when a later add discards the reversed or eased child that took its property', () => {
  for (const params of [{ reversed: true }, { playbackEase: 'inQuad' }]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 })
      .add(target, { x: 200, duration: 500, delay: 300, ...params }, 500)
      .add(target, { x: 0, duration: 100 }, 600);
    try {
      assert.deepEqual([550, 600, 650].map(time => (timeline.seek(time), +target.x.toFixed(2))), [55, 60, 30], Object.keys(params)[0]);
    } finally { timeline.cancel(); }
  }
});

test('Plays an earlier reversed or eased child until a later child takes its property', () => {
  for (const [params, values] of [
    [{ reversed: true }, [80, 60, 50]],
    [{ playbackEase: 'outQuad' }, [36, 64, 75]],
  ]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: [0, 100], duration: 1000, ...params })
      .add(target, { x: 0, duration: 100 }, 550);
    try {
      assert.deepEqual([200, 400, 500].map(time => (timeline.seek(time), +target.x.toFixed(2))), values, Object.keys(params)[0]);
    } finally { timeline.cancel(); }
  }
});

test('Starts a child from the keyframe that a looped child before it plays at its start', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: [{ to: 100, duration: 100 }, { to: 0, duration: 100 }], loop: 2 })
    .add(target, { x: 200, duration: 100 }, 450);
  try {
    assert.deepEqual([449, 450, 500].map(time => (timeline.seek(time), target.x)), [49, 50, 125]);
  } finally { timeline.cancel(); }
});

test('Keeps a muted first keyframe muted after its child takes its property back', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: [{ to: 500, duration: 300, muted: true }, { to: 100, duration: 300 }] })
    .add(target, { x: 0, duration: 100 }, 1000);
  try {
    // Give the property to the later child and back, the first child then owns it again from 0.
    timeline.seek(1100);
    timeline.seek(0);
    timeline.seek(150);
    assert.equal(target.x, 0);
  } finally { timeline.cancel(); }
});

test('Takes the unit of the keyframe that the earlier child plays at the start of a later child', () => {
  const target = { w: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { w: [{ to: 100, duration: 100 }, { to: '300px', duration: 100 }] })
    .add(target, { w: [0, 200], duration: 100 }, 50);
  try {
    assert.deepEqual([50, 100, 150].map(time => (timeline.seek(time), target.w)), [0, 100, 200]);
  } finally { timeline.cancel(); }
});

test('Adds a relative from value to the keyframe that the earlier child plays at the start of a later child', () => {
  // Add a child at 300 that the child at 50 discards, the relative value reads the same keyframe.
  for (const hasDiscardedChild of [false, true]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: [{ to: 100, duration: 500 }, { to: 300, duration: 500 }] });
    if (hasDiscardedChild) timeline.add(target, { x: 500, duration: 500 }, 300);
    timeline.add(target, { x: { from: '+=10', to: 0 }, duration: 1000 }, 50);
    try {
      timeline.seek(50);
      assert.equal(target.x, 110, `discarded child ${hasDiscardedChild}`);
    } finally { timeline.cancel(); }
  }
});

// Calls

const buildCalls = (parameters, log) => {
  const timeline = createTimeline({ autoplay: false, ...parameters });
  for (const position of [0, 500, 1000]) timeline.call(() => log.push(`c${position}@${Math.round(timeline.currentTime)}`), position);
  return timeline;
}

const playInSteps = (timeline, end, step = 16) => {
  for (let time = step; time < end; time += step) timeline.seek(time);
  timeline.seek(end);
}

test('Runs a call on the turn of an alternate timeline once', () => {
  for (const loopDelay of [0, 100]) {
    const log = [];
    const timeline = buildCalls({ loop: 1, alternate: true, loopDelay }, log);
    try {
      playInSteps(timeline, timeline.duration, 4);
      assert.deepEqual(log.map(entry => entry.split('@')[0]), ['c0', 'c500', 'c1000', 'c500', 'c0'], `loopDelay ${loopDelay}`);
    } finally { timeline.cancel(); }
  }
});

test('Ends the iteration it leaves and skips the skipped iterations on a frame over loops', () => {
  const log = [];
  const timeline = buildCalls({ loop: 2 }, log);
  try {
    timeline.init();
    tick(timeline, 2600, 0, 0, tickModes.AUTO);
    assert.deepEqual(log.map(entry => entry.split('@')[0]), ['c0', 'c500', 'c1000', 'c0', 'c500']);
  } finally { timeline.cancel(); }
});

test('Runs the calls of a stretched timeline like the calls of the timeline built at that length', () => {
  const runs = (stretched) => {
    const log = [];
    const timeline = createTimeline({ autoplay: false });
    for (const position of [0, 500, 1000]) timeline.call(() => log.push(position), stretched ? position : position * 2);
    if (stretched) timeline.stretch(2000);
    try {
      timeline.seek(2000);
      timeline.seek(0);
      return log.join(' ');
    } finally { timeline.cancel(); }
  }
  assert.equal(runs(true), runs(false));
});

test('Keeps a timeline unchanged on stretch to 0', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 }, -200)
    .label('mid', 400);
  try {
    timeline.stretch(0);
    assert.equal(timeline.duration, 800);
    assert.equal(timeline.labels.mid, 400);
    timeline.seek(400);
    assert.equal(target.x, 60);
  } finally { timeline.cancel(); }
});

test('Composes the timeline again after utils.remove on one of its children', () => {
  const target = { x: 0 };
  let child;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 }, 0)
    .add(target, { x: 200, duration: 500, onBegin: self => child = self }, 500);
  try {
    timeline.seek(600);
    utils.remove(target, child);
    timeline.seek(900);
    assert.equal(target.x, 90);
  } finally { timeline.cancel(); }
});

test('Runs the call at the end of each loop on a seek back over a loop', () => {
  const log = [];
  const timeline = buildCalls({ loop: 1 }, log);
  try {
    timeline.seek(2000);
    log.length = 0;
    timeline.seek(0);
    assert.deepEqual(log.map(entry => entry.split('@')[0]), ['c1000', 'c500', 'c0', 'c1000', 'c500', 'c0']);
  } finally { timeline.cancel(); }
});

test('Ends the iteration it leaves on a seek over loops after a seek back', () => {
  const log = [];
  const timeline = buildCalls({ loop: 2 }, log);
  try {
    timeline.seek(700);
    timeline.seek(0);
    log.length = 0;
    timeline.seek(2600);
    assert.deepEqual(log.map(entry => entry.split('@')[0]), ['c0', 'c500', 'c1000', 'c0', 'c500']);
  } finally { timeline.cancel(); }
});

test('Keeps the length of a child after a stretch to a tiny duration and back', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } }).add(target, { x: 100, duration: 1000 });
  try {
    timeline.stretch(1e-7);
    timeline.stretch(1000);
    timeline.seek(500);
    assert.equal(target.x, 50);
  } finally { timeline.cancel(); }
});

test('Keeps the takeovers of a timeline when utils.remove matches none of its children', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 }, 0)
    .add(target, { x: 200, duration: 1000 }, 500);
  try {
    timeline.seek(200);
    utils.remove({}, timeline);
    // Read the tween time, a rebuild of the takeovers sets it to NaN and can take a property from a newer animation.
    assert.equal(timeline._head._head._currentTime, 200);
  } finally { timeline.cancel(); }
});

test('Keeps a newer animation when a timeline composes again after a removal', () => {
  for (const removal of ['timeline', 'utils']) {
    const target = { x: 0, y: 0 };
    const other = { z: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add(target, { x: 100, duration: 1000 }, 0)
      .add(target, { x: 200, duration: 1000 }, 500)
      .add(target, { y: 100, duration: 1000 }, 0)
      .add(target, { y: 200, duration: 1000 }, 500)
      .add(other, { z: 10, duration: 1000 }, 0);
    timeline.seek(200).resume();
    const animation = animate(target, { x: -500, duration: 2000, ease: 'linear' });
    try {
      if (removal === 'timeline') timeline.remove(other);
      else utils.remove(other, timeline._tail);
      assert.equal(animation.cancelled, false, removal);
      animation.seek(1000);
      assert.equal(target.x, -240, removal);
    } finally { timeline.cancel(); animation.cancel(); }
  }
});

test('Keeps a set at its position after a timeline stretch like the timeline built at that length', () => {
  const run = (stretched) => {
    const target = { x: 0 };
    let completes = 0;
    const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add({ y: 0 }, { y: 1, duration: 1000 }, 0)
      .add(target, { x: 50, duration: 0, onComplete: () => completes++ }, stretched ? 500 : 1000);
    if (stretched) timeline.stretch(2000);
    try {
      const values = [999, 1000, 1500, 0, 1000].map(time => (timeline.seek(time), target.x));
      return [timeline._tail.duration, completes, ...values].join(' ');
    } finally { timeline.cancel(); }
  }
  assert.equal(run(true), run(false));
});

test('Keeps a call of a timeline when a removal empties an earlier child', () => {
  const target = { x: 0 };
  let calls = 0;
  const timeline = createTimeline({ autoplay: false })
    .call(() => calls++, 500)
    .add({ y: 0 }, { y: 1, duration: 1000 }, 0)
    .add(target, { x: 100, duration: 1000 }, 0)
    .add(target, { x: 50, duration: 100 }, 900);
  try {
    timeline.remove(target, 'x');
    timeline.seek(800);
    assert.equal(calls, 1);
  } finally { timeline.cancel(); }
});

test('Composes the takeovers of a timeline again when a removal matches one of its children', () => {
  const target = { x: 0 };
  const other = { z: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 }, 0)
    .add(target, { x: 200, duration: 1000 }, 500)
    .add(other, { z: 10, duration: 1000 }, 0);
  try {
    timeline.seek(200);
    timeline.remove(other);
    // Read the tween time, a rebuild of the takeovers sets it to NaN.
    assert.ok(Number.isNaN(timeline._head._head._currentTime));
  } finally { timeline.cancel(); }
});

test('Stretches a child created with duration 0 when a property has its own duration', () => {
  const target = { x: 0, y: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, y: { to: 50, duration: 500 }, duration: 0 }, 0);
  try {
    timeline.stretch(1000);
    assert.deepEqual([0, 500, 1000].map(time => (timeline.seek(time), `${target.x}/${Math.round(target.y)}`)), ['100/0', '100/25', '100/50']);
  } finally { timeline.cancel(); }
});

test('Runs the calls of a reversed alternate timeline on a seek over its loop after seeks back', () => {
  const log = [];
  const timeline = createTimeline({ autoplay: false, loop: 1, alternate: true, reversed: true });
  timeline.add({ y: 0 }, { y: 1, duration: 1000 }, 0);
  for (const position of [70, 500, 930]) timeline.call(() => log.push(position), position);
  try {
    timeline.seek(1500);
    timeline.seek(0);
    log.length = 0;
    timeline.seek(2000);
    assert.equal(log.length, 6);
  } finally { timeline.cancel(); }
});

const names = log => log.map(entry => entry.split('@')[0]);

test('Runs the calls of a timeline created reversed as its playhead passes them', () => {
  for (const composition of [true, false]) {
    const log = [];
    const timeline = buildCalls({ reversed: true, composition }, log);
    try {
      timeline.seek(0);
      assert.deepEqual(log, [], 'holds the call on the start edge');
      playInSteps(timeline, 1000);
      assert.deepEqual(log, ['c1000@16', 'c500@512', 'c0@1000']);
      log.length = 0;
      timeline.seek(0);
      assert.deepEqual(names(log), ['c0', 'c500', 'c1000']);
      log.length = 0;
      timeline.seek(1000);
      assert.deepEqual(names(log), ['c1000', 'c500', 'c0']);
    } finally { timeline.cancel(); }
  }
});

test('Renders the children that the first seek of a reversed timeline passes', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, reversed: true, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 200, reversed: true }, 800);
  try {
    timeline.seek(500);
    assert.equal(target.x, 100);
  } finally { timeline.cancel(); }
});

test('Runs the calls of each loop of a reversed timeline', () => {
  for (const alternate of [false, true]) {
    const log = [];
    const timeline = buildCalls({ reversed: true, loop: 1, alternate }, log);
    try {
      playInSteps(timeline, 2000);
      assert.deepEqual(names(log), alternate ? ['c1000', 'c500', 'c0', 'c500', 'c1000'] : ['c1000', 'c500', 'c0', 'c1000', 'c500', 'c0'], `alternate ${alternate}`);
    } finally { timeline.cancel(); }
  }
});

test('Runs no callback of a child when a new reversed timeline plays forward from its end', () => {
  const log = [];
  const callbacks = { onBegin: () => log.push('child.begin'), onComplete: () => log.push('child.complete') };
  const timeline = buildCalls({ reversed: true, onComplete: () => log.push('timeline.complete') }, log)
    .add({ x: 0 }, { x: 100, duration: 1000, ...callbacks }, 0)
    .add({ y: 0 }, { y: [10, 100], duration: 500, ...callbacks }, 0);
  try {
    timeline.play();
    assert.deepEqual(log, ['timeline.complete']);
  } finally { timeline.cancel(); }
});

test('Runs the calls of the iteration a seek leaves over the turn of an alternate timeline', () => {
  const log = [];
  const timeline = buildCalls({ loop: 2, alternate: true }, log);
  try {
    timeline.seek(1200);
    assert.deepEqual(names(log), ['c0', 'c500', 'c1000']);
    log.length = 0;
    timeline.seek(2300);
    assert.deepEqual(names(log), ['c500', 'c0']);
    log.length = 0;
    timeline.seek(1700);
    assert.deepEqual(names(log), ['c0']);
    log.length = 0;
    timeline.seek(700);
    assert.deepEqual(names(log), ['c500', 'c1000']);
  } finally { timeline.cancel(); }
});

test('Runs the calls of the loop a seek back leaves, a call at a negative position included', () => {
  const log = [];
  const timeline = createTimeline({ autoplay: false, loop: 1 })
    .call(() => log.push('before'), -100)
    .call(() => log.push('middle'), 500)
    .add({ x: 0 }, { x: 100, duration: 1000 }, 0);
  try {
    timeline.seek(1700);
    assert.deepEqual(log, ['before', 'middle', 'before', 'middle']);
    log.length = 0;
    timeline.seek(700);
    assert.deepEqual(log, ['middle', 'before']);
  } finally { timeline.cancel(); }
});

test('Runs no loop callback and no call when a looped timeline changes direction inside an iteration', () => {
  const log = [];
  const timeline = buildCalls({ loop: 1, onLoop: () => log.push('loop') }, log);
  let loops = 0;
  const animation = animate({ x: 0 }, { x: 100, duration: 1000, loop: 1, autoplay: false, onLoop: () => loops++ });
  try {
    timeline.seek(650);
    animation.seek(650);
    log.length = 0;
    timeline.reverse().pause();
    animation.reverse().pause();
    assert.deepEqual(log, []);
    assert.equal(loops, 0);
    timeline.seek(2000);
    assert.deepEqual(names(log), ['c500', 'c0']);
  } finally { timeline.cancel(); animation.cancel(); }
});

test('Writes the children that rest past their end after a revert of a reversed timeline', () => {
  const set = { x: 0 }, short = { x: 0 }, long = { x: 0 };
  const timeline = createTimeline({ autoplay: false, reversed: true, defaults: { ease: 'linear' } })
    .set(set, { x: 24 }, 300)
    .add(short, { x: 50, duration: 200 }, 100)
    .add(long, { x: 70, duration: 1000 }, 0);
  try {
    timeline.seek(160);
    timeline.revert();
    assert.deepEqual([set.x, short.x, long.x], [0, 0, 0]);
    timeline.seek(160);
    assert.deepEqual([set.x, short.x, Math.round(long.x)], [24, 50, 59]);
  } finally { timeline.cancel(); }
});

test('Shows the from value of a later child again when a reverted timeline plays', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: [49, 20], duration: 300 }, 200)
    .add({ y: 0 }, { y: 1, duration: 100 }, 600);
  try {
    assert.equal(target.x, 49);
    timeline.seek(400);
    timeline.revert();
    assert.equal(target.x, 0);
    timeline.seek(100);
    assert.equal(target.x, 49);
  } finally { timeline.cancel(); }
});

test('Starts a child from the value of a 0 ms child at the same position', () => {
  for (const [name, ease] of [['linear', 'linear'], ['steps', steps(4)]]) {
    const target = { x: 0 };
    const timeline = createTimeline({ autoplay: false, defaults: { ease } })
      .add(target, { x: 55, duration: 0 }, 110)
      .add(target, { x: 17, duration: 34, ease: 'linear' }, 110);
    try {
      timeline.seek(110);
      assert.equal(target.x, 55, name);
    } finally { timeline.cancel(); }
  }
});

test('Writes a child that rests past its end when its timeline composes again', () => {
  const target = { x: 0, y: 0 };
  let later;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 500 }, 0)
    .add(target, { x: 200, duration: 500, onBegin: self => later = self }, 500)
    .add(target, { y: 100, duration: 2000 }, 0);
  try {
    timeline.seek(1200);
    utils.remove(target, later);
    timeline.seek(1300);
    assert.equal(target.x, 100);
    // Cancel the timeline like the engine does at its end, another animation then moves the property.
    timeline.cancel();
    target.x = -50;
    timeline.seek(1400);
    assert.equal(target.x, 100);
  } finally { timeline.cancel(); }
});

test('Completes a child on the turn of an alternate timeline on a seek and in steps', () => {
  for (const step of [16, 250, 1500]) {
    const log = [];
    const timeline = createTimeline({ autoplay: false, loop: 1, alternate: true })
      .add({ x: 0 }, { x: 100, duration: 1000, onComplete: () => log.push('long') }, 0)
      .add({ y: 0 }, { y: 100, duration: 300, onComplete: () => log.push('short') }, 600);
    try {
      playInSteps(timeline, 700, Math.min(step, 700));
      playInSteps(timeline, 1500, step);
      // Sort the names, one pass runs the children in add order.
      assert.deepEqual(log.sort(), ['long', 'short'], `step ${step}`);
    } finally { timeline.cancel(); }
  }
});

test('Runs a call before the start like a call on the start', () => {
  const log = [];
  const timeline = createTimeline({ autoplay: false })
    .call(() => log.push('before'), -100)
    .call(() => log.push('start'), 0)
    .add({ x: 0 }, { x: 100, duration: 1000 }, 0);
  try {
    timeline.seek(500);
    timeline.seek(0);
    timeline.seek(500);
    assert.deepEqual(log, ['before', 'start', 'start', 'before', 'before', 'start']);
  } finally { timeline.cancel(); }
});

test('Begins a child that plays at the start of its timeline again after a seek back to the start or a revert', () => {
  for (const back of ['seek', 'revert']) {
    let begins = 0;
    const timeline = createTimeline({ autoplay: false })
      .add({ x: 0 }, { x: 100, duration: 500, delay: -50, onBegin: () => begins++ }, 40)
      .add({ y: 0 }, { y: 1, duration: 100 }, 600);
    try {
      playInSteps(timeline, 300);
      if (back === 'seek') timeline.seek(0);
      else timeline.revert();
      playInSteps(timeline, 300);
      assert.equal(begins, 2, back);
    } finally { timeline.cancel(); }
  }
});

for (const refreshed of ['timeline', 'child']) test(`Stops the updates of a child at its end when the ${refreshed} refreshes on each of them`, () => {
  const target = { x: 0 };
  let updates = 0;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 200, onUpdate: self => { updates++; (refreshed === 'child' ? self : timeline).refresh(); } }, 0)
    .add(target, { x: 200, duration: 200 }, 600);
  try {
    for (const time of [100, 200, 300]) timeline.seek(time);
    const updatesAtRest = updates;
    timeline.seek(400);
    timeline.seek(500);
    assert.equal(updates, updatesAtRest);
  } finally { timeline.cancel(); }
});

test('Composes the timeline again after refresh on one of its children', () => {
  const target = { x: 0 };
  const box = { end: 100 };
  let first;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: () => box.end, duration: 1000, onBegin: self => first = self }, 0)
    .add(target, { x: 200, duration: 500 }, 500);
  try {
    timeline.seek(100);
    box.end = 300;
    first.refresh();
    assert.deepEqual([500, 750].map(time => (timeline.seek(time), target.x)), [155, 177.5]);
  } finally { timeline.cancel(); }
});

test('Keeps a newer animation when a child of its timeline stretches', () => {
  const target = { x: 0 };
  const other = { z: 0 };
  let child;
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
    .add(target, { x: 100, duration: 1000 }, 0)
    .add(target, { x: 200, duration: 1000 }, 500)
    .add(other, { z: 10, duration: 1000, onBegin: self => child = self }, 0);
  timeline.seek(200).resume();
  const animation = animate(target, { x: -500, duration: 2000, ease: 'linear' });
  try {
    child.stretch(500);
    assert.equal(animation.cancelled, false);
    animation.seek(1000);
    assert.equal(target.x, -240);
  } finally { timeline.cancel(); animation.cancel(); }
});

test('Runs no loop callback when a looped animation alternates or plays forward inside an iteration', () => {
  let loops = 0;
  const animation = animate({ x: 0 }, { x: 100, duration: 1000, loop: 1, autoplay: false, onLoop: () => loops++ });
  const reversed = animate({ x: 0 }, { x: 100, duration: 1000, loop: 1, reversed: true, autoplay: false, onLoop: () => loops++ });
  try {
    animation.seek(650);
    reversed.seek(650);
    animation.alternate().pause();
    reversed.play().pause();
    assert.equal(loops, 0);
  } finally { animation.cancel(); reversed.cancel(); }
});
