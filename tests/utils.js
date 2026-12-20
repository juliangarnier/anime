import '../node_modules/chai/chai.js';

import {
  addChild,
  removeChild,
  forEachChildren,
} from '../dist/modules/core/helpers.js';

import { engine } from '../dist/modules/index.js';

export const { expect } = /** @type {any} */(globalThis).chai;

/**
 * Runs a test without the host frames. The test calls frame(tickable, time) to run the engine frame at a time in ms after the start of the tickable, the end of its delay.
 * @param {(frame: (tickable: import('../dist/modules/index.js').Timer, time: Number) => void) => void} run
 */
export const withManualLoop = run => {
  const { paused, useDefaultMainLoop, _lastTickTime, _deltaTime } = engine;
  engine.pause();
  engine.useDefaultMainLoop = false;
  // A tickable starts at the host time and takes its first frame slot from the last frame of the engine, start both at the same time.
  engine._lastTickTime = performance.now();
  try {
    run((tickable, time) => engine.update(tickable._startTime + time));
  } finally {
    // The frames of the test are later than the host time, a tickable of the next test reads them before the first host frame.
    Object.assign(engine, { useDefaultMainLoop, _lastTickTime, _deltaTime });
    if (!paused) engine.resume();
  }
}

export const getChildAtIndex = (parent, index) => {
  let next = parent._head;
  let i = 0;
  while (next) {
    const currentNext = next._next;
    if (i === index) break;
    next = currentNext;
    i++;
  }
  return next;
}

export const getChildLength = (parent) => {
  let next = parent._head;
  let i = 0;
  while (next) {
    next = next._next;
    i++;
  }
  return i;
}

export const browserIs = {
  firefox: /firefox|fxios/i.test(navigator.userAgent) && !/seamonkey/i.test(navigator.userAgent),
}

// export const getTweenDelay = t => (t.parent._offset + t._startTime) - t._absoluteStartTime;

// export const getTweenDelay = t => {
//   return t._startTime + ((t._startTime - ((t._prev && t._prev.property === t.property) ? t._prev._startTime + t._prev._updateDuration : 0)) - t.parent._delay);
// }

// Read a keyframe delay as the gap after the previous keyframe of the same property, the first keyframe from the animation start.
export const getTweenDelay = t => {
  const prev = t._prev && t._prev.target === t.target && t._prev.property === t.property ? t._prev : null;
  return t._startTime - (prev ? prev._startTime + prev._updateDuration : 0);
}

export {
  addChild,
  removeChild,
  forEachChildren,
}
