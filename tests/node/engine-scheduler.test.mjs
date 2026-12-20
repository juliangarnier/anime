import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Control the host clock and callbacks so the real scheduler can run without wall clock delays.
let time = 1000000;
let requestId = 0;
const pending = new Map();
const delays = [];
const original = { now: performance.now, setTimeout, clearTimeout };
performance.now = () => time;
globalThis.setTimeout = (callback, delay) => { pending.set(++requestId, callback); delays.push(delay); return requestId; };
globalThis.clearTimeout = id => pending.delete(id);
let animate, createAnimatable, createTimeline, createTimer, engine;
try {
  ({ animate, createAnimatable, createTimeline, createTimer, engine } = await import(pathToFileURL(resolve(process.env.ANIME_TEST_SRC || 'src', 'index.js'))));
} finally {
  performance.now = original.now;
  globalThis.setTimeout = original.setTimeout;
  globalThis.clearTimeout = original.clearTimeout;
}
const pausedAtLoad = engine.paused;

function frame(elapsed) {
  time += elapsed;
  const callbacks = [...pending.values()];
  pending.clear();
  callbacks.forEach(callback => callback());
}

afterEach(() => {
  engine.pause().paused = false;
  for (let child = engine._head; child; child = child._next) child.cancel();
  time += 1000;
  engine.update();
  engine.useDefaultMainLoop = true;
  pending.clear();
});

test('Renders each supplied time and completes once', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const values = [];
  let completions = 0;
  const animation = animate(target, { x: 100, duration: 100, ease: 'linear',
    onRender: () => values.push(target.x), onComplete: () => completions++ });
  assert.equal(pending.size, 0, 'the engine does not schedule a default loop');
  // Use _startTime so the first host frame offset does not shift the expected values.
  for (let i = 1; i <= 4; i++) { time = animation._startTime + i * 25; engine.update(); }
  assert.deepEqual(values, [25, 50, 75, 100]);
  assert.equal(animation.currentTime, 100);
  assert.equal(animation.completed, true);
  assert.equal(completions, 1);
  time += 25;
  engine.update();
  assert.deepEqual(values, [25, 50, 75, 100]);
  assert.equal(completions, 1);
});

test('Continues from its scaled time after a stretch during playback', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 1000, ease: 'linear' });
  time = animation._startTime + 600;
  engine.update();
  assert.equal(target.x, 60);
  animation.stretch(2000);
  time += 40;
  engine.update();
  // 600 of 1000 scales to 1200 of 2000, 40 ms later is 1240.
  assert.equal(target.x, 62);
});

test('Continues from its scaled time after a stretch during playback at a speed of 2', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 1000, ease: 'linear', playbackRate: 2 });
  time = animation._startTime + 300;
  engine.update();
  assert.equal(target.x, 60);
  animation.stretch(2000);
  time += 20;
  engine.update();
  // 600 of 1000 scales to 1200 of 2000, 20 ms later at a speed of 2 is 1240.
  assert.equal(target.x, 62);
});

test('Continues from its scaled time after a stretch during playback at an engine speed of .5', () => {
  engine.useDefaultMainLoop = false;
  engine.speed = .5;
  try {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 1000, ease: 'linear' });
    time = animation._startTime + 1200;
    engine.update();
    assert.equal(target.x, 60);
    animation.stretch(2000);
    time += 80;
    engine.update();
    // 600 of 1000 scales to 1200 of 2000, 80 ms later at an engine speed of .5 is 1240.
    assert.equal(target.x, 62);
  } finally {
    engine.speed = 1;
  }
});

test('Resumes an animation from its time at an engine speed of .5', () => {
  engine.useDefaultMainLoop = false;
  engine.speed = .5;
  try {
    const animation = animate({ x: 0 }, { x: 100, duration: 10000, ease: 'linear' });
    time = animation._startTime + 400;
    engine.update();
    const currentTime = animation._currentTime;
    animation.pause().resume();
    time += 20;
    engine.update();
    // The 20 ms and the 12 ms head start of the resume at half speed.
    assert.equal(Math.round((animation._currentTime - currentTime) * 1e6) / 1e6, 16);
  } finally {
    engine.speed = 1;
  }
});

test('Ticks once when the engine updates twice in the millisecond of a late frame', () => {
  engine.useDefaultMainLoop = false;
  engine._lastTickTime = time;
  let updates = 0;
  let timerUpdates = 0;
  animate({ x: 0 }, { x: 100, duration: 1000, onUpdate: () => updates++ });
  createTimer({ frameRate: 30, onUpdate: () => timerUpdates++ });
  // 66 ms is 3.5 ms past a frame of the engine and 32.67 ms past a frame of the timer, both within the tolerance of the next frame.
  time += 66;
  engine.update();
  engine.update();
  assert.equal(updates, 1);
  assert.equal(timerUpdates, 1);
  assert.equal(engine.deltaTime, 66);
});

test('Measures the timer deltaTime of the current frame', () => {
  engine.useDefaultMainLoop = false;
  const deltaTimes = [];
  const timer = createTimer({ duration: 1000, onUpdate: self => deltaTimes.push(self.deltaTime) });
  // Use _startTime so the first host frame offset does not shift the expected values.
  for (const elapsed of [20, 40, 140, 160, 260]) { time = timer._startTime + elapsed; engine.update(); }
  assert.deepEqual(deltaTimes, [20, 20, 100, 20, 100]);
});

test('Measures the deltaTime of a timer with a frameRate from its previous update', () => {
  engine.useDefaultMainLoop = false;
  const updateTimes = [];
  const deltaTimes = [];
  createTimer({ duration: 10000, frameRate: 30, onUpdate: self => { updateTimes.push(time); deltaTimes.push(self.deltaTime); } });
  // A frame rate of 30 updates on every second frame of 16 ms, and on each frame of 33 ms or longer.
  for (const elapsed of [16, 16, 16, 16, 20, 16, 100, 33, 33]) { time += elapsed; engine.update(); }
  const intervals = updateTimes.slice(1).map((updateTime, i) => updateTime - updateTimes[i]);
  assert.ok(intervals.includes(32), `intervals=${intervals}`);
  assert.deepEqual(deltaTimes.slice(1), intervals);
});

