/**
 * Anime.js - core - CJS
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var consts = require('./consts.cjs');
var globals = require('./globals.cjs');
var helpers = require('./helpers.cjs');

/**
 * @import {
 *   Tickable,
 *   Tween,
 * } from '../types/index.js'
*/

/*
 * Base class to control framerate and playback rate.
 * Inherited by Engine, Timer, Animation and Timeline.
 */
class Clock {

  /** @param {Number} [initTime] */
  constructor(initTime = 0) {
    // Start _deltaTime as negative zero so V8 stores it as a double, then reset it to zero, see the Timer constructor.
    /** @type {Number} */
    this._deltaTime = -0;
    this._deltaTime = 0;
    /** @type {Number} */
    this._currentTime = initTime;
    /** @type {Number} */
    this._lastTickTime = initTime;
    /** @type {Number} */
    this._startTime = initTime;
    // Start _skippedTime as negative zero so V8 stores it as a double, a timer then keeps its class at its first decimal time.
    /** @type {Number} */
    this._skippedTime = -0;
    this._skippedTime = 0;
    /** @type {Number} */
    this._fps = consts.maxFps;
    /** @type {Number} */
    this._speed = 1;
    /** @type {Boolean} */
    this._hasChildren = false;
    /** @type {Tickable|Tween} */
    this._head = null;
    /** @type {Tickable|Tween} */
    this._tail = null;
  }

  get deltaTime() {
    return helpers.fromMs(this._deltaTime);
  }

  get fps() {
    return this._fps;
  }

  set fps(frameRate) {
    const fr = +frameRate;
    const fps = fr < consts.minValue ? consts.minValue : fr;
    if (fps > globals.defaults.frameRate) globals.defaults.frameRate = fps;
    this._fps = fps;
  }

  get speed() {
    return this._speed;
  }

  set speed(playbackRate) {
    const pbr = +playbackRate;
    this._speed = pbr < consts.minValue ? consts.minValue : pbr;
  }

  /**
   * @param  {Number} time
   * @param  {Number} [period] The time since the previous frame of the display
   * @return {tickModes}
   */
  requestTick(time, period = consts.K / this._fps) {
    const frameDuration = consts.K / this._fps;
    const elapsed = time - this._lastTickTime;
    // Tick the frame nearest to the next slot, a frame less than half a display frame before the slot is nearer than the frame after it.
    // A display slower than the frame rate ticks each frame, a second call at the same time has no display frame and does not tick.
    const tolerance = (period < frameDuration ? period : frameDuration) * .5;
    if (elapsed + tolerance < frameDuration) return consts.tickModes.NONE;
    // Move the slots back by the time an early frame comes before its slot, up to 1% of a frame, so a display up to 1% faster than the frame rate skips no frame.
    const lead = helpers.clamp(frameDuration - elapsed, 0, frameDuration * .01);
    // Keep the slots for a frame up to 1.5 tolerances late so the noise of a frame time loses no update, a larger factor gives two short intervals after a late frame.
    const isNearSlot = elapsed < frameDuration + tolerance * 1.5;
    // Move the slots by one frame of the frame rate, so a faster display keeps the frame rate.
    // Start them at a later frame, so the stale slots of a timer that ran without a limit give no update right after it.
    this._lastTickTime = isNearSlot ? this._lastTickTime + frameDuration - lead : time;
    return consts.tickModes.AUTO;
  }

}

exports.Clock = Clock;
