/**
 * Anime.js - engine - CJS
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var globals = require('../core/globals.cjs');
var consts = require('../core/consts.cjs');
var helpers = require('../core/helpers.cjs');
var clock = require('../core/clock.cjs');
var render = require('../core/render.cjs');
var additive = require('../animation/additive.cjs');

/**
 * @import {
 *   DefaultsParams,
 * } from '../types/index.js'
*/

/**
 * @import {
 *   Tickable,
 * } from '../types/index.js'
*/

/** @type {(callback: (timestamp?: Number) => void, delay?: Number) => Number|NodeJS.Timeout} */
const engineTickMethod = /*#__PURE__*/ (() => consts.isBrowser ? requestAnimationFrame : setTimeout)();
const engineCancelMethod = /*#__PURE__*/ (() => consts.isBrowser ? cancelAnimationFrame : clearTimeout)();

class Engine extends clock.Clock {

  /** @param {Number} [initTime] */
  constructor(initTime) {
    super(initTime);
    this.useDefaultMainLoop = true;
    this.pauseOnDocumentHidden = true;
    /** @type {DefaultsParams} */
    this.defaults = globals.defaults;
    this.paused = false;
    /** @type {Number|NodeJS.Timeout} */
    this.reqId = 0;
    /** @type {Number} */
    this._lastTime = initTime;
    /** @type {Number} */
    this._lastStartTime = initTime;
    /** @type {Boolean} */
    this._ticking = false;
  }

  /** @param {Number} [time] A timestamp of the performance.now() clock, like the one of requestAnimationFrame */
  update(time = helpers.now()) {
    const period = time - this._currentTime;
    this._currentTime = time;
    if (this.requestTick(time, period)) {
      // Hold the timers that started from the host clock after the timestamp of this frame, so the frame does not move them back.
      if (time < this._lastStartTime) holdLateTimers(time);
      const engineDeltaTime = this._deltaTime = time - this._lastTime;
      this._lastTime = time;
      const engineFps = this._fps;
      this._ticking = true;
      let activeTickable = /** @type {Tickable} */(this._head);
      while (activeTickable) {
        const nextTickable = activeTickable._next;
        if (!activeTickable.paused) {
          render.tick(
            activeTickable,
            (time - activeTickable._startTime) * activeTickable._speed * this._speed,
            0, // !muteCallbacks
            0, // !internalRender
            activeTickable._fps < engineFps ? activeTickable.requestTick(time, engineDeltaTime) : consts.tickModes.AUTO
          );
        } else {
          helpers.removeChild(this, activeTickable);
          this._hasChildren = !!this._tail;
          activeTickable._running = false;
          if (activeTickable.completed && !activeTickable._cancelled) {
            activeTickable.cancel();
          }
        }
        activeTickable = nextTickable;
      }
      additive.additive.update();
      this._ticking = false;
    }
  }

  wake() {
    if (this.useDefaultMainLoop && !this.reqId && !this.paused) {
      // Immediately request a tick to update engine._lastTickTime and get accurate _offset calculation in timer.js
      this.requestTick(this._currentTime = helpers.now());
      this.reqId = engineTickMethod(wakeEngine);
    }
    return this;
  }

  pause() {
    this.paused = true;
    engineCancelMethod(/** @type {NodeJS.Timeout & Number} */(this.reqId));
    this.reqId = 0;
    return this;
  }

  resume() {
    this.paused = false;
    helpers.forEachChildren(this, (/** @type {Tickable} */child) => child.resetTime());
    return this.wake();
  }

  // Getter and setter for speed
  get speed() {
    return this._speed;
  }

  set speed(playbackRate) {
    // Hold the timers with minValue at a speed of 0, a division by 0 gives them a NaN time.
    const speed = +playbackRate || consts.minValue;
    const previousSpeed = this._speed;
    if (previousSpeed === speed) return;
    this._speed = speed;
    // Keep each timer at the time of its last render, like the speed setter of the timer.
    helpers.forEachChildren(this, (/** @type {Tickable} */child) => child._startTime += child._currentTime * (1 / previousSpeed - 1 / speed) / child._speed);
  }

  // Getter and setter for timeUnit
  get timeUnit() {
    return globals.globals.timeScale === 1 ? 'ms' : 's';
  }

  set timeUnit(unit) {
    const timeScale = unit === 's' ? consts.K : 1;
    if (globals.globals.timeScale !== timeScale) {
      /** @type {Number} */
      (this.defaults.duration) *= globals.globals.timeScale / timeScale;
      globals.globals.timeScale = timeScale;
    }
  }

  // Getter and setter for precision
  get precision() {
    return globals.globals.precision;
  }

  set precision(precision) {
    globals.globals.precision = precision;
  }

}

const engine = /*#__PURE__*/(() => {
  const engine = new Engine(helpers.now());
  if (consts.isBrowser) {
    globals.globalVersions.engine = engine;
    consts.doc.addEventListener('visibilitychange', () => {
      if (!engine.pauseOnDocumentHidden) return;
      consts.doc.hidden ? engine.pause() : engine.resume();
    });
  }
  return engine;
})();

/** @param {Number} time */
const holdLateTimers = time => {
  for (let child = /** @type {Tickable} */(engine._head); child; child = /** @type {Tickable} */(child._next)) {
    const timeToLastRender = child._currentTime / (child._speed * engine._speed);
    if (time < child._startTime + timeToLastRender) child._startTime = time - timeToLastRender;
  }
};

// Render at the requestAnimationFrame timestamp, the time of the display frame, so each step follows the display and not the work that runs before this callback.
/** @param {Number} [timestamp] */
const tickEngine = timestamp => {
  if (engine._head) {
    // Wait one engine frame in Node, which has no display to wait for, requestAnimationFrame ignores the delay.
    engine.reqId = engineTickMethod(tickEngine, consts.K / engine._fps);
    engine.update(timestamp);
  } else {
    engine.reqId = 0;
  }
};

// Start the frame slots with no previous tick and the delta one frame before the first frame after a wake, so that frame ticks,
// starts a new frame slot, and measures one frame instead of the time the engine slept.
/** @param {Number} [time] */
const wakeEngine = (time = helpers.now()) => {
  // Hold a frame that started before the wake at the time of the wake, its timestamp moves the resumed timers back.
  if (time < engine._currentTime) time = engine._currentTime;
  engine._lastTickTime = -Infinity;
  engine._lastTime = time - engine._deltaTime;
  tickEngine(time);
};

exports.engine = engine;