test('Measures the deltaTime of a timeline child from the previous update of its timeline with a frameRate', () => {
  engine.useDefaultMainLoop = false;
  const deltaTimes = [];
  createTimeline({ frameRate: 30 }).add({ x: 0 }, { x: 100, duration: 10000, onUpdate: self => deltaTimes.push(self.deltaTime) });
  for (let i = 0; i < 7; i++) { time += 16; engine.update(); }
  assert.deepEqual(deltaTimes.slice(1), [32, 32]);
});

test('Keeps the deltaTime of a timeline child negative on the way back of an alternate timeline with a frameRate', () => {
  engine.useDefaultMainLoop = false;
  const deltaTimes = [];
  createTimeline({ frameRate: 30, loop: 1, alternate: true }).add({ x: 0 }, { x: 100, duration: 96, ease: 'linear', onUpdate: self => deltaTimes.push(self.deltaTime) });
  for (let i = 0; i < 14; i++) { time += 16; engine.update(); }
  // The first update counts the 12 ms head start of the start, the turn at 96 ms splits one step of 32 ms into 20 and -12.
  assert.deepEqual(deltaTimes, [44, 32, 20, -12, -32, -32, -20]);
});

test('Measures the first deltaTime of a delayed child with a frameRate from the last frame of its delay', () => {
  engine.useDefaultMainLoop = false;
  const updates = [];
  createTimeline({ frameRate: 10 }).add({ x: 0 }, { x: 100, duration: 1000, delay: 40, onUpdate: self => updates.push([self.currentTime, self.deltaTime]) });
  for (let i = 0; i < 12; i++) { time += 16; engine.update(); }
  // The frame rate skips frames of the delay too, the first update counts one of them at most, like a child without a frameRate.
  const [currentTime, deltaTime] = updates[0];
  assert.ok(deltaTime > currentTime && deltaTime <= currentTime + 16, `updates=${updates}`);
});

test('Measures the deltaTime of a child that plays again from the frames after its start', () => {
  engine.useDefaultMainLoop = false;
  const updates = [];
  createTimeline({ frameRate: 15, loop: 2, alternate: true }).add({ x: 0 }, { x: 100, duration: 96, ease: 'linear', onUpdate: self => updates.push([self.currentTime, self.deltaTime]) }, 108);
  for (let i = 0; i < 60; i++) { time += 16; engine.update(); }
  // The frame rate skips the last frames of the child on the way back, the third iteration does not count them.
  const [currentTime, deltaTime] = updates[updates.findLastIndex(([, delta]) => delta < 0) + 1];
  assert.equal(deltaTime, currentTime);
});

for (const [name, create] of [
  ['timer', onUpdate => createTimer({ duration: 10000, frameRate: 30, onUpdate })],
  ['timeline child', onUpdate => createTimeline({ frameRate: 30 }).add({ x: 0 }, { x: 100, duration: 10000, onUpdate })],
]) {
  test(`Measures the deltaTime of a ${name} from its previous update over a seek on a frame that its frameRate skips`, () => {
    engine.useDefaultMainLoop = false;
    const updates = [];
    const tickable = create(self => updates.push([self.currentTime, self.deltaTime]));
    for (let i = 0; i < 20 && !(updates.length > 1 && tickable.currentTime > updates.at(-1)[0]); i++) { time += 16; engine.update(); }
    const skippedTime = tickable.currentTime - updates.at(-1)[0];
    const seekIndex = updates.length;
    tickable.pause().seek(1000).resume();
    for (let i = 0; i < 6; i++) { time += 16; engine.update(); }
    const deltaTimes = updates.slice(seekIndex).map(([currentTime, deltaTime], i) => [deltaTime, currentTime - updates[seekIndex + i - 1][0]]);
    assert.ok(skippedTime > 0 && deltaTimes.length > 2, `skippedTime=${skippedTime} updates=${updates}`);
    for (const [deltaTime, interval] of deltaTimes) assert.equal(deltaTime, interval);
  });
}

test('Reads the deltaTime of a new animation during the delay after a restart', () => {
  engine.useDefaultMainLoop = false;
  const deltaTimes = [];
  const animation = animate({ x: 0 }, { x: 1000, duration: 1000, delay: 100 });
  const newDeltaTime = animation.deltaTime;
  // Use _startTime so the first host frame offset does not shift the expected values.
  for (const elapsed of [216, 232]) { time = animation._startTime + elapsed; engine.update(); }
  assert.deepEqual([animation.currentTime, animation.deltaTime], [232, 16]);
  animation.restart();
  for (let i = 0; i < 5; i++) { deltaTimes.push(animation.deltaTime); time += 16; engine.update(); }
  assert.ok(animation.currentTime < 0, `currentTime=${animation.currentTime}`);
  assert.deepEqual(deltaTimes, [newDeltaTime, newDeltaTime, newDeltaTime, newDeltaTime, newDeltaTime]);
});

test('Counts the frames that the frameRate skipped once when onBeforeUpdate seeks', () => {
  engine.useDefaultMainLoop = false;
  const deltaTimes = [];
  let hasSeeked = false;
  createTimer({
    duration: 10000,
    frameRate: 30,
    onBeforeUpdate: self => {
      if (deltaTimes.length !== 2 || hasSeeked) return;
      hasSeeked = true;
      // The seek renders the current time again, so it measures no time.
      self.seek(self.currentTime);
    },
    onUpdate: self => deltaTimes.push(self.deltaTime),
  });
  for (let i = 0; i < 7; i++) { time += 16; engine.update(); }
  assert.deepEqual(deltaTimes.slice(2, 4), [0, 0]);
});

test('Measures the first deltaTime after a revert on a frame that the frameRate skips from the start', () => {
  engine.useDefaultMainLoop = false;
  const updates = [];
  const timer = createTimer({ duration: 10000, frameRate: 30, onUpdate: self => updates.push([self.currentTime, self.deltaTime]) });
  for (let i = 0; i < 20 && !(updates.length > 1 && timer.currentTime > updates.at(-1)[0]); i++) { time += 16; engine.update(); }
  const revertIndex = updates.length;
  timer.revert().resume();
  for (let i = 0; i < 4; i++) { time += 16; engine.update(); }
  const [currentTime, deltaTime] = updates[revertIndex];
  assert.equal(deltaTime, currentTime);
});

test('Measures the deltaTime from the previous update after a frameRate change on a frame that the old one skips', () => {
  engine.useDefaultMainLoop = false;
  const updates = [];
  const timer = createTimer({ duration: 10000, frameRate: 30, onUpdate: self => updates.push([self.currentTime, self.deltaTime]) });
  for (let i = 0; i < 20 && !(updates.length > 1 && timer.currentTime > updates.at(-1)[0]); i++) { time += 16; engine.update(); }
  const changeIndex = updates.length;
  timer.fps = 240;
  for (let i = 0; i < 3; i++) { time += 16; engine.update(); }
  timer.fps = 30;
  for (let i = 0; i < 5; i++) { time += 16; engine.update(); }
  assert.deepEqual(updates.slice(changeIndex).map(([, deltaTime]) => deltaTime), [32, 16, 16, 16, 32, 32]);
});

test('Renders the endpoint after a late host frame', () => {
  const target = { x: 0 };
  const values = [];
  let completions = 0;
  const animation = animate(target, { x: 100, duration: 50, ease: 'linear',
    onRender: () => values.push(target.x), onComplete: () => completions++ });
  frame(55);
  assert.deepEqual(values, [100]);
  assert.equal(animation.currentTime, 50);
  assert.equal(animation.completed, true);
  assert.equal(completions, 1);
});

test('Renders on the first host frame after the engine wakes, even in the same millisecond', () => {
  const target = { x: 0 };
  const values = [];
  animate(target, { x: 100, duration: 100, ease: 'linear', onRender: () => values.push(target.x) });
  // A scroll or input event can wake the engine right before the frame callbacks run.
  frame(0);
  assert.equal(values.length, 1);
});

test('Waits a full frame of a capped engine fps after the first frame of a wake', () => {
  const fps = engine.fps;
  engine.fps = 30;
  const intervals = [];
  try {
    // Wake the engine at each point of the frame slot of its last tick
    for (let shift = 0; shift < 34; shift += 2) {
      time += 1000 + shift;
      const renders = [];
      const animation = animate({ x: 0 }, { x: 100, duration: 1000, onRender: () => renders.push(time) });
      for (let i = 0; i < 3; i++) frame(i ? 17 : 0);
      animation.cancel();
      while (pending.size) frame(16);
      intervals.push(renders[1] - renders[0]);
    }
  } finally {
    engine.fps = fps;
  }
  assert.ok(intervals.every(interval => interval >= 1000 / 30), `intervals=${intervals}`);
});

test('Measures one frame in engine deltaTime on the first frame after a wake', () => {
  animate({ x: 0 }, { x: 100, duration: 50 });
  for (let i = 0; i < 6; i++) frame(16);
  time += 2000;
  const deltaTimes = [];
  animate({ x: 0 }, { x: 100, duration: 50, onUpdate: () => deltaTimes.push(engine.deltaTime) });
  frame(1);
  assert.deepEqual(deltaTimes, [16]);
});

test('Applies a duration 0 animation after its delay and completes it once', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  let completions = 0;
  animate(target, { x: 100, duration: 0, delay: 200, onComplete: () => completions++ });
  time += 100;
  engine.update();
  assert.deepEqual([target.x, completions], [0, 0]);
  for (let i = 0; i < 10; i++) { time += 16; engine.update(); }
  assert.deepEqual([target.x, completions], [100, 1]);
});

test('Returns the engine from pause and resume when they have nothing to do', () => {
  assert.equal(engine.pause(), engine);
  assert.equal(engine.pause().resume().resume(), engine);
});

test('Excludes paused time after the engine resumes', () => {
  const target = { x: 0 };
  const values = [];
  let completions = 0;
  const animation = animate(target, { x: 100, duration: 100, ease: 'linear',
    onRender: () => values.push(target.x), onComplete: () => completions++ });
  frame(animation._startTime + 25 - time);
  assert.deepEqual(values, [25]);
  engine.pause();
  assert.equal(pending.size, 0, 'pause cancels the host callback');
  frame(500);
  assert.equal(animation.currentTime, 25);
  assert.equal(animation.completed, false);
  assert.deepEqual(values, [25]);
  assert.equal(completions, 0);
  engine.resume();
  assert.equal(pending.size, 1, 'resume requests a host callback');
  frame(25);
  assert.deepEqual(values, [25, 50]);
  frame(50);
  assert.deepEqual(values, [25, 50, 100]);
  assert.equal(animation.currentTime, 100);
  assert.equal(animation.completed, true);
  assert.equal(completions, 1);
});

test('Reads engine.paused as false before the first engine.pause()', () => {
  assert.equal(pausedAtLoad, false);
});

test('Reads engine.paused as true from engine.pause() to engine.resume() with no animation in play', () => {
  const target = { x: 0 };
  assert.equal(engine.pause().paused, true);
  animate(target, { x: 100, duration: 100, ease: 'linear' });
  frame(50);
  assert.deepEqual([engine.paused, target.x], [true, 0]);
  assert.equal(engine.resume().paused, false);
  frame(50);
  assert.equal(target.x, 50);
});

test('Holds an animation created during an engine pause at its beginning until engine.resume()', () => {
  const a = { x: 0 };
  const b = { x: 0 };
  const animation = animate(a, { x: 1000, duration: 1000, ease: 'linear' });
  frame(animation._startTime + 214 - time);
  engine.pause();
  time += 500;
  animate(b, { x: 1000, duration: 1000, ease: 'linear' });
  assert.equal(pending.size, 0, 'a new animation does not request a host callback');
  frame(100);
  assert.deepEqual([a.x, b.x], [214, 0]);
  engine.resume();
  frame(100);
  assert.deepEqual([a.x, b.x], [314, 100]);
});

test('Starts an animation at its beginning when engine.resume() comes before its late first frame', () => {
  const target = { x: 0 };
  animate(target, { x: 1000, duration: 1000, ease: 'linear' });
  // A document loaded hidden runs no frame, then resumes the engine when it shows.
  time += 500;
  engine.resume();
  frame(100);
  assert.equal(target.x, 100);
});

test('Writes the end value of an animation with a negative delay longer than its duration when it is revived', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 100, delay: -150, ease: 'linear' });
  animation.cancel();
  target.x = 0;
  animation.cancelled = false;
  frame(16);
  assert.equal(target.x, 100);
});

test('Plays back an animation with a negative delay longer than its duration when it is reversed', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 100, duration: 1000, delay: -1500, ease: 'linear', autoplay: false });
  animation.reverse();
  frame(100);
  // Move back from the end of the reversed animation, not from the time that the delay skips past it.
  // The 100 ms and the 12 ms head start of the start, back from the end of 1000 ms.
  assert.equal(target.x, 88.8);
});

test('Plays a set before a later set of the same property after a revert', () => {
  engine.useDefaultMainLoop = false;
  const target = { z: 0 };
  const timeline = createTimeline({ autoplay: false })
    .set(target, { z: 1 }, 0)
    .set(target, { z: 2 }, 1000)
    .add({ x: 0 }, { x: 1, duration: 1000 }, 0);
  timeline.seek(600);
  timeline.revert();
  assert.equal(target.z, 0);
  timeline.play();
  for (let i = 0; i < 12; i++) { time += 50; engine.update(); }
  assert.equal(target.z, 1);
});

test('Plays a completed animation back from its end on reverse after a late last frame', () => {
  engine.useDefaultMainLoop = false;
  const values = [100, 108].map(lastFrame => {
    const target = { x: 0 };
    const animation = animate(target, { x: 100, duration: 100, ease: 'linear' });
    time = animation._startTime + lastFrame;
    engine.update();
    animation.reverse();
    time += 17;
    engine.update();
    return target.x;
  });
  // A last frame 8 ms past the end held the end value for those 8 ms.
  assert.equal(values[1], values[0]);
});

test('Holds a replaced value during the delay of its replacement and starts the replacement from it', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const first = animate(target, { x: 100, duration: 1000, ease: 'linear' });
  time = first._startTime + 300;
  engine.update();
  assert.equal(target.x, 30);
  const second = animate(target, { x: 0, duration: 500, delay: 300, ease: 'linear' });
  time = first._startTime + 500;
  engine.update();
  assert.equal(target.x, 30);
  time = first._startTime + 850;
  engine.update();
  // The second animation is at 262 of its 500 ms, the 550 ms since its start and its 12 ms head start without its delay.
  assert.equal(target.x, 14.28);
  assert.equal(first.paused, true);
  assert.equal(second.completed, false);
});

test('Renders an animation with a frameRate of 30 on every second frame of 16 ms', () => {
  engine.useDefaultMainLoop = false;
  const rendered = [];
  let index = 0;
  animate({ x: 0 }, { x: 100, duration: 1000, frameRate: 30, onUpdate: () => rendered.push(index) });
  for (index = 0; index < 12; index++) { time += 16; engine.update(); }
  assert.deepEqual(rendered, [1, 3, 5, 7, 9, 11]);
});

test('Writes the start value of a child that passes its start on a frame that the frameRate skips', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0, z: 0 };
  createTimeline({ frameRate: 15, loop: 1, alternate: true })
    .add(target, { x: [10, 100], duration: 100, ease: 'linear' }, 100)
    .set(target, { z: 5 }, 150);
  for (let i = 0; i < 30; i++) { time += 16; engine.update(); }
  assert.deepEqual([target.x, target.z], [10, 0]);
});

test('Runs the update callbacks of a child on a skipped frame that writes its start value', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const calls = [];
  let index = 0;
  const log = name => () => calls.push(`${name} ${index}`);
  createTimeline({ frameRate: 15, loop: 1, alternate: true, onUpdate: log('timeline onUpdate'), onRender: log('timeline onRender') })
    .add(target, {
      x: [10, 100], duration: 100, ease: 'linear',
      onBegin: log('onBegin'), onBeforeUpdate: log('onBeforeUpdate'), onUpdate: log('onUpdate'), onRender: log('onRender'), onLoop: log('onLoop'), onComplete: log('onComplete'),
    }, 100);
  let startIndex = -1;
  for (index = 0; index < 30; index++) {
    time += 16;
    engine.update();
    // The child ends its forward pass at 100, so 10 is the start value on the way back.
    if (startIndex < 0 && index > 12 && target.x === 10) startIndex = index;
  }
  assert.ok(startIndex > 12, `x=${target.x}`);
  // The timeline skips this frame, so it calls no onUpdate.
  // The child updates like on a skipped frame that writes its end value.
  assert.deepEqual(calls.filter(call => call.endsWith(` ${startIndex}`)), ['onBeforeUpdate', 'onRender', 'onUpdate', 'timeline onRender'].map(name => `${name} ${startIndex}`));
});

test('Renders a child with a frameRate of 30 on every second frame of 16 ms in a timeline without composition', () => {
  engine.useDefaultMainLoop = false;
  const rendered = [];
  let index = 0;
  createTimeline({ composition: false }).add({ x: 0 }, { x: 100, duration: 1000, frameRate: 30, onUpdate: () => rendered.push(index) }).init();
  for (index = 0; index < 12; index++) { time += 16; engine.update(); }
  // The first frame slot of a child depends on the host clock, the step between two updates does not.
  assert.deepEqual(rendered.slice(1).map((frame, i) => frame - rendered[i]), [2, 2, 2, 2, 2]);
});

test('Plays an animation again from its start on resume after a revert', () => {
  engine.useDefaultMainLoop = false;
  const target = { y: 0 };
  const log = [];
  const animation = animate(target, { y: 200, duration: 1000, ease: 'linear',
    onBegin: () => log.push('begin'), onComplete: () => log.push('complete') });
  time = animation._startTime + 400;
  engine.update();
  assert.equal(target.y, 80);
  animation.revert();
  assert.equal(target.y, 0);
  animation.resume();
  time += 16;
  engine.update();
  // The 16 ms and the 12 ms head start of the resume, of 1000 ms.
  assert.equal(Math.round(target.y * 1e6) / 1e6, 5.6);
  assert.deepEqual(log, ['begin', 'begin']);
  for (let i = 0; i < 70; i++) { time += 16; engine.update(); }
  assert.equal(target.y, 200);
  assert.deepEqual(log, ['begin', 'begin', 'complete']);
});

test('Plays a completed animation again on restart and calls onBegin and onComplete again', () => {
  engine.useDefaultMainLoop = false;
  const target = { y: 0 };
  const log = [];
  const animation = animate(target, { y: 200, duration: 300, ease: 'linear',
    onBegin: () => log.push('begin'), onComplete: () => log.push('complete') });
  time = animation._startTime + 400;
  engine.update();
  assert.deepEqual([target.y, animation.completed], [200, true]);
  animation.restart();
  assert.equal(target.y, 0);
  time += 150;
  engine.update();
  // The 150 ms and the 12 ms head start of the restart, of 300 ms.
  assert.equal(target.y, 108);
  time += 200;
  engine.update();
  assert.equal(target.y, 200);
  assert.deepEqual(log, ['begin', 'complete', 'begin', 'complete']);
});

test('Keeps the end value of a completed animation on play without calling onBegin or onComplete', () => {
  engine.useDefaultMainLoop = false;
  const target = { y: 0 };
  const log = [];
  const animation = animate(target, { y: 200, duration: 300, ease: 'linear',
    onBegin: () => log.push('begin'), onComplete: () => log.push('complete') });
  time = animation._startTime + 400;
  engine.update();
  animation.play();
  for (let i = 0; i < 10; i++) { time += 16; engine.update(); }
  assert.equal(target.y, 200);
  assert.equal(animation.completed, true);
  assert.deepEqual(log, ['begin', 'complete']);
});

test('Plays the earlier child first after a revert of a timeline without composition', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false, defaults: { ease: 'linear', composition: 'none' } })
    .add(target, { x: 100, duration: 100 }, 0)
    .add(target, { x: [49, 20], duration: 100 }, 200);
  timeline.seek(300);
  timeline.revert();
  timeline.play();
  const values = [];
  for (let i = 0; i < 2; i++) { time += 16.67; engine.update(); values.push(Math.round(target.x * 100) / 100); }
  // The 12 ms head start of the start and one frame of 16.67 ms, then one more frame.
  assert.deepEqual(values, [28.67, 45.34]);
  timeline.cancel();
});

test('Renders at the time given to engine.update()', () => {
  engine.useDefaultMainLoop = false;
  const target = { x: 0 };
  const animation = animate(target, { x: 1000, duration: 1000, ease: 'linear' });
  // The host clock reads later than the frame, as in a requestAnimationFrame callback that runs after other work.
  time = animation._startTime + 500;
  engine.update(animation._startTime + 100);
  assert.equal(target.x, 100);
});

test('Renders at the timestamp of the frame callback, not at the time the callback runs', () => {
  const target = { x: 0 };
  animate(target, { x: 1000, duration: 1000, ease: 'linear' });
  frame(16);
  const previousX = target.x;
  // The next frame starts 16 ms later and its callback runs 5 ms after that.
  const timestamp = time + 16;
  time += 21;
  const callbacks = [...pending.values()];
  pending.clear();
  callbacks.forEach(callback => callback(timestamp));
  assert.equal(target.x - previousX, 16);
});

// Run the pending loop callbacks at a frame timestamp, lag ms before the host clock reads it.
function frameAt(timestamp, lag = 0) {
  time = timestamp + lag;
  const callbacks = [...pending.values()];
  pending.clear();
  callbacks.forEach(callback => callback(timestamp));
}

test('Updates on the frame of an animation created right before engine.update()', () => {
  engine.useDefaultMainLoop = false;
  let updates = 0;
  animate({ x: 0 }, { x: 100, duration: 1000, onUpdate: () => updates++ });
  time += 16;
  engine.update();
  time += 16;
  animate({ y: 0 }, { y: 100, duration: 1000 });
  engine.update();
  assert.equal(updates, 2);
});

test('Renders a timeline child with a frameRate at the first seek after its creation', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false }).add(target, { x: 1000, duration: 1000, ease: 'linear', frameRate: 10 });
  timeline.seek(100);
  assert.equal(target.x, 100);
});

test('Renders a timeline child with a frameRate at each seek', () => {
  const target = { x: 0 };
  const timeline = createTimeline({ autoplay: false }).add(target, { x: 1000, duration: 1000, ease: 'linear', frameRate: 10 });
  const inner = { x: 0 };
  const outer = createTimeline({ autoplay: false }).sync(createTimeline({ autoplay: false }).add(inner, { x: 1000, duration: 1000, ease: 'linear', frameRate: 10 }));
  for (const seekTime of [100, 500, 700]) {
    time += 5;
    timeline.seek(seekTime);
    outer.seek(seekTime);
    assert.deepEqual([target.x, inner.x], [seekTime, seekTime]);
  }
});

test('Limits a timeline child with a frameRate at the frame timestamps', () => {
  const updateTimes = [];
  let timestamp = time;
  createTimeline().add({ x: 0 }, { x: 100, duration: 10000, frameRate: 30, onUpdate: () => updateTimes.push(timestamp) });
  // The frames stay 16 ms apart, the callbacks of some run 13 ms after their timestamp.
  for (let i = 0; i < 24; i++) frameAt(timestamp += 16, i % 4 === 1 || i % 7 === 3 ? 13 : 0);
  // The first interval depends on the frame slot that the first frame falls in.
  // 30 fps on frames 16 ms apart takes every second frame and a third one once in about 12 updates.
  const intervals = updateTimes.slice(2).map((updateTime, i) => updateTime - updateTimes[i + 1]);
  assert.ok(intervals.length > 9 && intervals.every(interval => interval === 32 || interval === 48), `intervals=${intervals}`);
  assert.ok(intervals.filter(interval => interval === 48).length <= 1, `intervals=${intervals}`);
});

test('Limits a child of a synced timeline with a frameRate like a child added directly', () => {
  const intervals = [false, true].map(synced => {
    const updateTimes = [];
    let timestamp = time;
    const timeline = createTimeline({ autoplay: !synced }).add({ x: 0 }, { x: 100, duration: 10000, frameRate: 30, onUpdate: () => updateTimes.push(timestamp) });
    const root = synced ? createTimeline().sync(timeline) : timeline;
    // The frames stay 16 ms apart, the callbacks of some run 13 ms after their timestamp.
    for (let i = 0; i < 24; i++) frameAt(timestamp += 16, i % 4 === 1 || i % 7 === 3 ? 13 : 0);
    root.cancel();
    frameAt(timestamp += 1000);
    return updateTimes.slice(2).map((updateTime, i) => updateTime - updateTimes[i + 1]);
  });
  assert.ok(intervals[0].length > 8, `intervals=${intervals[0]}`);
  assert.deepEqual(intervals[1], intervals[0]);
});

test('Keeps the time of the last frame when the speed changes between two frames', () => {
  const animation = animate({ x: 0 }, { x: 100, duration: 10000, ease: 'linear' });
  frame(16);
  frame(16);
  const currentTime = animation._currentTime;
  // An event listener changes the speed in the middle of the 16 ms between two frames.
  time += 8;
  animation.speed = 2;
  frame(8);
  assert.equal(Math.round((animation._currentTime - currentTime) * 1e6) / 1e6, 32);
});

test('Keeps the time of the last frame when the speed changes between two frames at an engine speed of .5', () => {
  engine.speed = .5;
  try {
    const animation = animate({ x: 0 }, { x: 100, duration: 10000, ease: 'linear' });
    frame(16);
    frame(16);
    const currentTime = animation._currentTime;
    time += 8;
    animation.speed = 2;
    frame(8);
    // The 16 ms since the last frame at a speed of 2 and an engine speed of .5.
    assert.equal(Math.round((animation._currentTime - currentTime) * 1e6) / 1e6, 16);
  } finally {
    engine.speed = 1;
  }
});

test('Keeps the time of the frame when a callback changes the speed after the frame timestamp', () => {
  let timestamp = time;
  let speed = 1;
  const animation = animate({ x: 0 }, { x: 100, duration: 10000, ease: 'linear', onUpdate: self => { self.speed = speed = 3 - speed; } });
  frameAt(timestamp += 16, 2);
  const currentTime = animation._currentTime;
  // The speed alternates between 2 and 1, the callbacks run 2 ms after the timestamp of their frame.
  for (let i = 0; i < 4; i++) frameAt(timestamp += 16, 2);
  assert.equal(Math.round((animation._currentTime - currentTime) * 1e6) / 1e6, 96);
});

test('Keeps the time of the last frame when the engine speed changes between two frames', () => {
  const animation = animate({ x: 0 }, { x: 100, duration: 10000, ease: 'linear' });
  frame(16);
  frame(16);
  const currentTime = animation._currentTime;
  try {
    time += 8;
    engine.speed = 2;
    frame(8);
    assert.equal(Math.round((animation._currentTime - currentTime) * 1e6) / 1e6, 32);
  } finally {
    engine.speed = 1;
  }
});

test('Keeps the time of the last frame of an animation with a speed of 2 when the engine speed changes between two frames', () => {
  const animation = animate({ x: 0 }, { x: 100, duration: 10000, ease: 'linear', playbackRate: 2 });
  frame(16);
  frame(16);
  const currentTime = animation._currentTime;
  try {
    time += 8;
    engine.speed = 2;
    frame(8);
    // The 16 ms since the last frame at the two speeds of 2.
    assert.equal(Math.round((animation._currentTime - currentTime) * 1e6) / 1e6, 64);
  } finally {
    engine.speed = 1;
  }
});

test('Holds the animations at an engine speed of 0 and plays them again after it', () => {
  const target = { x: 0 };
  const animation = animate(target, { x: 1000, duration: 1000, ease: 'linear' });
  frame(16);
  frame(16);
  const currentTime = animation._currentTime;
  try {
    engine.speed = 0;
    frame(16);
    frame(16);
    assert.equal(Math.round(target.x * 1e3) / 1e3, currentTime);
    engine.speed = 1;
    frame(16);
    assert.equal(Math.round(target.x * 1e3) / 1e3, currentTime + 16);
  } finally {
    engine.speed = 1;
  }
});

for (const speed of [0, .5, 2]) {
  test(`Keeps the animations that render after a callback at a continuous time when it sets the engine speed to ${speed}`, () => {
    const times = [];
    let completions = 0;
    let timestamp = time;
    animate({ x: 0 }, { x: 100, duration: 5000, ease: 'linear', onUpdate: () => { if (times.length === 4) engine.speed = speed; } });
    animate({ x: 0 }, { x: 100, duration: 5000, ease: 'linear', onUpdate: self => times.push(self._currentTime), onComplete: () => completions++ });
    try {
      for (let i = 0; i < 7; i++) frameAt(timestamp += 16);
      const steps = times.slice(1).map((updateTime, i) => Math.round((updateTime - times[i]) * 1e3) / 1e3);
      // Each frame moves the animation by one frame at the old speed or at the new speed, never back and never more.
      assert.ok(steps.length === 6 && steps.every(step => step === 16 || step === 16 * speed), `steps=${steps}`);
      assert.equal(completions, 0);
    } finally {
      engine.speed = 1;
    }
  });
}

test('Keeps the time of the last frame when an animation reverses between two frames', () => {
  const animation = animate({ x: 0 }, { x: 100, duration: 1000, ease: 'linear' });
  frame(16);
  frame(16);
  const iterationTime = animation._iterationTime;
  time += 8;
  animation.reverse();
  frame(8);
  assert.equal(Math.round((iterationTime - animation._iterationTime) * 1e6) / 1e6, 16);
});

test('Keeps the time of the last frame when an animation with a speed of 2 reverses between two frames', () => {
  const animation = animate({ x: 0 }, { x: 100, duration: 1000, ease: 'linear', playbackRate: 2 });
  frame(16);
  frame(16);
  const iterationTime = animation._iterationTime;
  time += 8;
  animation.reverse();
  frame(8);
  assert.equal(Math.round((iterationTime - animation._iterationTime) * 1e6) / 1e6, 32);
});

test('Keeps the time of the last frame when an animation reverses between two frames at an engine speed of .5', () => {
  engine.speed = .5;
  try {
    const animation = animate({ x: 0 }, { x: 100, duration: 1000, ease: 'linear' });
    frame(16);
    frame(16);
    const iterationTime = animation._iterationTime;
    time += 8;
    animation.reverse();
    frame(8);
    assert.equal(Math.round((iterationTime - animation._iterationTime) * 1e6) / 1e6, 8);
  } finally {
    engine.speed = 1;
  }
});

test('Keeps the time of a timeline going up when it resumes after the timestamp of the next frame', () => {
  for (const [name, resume] of [
    ['resume', timeline => timeline.pause().resume()],
    ['seek', timeline => timeline.seek(timeline.currentTime)],
    ['currentTime', timeline => { timeline.currentTime = timeline.currentTime; }],
  ]) {
    const times = [];
    let calls = 0;
    let timestamp = time;
    const timeline = createTimeline({ onUpdate: self => times.push(self._currentTime) })
      .add({ x: 0 }, { x: 100, duration: 2000, ease: 'linear' })
      .call(() => calls++, 139);
    for (let i = 0; i < 8; i++) frameAt(timestamp += 16);
    // A listener in a long task runs 30 ms after the last frame, the next frame starts 14 ms before it and its callback runs 20 ms late.
    time = timestamp + 30;
    resume(timeline);
    frameAt(timestamp += 16, 20);
    frameAt(timestamp += 16);
    assert.ok(times.every((updateTime, i) => !i || updateTime >= times[i - 1]), `${name} times=${times}`);
    assert.equal(calls, 1, name);
    timeline.cancel();
    while (pending.size) frameAt(timestamp += 16);
  }
});

test('Starts an animation again from its start on a restart after the timestamp of the next frame', () => {
  const times = [];
  let timestamp = time;
  const animation = animate({ x: 0 }, { x: 100, duration: 2000, ease: 'linear', onUpdate: self => times.push(self._currentTime) });
  for (let i = 0; i < 4; i++) frameAt(timestamp += 16);
  time = timestamp + 30;
  animation.restart();
  frameAt(timestamp += 16, 20);
  assert.equal(animation._currentTime, 0);
  frameAt(timestamp += 16);
  assert.equal(animation._currentTime, 16);
});

test('Starts an animation at its start after work that blocks a running loop', () => {
  let timestamp = time;
  animate({ y: 0 }, { y: 1, duration: 100000 });
  for (let i = 0; i < 4; i++) frameAt(timestamp += 16);
  // A listener works for 300 ms, then starts an animation 4 ms before the next frame.
  time = timestamp + 300;
  const target = { x: 0 };
  animate(target, { x: 500, duration: 500, ease: 'linear' });
  frameAt(timestamp += 304);
  // The 4 ms before the frame and the 12 ms head start of the start.
  assert.equal(target.x, 16);
});

test('Keeps the time of a timeline going up when it resumes after the timestamp given to the next engine.update()', () => {
  engine.useDefaultMainLoop = false;
  const times = [];
  let calls = 0;
  const timeline = createTimeline({ onUpdate: self => times.push(self._currentTime) })
    .add({ x: 0 }, { x: 100, duration: 2000, ease: 'linear' })
    .call(() => calls++, 139);
  let timestamp = timeline._startTime + 12;
  for (let i = 0; i < 8; i++) { time = timestamp += 16; engine.update(timestamp); }
  // A listener runs 30 ms after the last frame, the next frame starts 14 ms before it and its callback runs 20 ms late.
  time = timestamp + 30;
  timeline.pause().resume();
  time = (timestamp += 16) + 20;
  engine.update(timestamp);
  time = timestamp += 32;
  engine.update(timestamp);
  assert.ok(times.every((updateTime, i) => !i || updateTime >= times[i - 1]), `times=${times}`);
  assert.equal(calls, 1);
});

test('Keeps the steps of an animation even on a frame where another timer starts 15 ms after the frame timestamp', () => {
  const times = [];
  let timestamp = time;
  animate({ x: 0 }, { x: 100, duration: 100000, ease: 'linear', onUpdate: self => times.push(self._currentTime) });
  const timer = createTimer({ duration: 100000 });
  for (let i = 0; i < 3; i++) frameAt(timestamp += 16);
  for (let i = 0; i < 3; i++) {
    // A listener of the frame runs after the frame timestamp and before the frame callback.
    time = (timestamp += 16) + 15;
    timer.restart();
    frameAt(timestamp, 15);
  }
  frameAt(timestamp += 16);
  assert.deepEqual(times.slice(1).map((updateTime, i) => updateTime - times[i]), [16, 16, 16, 16, 16, 16]);
});

test('Measures one frame in engine deltaTime on a wake frame with a timestamp earlier than the wake', () => {
  animate({ x: 0 }, { x: 100, duration: 50 });
  for (let i = 0; i < 6; i++) frame(16);
  time += 2000;
  const deltaTimes = [];
  animate({ x: 0 }, { x: 100, duration: 50, onUpdate: () => deltaTimes.push(engine.deltaTime) });
  frameAt(time - 3, 3);
  assert.deepEqual(deltaTimes, [16]);
});

test('Holds the timers on a first frame with a timestamp earlier than engine.resume()', () => {
  const animation = animate({ x: 0 }, { x: 100, duration: 1000, ease: 'linear' });
  frame(16);
  frame(16);
  engine.pause();
  const currentTime = animation._currentTime;
  time += 1000;
  engine.resume();
  // The frame started 3 ms before the listener that resumed the engine.
  frameAt(time - 3, 4);
  assert.equal(animation._currentTime, currentTime);
  assert.equal(animation.backwards, false);
});

test('Holds a timer with a speed of 2 at an engine speed of .5 on a frame with a timestamp earlier than its resume', () => {
  let timestamp = time;
  engine.speed = .5;
  try {
    const timer = createTimer({ duration: 10000, playbackRate: 2 });
    for (let i = 0; i < 8; i++) frameAt(timestamp += 16);
    const currentTime = timer._currentTime;
    time = timestamp + 30;
    timer.pause().resume();
    frameAt(timestamp += 16, 20);
    assert.equal(timer._currentTime, currentTime);
    frameAt(timestamp += 16);
    assert.equal(timer._currentTime, currentTime + 16);
  } finally {
    engine.speed = 1;
  }
});

test('Holds a timer with a speed of .5 on a frame with a timestamp earlier than its resume', () => {
  let timestamp = time;
  const timer = createTimer({ duration: 10000, playbackRate: .5 });
  for (let i = 0; i < 8; i++) frameAt(timestamp += 16);
  const currentTime = timer._currentTime;
  time = timestamp + 30;
  timer.pause().resume();
  // The time of the timer as an engine time at a speed of 1 is before this frame, which then moves the timer back.
  frameAt(timestamp += 16, 20);
  assert.equal(timer._currentTime, currentTime);
  frameAt(timestamp += 16);
  assert.equal(timer._currentTime, currentTime + 8);
});

test('Plays the animations backwards at a negative engine speed', () => {
  const target = { x: 0 };
  animate(target, { x: 1000, duration: 1000, ease: 'linear' });
  for (let i = 0; i < 20; i++) frame(16);
  const x = target.x;
  try {
    engine.speed = -1;
    for (let i = 0; i < 5; i++) frame(16);
    assert.equal(target.x, x - 80);
  } finally {
    engine.speed = 1;
  }
});

// A pointer event runs at the start of a frame, before the frame callbacks, so the timestamp of that frame is earlier than the setter call.
for (const [name, isEngineRunning] of [['a sleeping engine', false], ['a running engine', true]]) {
  test(`Moves an animatable on the frame after a setter call with ${name}, when the frame timestamp is earlier than the call`, () => {
    const target = { x: 0 };
    const animatable = createAnimatable(target, { x: 500, ease: 'linear' });
    if (isEngineRunning) {
      animate({ y: 0 }, { y: 1, duration: 10000 });
      frame(16);
      frame(16);
    }
    time += 10;
    animatable.x(100);
    const callbacks = [...pending.values()];
    pending.clear();
    callbacks.forEach(callback => callback(time - 2));
    const x = target.x;
    // Revert before the cleanup, a cancel of the last animation of an animatable completes its callbacks and wakes the engine.
    animatable.revert();
    assert.ok(x > 0, `x=${x}`);
  });
}

test('Updates at the new frameRate after the first update at that rate, at any frame of the change', () => {
  engine.useDefaultMainLoop = false;
  for (let changeFrame = 4; changeFrame < 20; changeFrame++) {
    const updateTimes = [];
    const timer = createTimer({ duration: 10000, onUpdate: () => updateTimes.push(time) });
    let changeTime = 0;
    for (let i = 0; i < 40; i++) {
      if (i === changeFrame) {
        timer.fps = 30;
        changeTime = time;
      }
      time += 16;
      engine.update();
    }
    const times = updateTimes.filter(updateTime => updateTime > changeTime);
    const intervals = times.slice(1).map((updateTime, i) => updateTime - times[i]);
    // Each update takes the second frame of 16 ms after the last one, or the third when the second is too early for the slot of 33.33 ms.
    assert.ok(intervals.every(interval => interval === 32 || interval === 48), `changeFrame=${changeFrame} intervals=${intervals}`);
    timer.cancel();
  }
});

test('Shortens one interval at most after a late frame', () => {
  engine.useDefaultMainLoop = false;
  // 60 fps on a 120 Hz display with one 31 ms frame, 30 fps on a 60 Hz display with one 62 ms frame.
  // Each late frame is more than 1.5 ms from the times where the frame slots start again, so no floating point equality decides.
  for (const [hz, frameRate, lateFrame] of [[120, 60, 31], [60, 30, 62]]) {
    // Place the late frame at each position between two updates.
    for (let lateIndex = 20; lateIndex < 28; lateIndex++) {
      const updateTimes = [];
      const animation = animate({ x: 0 }, { x: 100, duration: 100000, frameRate, onUpdate: () => updateTimes.push(time) });
      for (let i = 0; i < 60; i++) engine.update(time += i === lateIndex ? lateFrame : 1000 / hz);
      animation.cancel();
      const intervals = updateTimes.slice(1).map((updateTime, i) => updateTime - updateTimes[i]);
      assert.ok(intervals.filter(interval => interval < 1000 / frameRate - .01).length <= 1, `frameRate=${frameRate} lateIndex=${lateIndex} intervals=${intervals.map(interval => interval.toFixed(1))}`);
    }
  }
});

test('Waits one engine frame between two ticks of the main loop in Node', () => {
  animate({ x: 0 }, { x: 100, duration: 10000 });
  frame(16);
  delays.length = 0;
  frame(16);
  assert.deepEqual(delays, [1000 / engine.fps]);
});

// Renders an animation on the frames of a display and returns the gaps between its renders in display frames.
function renderGaps(hz, frameRate, seconds = 1) {
  engine.useDefaultMainLoop = false;
  const frames = [];
  let frame = 0;
  const animation = animate({ x: 0 }, { x: 100, duration: 100000, frameRate, onRender: () => frames.push(frame) });
  const startTime = time;
  for (frame = 1; frame <= hz * seconds; frame++) engine.update(startTime + frame * 1000 / hz);
  time = startTime + seconds * 1000;
  animation.cancel();
  return frames.slice(1).map((f, i) => f - frames[i]);
}

test('Limits the engine to its frame rate on a faster display with even gaps', () => {
  const gaps = renderGaps(300);
  assert.ok(gaps.length >= 239 && gaps.length <= 242, `renders=${gaps.length + 1}`);
  assert.ok(gaps.every(gap => gap === 1 || gap === 2), `gaps=${[...new Set(gaps)]}`);
});

test('Renders each frame of a display that runs a little faster than the frame rate', () => {
  const gaps = renderGaps(240.24, undefined, 10);
  assert.ok(gaps.every(gap => gap === 1), `gaps=${[...new Set(gaps)]}`);
});

test('Keeps a frameRate of 144 on a 360 Hz display with frame times rounded down to 1 ms', () => {
  engine.useDefaultMainLoop = false;
  let updates = 0;
  const animation = animate({ x: 0 }, { x: 100, duration: 100000, frameRate: 144, onUpdate: () => updates++ });
  // Start half a millisecond after a whole one, so no frame time sits on the edge of the rounding.
  const startTime = Math.floor(time) + .5;
  for (let frame = 1; frame <= 3600; frame++) engine.update(time = Math.floor(startTime + frame * 1000 / 360));
  animation.cancel();
  // 10 seconds give 1440 updates within 1%, frame slots that start again at a frame a little late lose 2% or more.
  assert.ok(updates >= 1426 && updates <= 1454, `updates=${updates}`);
});

test('Limits an animation with a frameRate of 60 to 60 updates per second on a 144 Hz display', () => {
  const gaps = renderGaps(144, 60);
  assert.ok(gaps.length >= 59 && gaps.length <= 61, `renders=${gaps.length + 1}`);
  assert.ok(gaps.every(gap => gap === 2 || gap === 3), `gaps=${[...new Set(gaps)]}`);
});
