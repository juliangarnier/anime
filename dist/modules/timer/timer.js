/**
 * Anime.js - timer - ESM
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

import { noop, minValue, maxValue, compositionTypes, overrideTypes, tickModes } from '../core/consts.js';
import { toMs, isFnc, isUnd, now, getTotalDuration, fromMs, clamp, min, round, addChild, forEachChildren, normalizeTime, getCompletionThen, roundTime, floor } from '../core/helpers.js';
import { scope, globals } from '../core/globals.js';
import { setValue } from '../core/values.js';
import { tick } from '../core/render.js';
import { removeTweenSiblings, composeTween } from '../animation/composition.js';
import { Clock } from '../core/clock.js';
import { engine } from '../engine/engine.js';

/**
 * @import {
 *   Callback,
 *   TimerParams,
 *   Renderable,
 *   Tween,
 * } from '../types/index.js'
*/

/**
 * @import {
 *   ScrollObserver,
 * } from '../events/scroll.js'
*/

/**
 * @import {
 *   Timeline,
 * } from '../timeline/timeline.js'
*/

/**
 * @param  {Timer} timer
 * @param  {Boolean} softReset
 * @param  {Boolean} [isPastEnd] A child of a timeline that starts reversed starts past its end
 */
const resetTimerProperties = (timer, softReset, isPastEnd = false) => {
  // Hold the clock at the end at most, the internal render wrote no value, so the next render writes the end values.
  if (softReset) timer._currentTime = min(timer._currentTime, timer._duration);
  if (isPastEnd) timer._currentTime = timer._duration;
  timer.paused = true;
  timer.began = timer.completed = isPastEnd;
  // Clear the move of the reset render, so a reset timer reads the deltaTime of a new one until its next update.
  timer._deltaTime = 0;
};

/**
 * @param  {Timer} timer
 */
const reviveTimer = timer => {
  if (!timer._cancelled) return;
  if (timer._hasChildren) {
    forEachChildren(timer, reviveTimer);
    /** @type {Timeline} */(timer).rebuildTakeovers();
  } else {
    forEachChildren(timer, (/** @type {Tween} tween */tween) => {
      // Set NaN so a revived tween writes its value at the next render.
      // Keep the time of a blend tween that rests on one of its ends, its composition sets its number.
      if (tween._composition !== compositionTypes.blend || tween._currentTime > 0 && tween._currentTime < tween._changeDuration) tween._currentTime = NaN;
      if (tween._composition === compositionTypes.blend) {
        composeTween(tween);
      } else if (tween._composition === compositionTypes.replace && !timer.parent) {
        // Leave the replace tweens of a child to its timeline, which composes them again when it is revived.
        tween._isOverridden = overrideTypes.NONE;
        tween._changeDuration = tween._updateDuration;
        composeTween(tween);
      }
    });
  }
  timer._cancelled = 0;
};

/**
 * @template {Timer} T
 * @param  {T} timer
 * @param  {Number} time
 * @param  {Boolean|Number} muteCallbacks
 * @param  {Boolean|Number} internalRender
 * @return {T}
 */
const seekTimer = (timer, time, muteCallbacks, internalRender) => {
  // Recompose the tween siblings in case the timer has been cancelled
  reviveTimer(timer);
  // If you seek a completed animation, otherwise the next play will starts at 0
  // Keep it completed on a seek that stays at or past the end, so onComplete does not run again.
  if (time < timer._duration) timer.completed = false;
  const isPaused = timer.paused;
  timer.paused = true;
  // Give a child that seeks alone the properties that it owns at this time in its timeline.
  if (timer.parent && !internalRender) /** @type {Timeline} */(timer.parent).updateTakeovers(timer._offset + (time + timer._delay) / timer._speed);
  // timer, time, muteCallbacks, internalRender, tickMode
  tick(timer, time, ~~muteCallbacks, ~~internalRender, tickModes.AUTO);
  return isPaused ? timer : timer.resume();
};

/**
 * Stretches the timer to a duration in ms, a timeline scales the position of its children itself.
 * @param  {Timer} timer
 * @param  {Number} duration
 * @return {Number|undefined} The time scale when the duration changed
 */
const stretchTimer = (timer, duration) => {
  const currentDuration = timer._duration;
  const normalizedDuration = normalizeTime(duration);
  if (currentDuration === normalizedDuration) return;
  // Scale by the duration before rounding, so a child scales its delay like its parent instead of like its rounded duration.
  const timeScale = duration / currentDuration;
  const count = timer.iterationCount;
  timer._duration = normalizedDuration;
  // Move the clock of a playing timer to its scaled time.
  timer._startTime -= timer._currentTime * (timeScale - 1) / (timer._speed * engine._speed);
  // Scale the time of the last render, so the next render compares times of the same scale.
  // Divide by the old duration first, so a time at the end gives the rounded new end exactly.
  timer._currentTime = timer._currentTime / currentDuration * normalizedDuration;
  timer._delay = roundTime(timer._delay * timeScale);
  timer._loopDelay = roundTime(timer._loopDelay * timeScale);
  // Derive the iteration from the new total, a scale on each stretch accumulates drift like 23300.00000000001.
  timer._iterationDuration = count === 1 ? normalizedDuration : normalizeTime(count > 1 && count < Infinity ? (normalizedDuration + timer._loopDelay) / count - timer._loopDelay : timer._iterationDuration * timeScale);
  return timeScale;
};

let timerId = 0;

/** @param {Timer} prev @param {Timer} child */
const sortByPriority = (prev, child) => prev._priority > child._priority;

/**
 * Base class used to create Timers, Animations and Timelines
 */
class Timer extends Clock {
  /**
   * @param {TimerParams} [parameters]
   * @param {Timeline} [parent]
   * @param {Number} [parentPosition]
   */
  constructor(parameters = {}, parent = null, parentPosition = 0) {

    // Start _currentTime as negative zero so V8 stores it as a double, then reset it to zero for the public getters.
    // An integer start moves each timer to a new class at its first decimal time, which makes the reads in render megamorphic.
    super(-0);
    this._currentTime = 0;

    ++timerId;

    const {
      id,
      delay,
      duration,
      reversed,
      alternate,
      loop,
      loopDelay,
      autoplay,
      muted,
      frameRate,
      playbackRate,
      priority,
      onComplete,
      onLoop,
      onPause,
      onBegin,
      onBeforeUpdate,
      onUpdate,
    } = parameters;

    if (scope.current) scope.current.register(this);

    const timerInitTime = parent ? 0 : engine._lastTickTime;
    const timerDefaults = parent ? parent.defaults : globals.defaults;
    const timerDelay = toMs(/** @type {Number} */(isFnc(delay) || isUnd(delay) ? timerDefaults.delay : +delay));
    const timerDuration = isFnc(duration) || isUnd(duration) ? Infinity : toMs(+duration);
    const timerLoop = setValue(loop, timerDefaults.loop);
    const timerLoopDelay = toMs(setValue(loopDelay, timerDefaults.loopDelay));
    let timerIterationCount = timerLoop === true ||
                              timerLoop === Infinity ||
                              /** @type {Number} */(timerLoop) < 0 ? Infinity :
                              /** @type {Number} */(timerLoop) + 1;

    // Make sure to tick the engine once if not currently running to get up to date engine._lastTickTime
    // to avoid big gaps with the following _offset calculation
    // Skip it with useDefaultMainLoop off, the tick takes the frame slot of the next engine.update call.
    if (!parent && engine.useDefaultMainLoop && !engine.reqId) engine.requestTick(now());

    // Timer's parameters
    /** @type {String|Number} */
    this.id = !isUnd(id) ? id : timerId;
    /** @type {Timeline} */
    this.parent = parent;
    // Total duration of the timer
    this._duration = getTotalDuration(timerDuration, timerLoopDelay, timerIterationCount);
    /** @type {Boolean} */
    this.backwards = false;
    /** @type {Boolean} */
    this.paused = true;
    /** @type {Boolean} */
    this.muted = !!(parent && parent.muted) || !!setValue(muted, timerDefaults.muted);
    /** @type {Boolean} */
    this.began = false;
    /** @type {Boolean} */
    this.completed = false;
    /** @type {Callback<this>} */
    this.onBegin = onBegin || timerDefaults.onBegin;
    /** @type {Callback<this>} */
    this.onBeforeUpdate = onBeforeUpdate || timerDefaults.onBeforeUpdate;
    /** @type {Callback<this>} */
    this.onUpdate = onUpdate || timerDefaults.onUpdate;
    /** @type {Callback<this>} */
    this.onLoop = onLoop || timerDefaults.onLoop;
    /** @type {Callback<this>} */
    this.onPause = onPause || timerDefaults.onPause;
    /** @type {Callback<this>} */
    this.onComplete = onComplete || timerDefaults.onComplete;
    // Swap the callbacks for noop once so render and pause never test a mute flag.
    if (this.muted) this.onBegin = this.onBeforeUpdate = this.onUpdate = this.onLoop = this.onPause = this.onComplete = noop;
    /** @type {Number} */
    this._iterationDuration = timerDuration; // Duration of one loop
    /** @type {Number} */
    this.iterationCount = timerIterationCount; // Number of loops
    /** @type {Boolean|ScrollObserver} */
    this._autoplay = parent ? false : setValue(autoplay, timerDefaults.autoplay);
    /** @type {Number} */
    this._offset = parent ? parentPosition : engine._lastTickTime - engine._startTime;
    /** @type {Number} */
    this._delay = timerDelay;
    /** @type {Number} */
    this._loopDelay = timerLoopDelay;
    // Start _iterationTime as a double like _currentTime, a timer then keeps its class at its first decimal time.
    /** @type {Number} */
    this._iterationTime = -0;
    this._iterationTime = 0;
    /** @type {Number} */
    this._currentIteration = 0; // Current loop index
    /** @type {Function} */
    this._resolve = noop; // Used by .then()
    /** @type {Boolean} */
    this._running = false;
    /** @type {Number} */
    this._reversed = +setValue(reversed, timerDefaults.reversed);
    /** @type {Number} */
    this._reverse = this._reversed;
    /** @type {Number} */
    this._cancelled = 0;
    /** @type {Boolean} */
    this._alternate = setValue(alternate, timerDefaults.alternate);
    /** @type {Renderable} */
    this._prev = null;
    /** @type {Renderable} */
    this._next = null;

    // Clock's parameters
    /** @type {Number} */
    this._lastTickTime = timerInitTime;
    /** @type {Number} */
    this._startTime = timerInitTime;
    /** @type {Number} */
    this._fps = setValue(frameRate, timerDefaults.frameRate);
    /** @type {Number} */
    this._speed = setValue(playbackRate, timerDefaults.playbackRate);
    /** @type {Number} */
    this._priority = +setValue(priority, 1);
  }

  get cancelled() {
    return !!this._cancelled;
  }

  set cancelled(cancelled) {
    cancelled ? this.cancel() : this.reset(true).play();
  }

  get duration() {
    return fromMs(this._duration);
  }

  get iterationDuration() {
    return fromMs(this._iterationDuration);
  }

  get currentTime() {
    return fromMs(clamp(round(this._currentTime, 0), min(-this._delay, 0), this._duration));
  }

  set currentTime(time) {
    this.seek(+time);
  }

  get iterationCurrentTime() {
    return fromMs(clamp(round(this._iterationTime, 0), 0, this._iterationDuration));
  }

  set iterationCurrentTime(time) {
    this.currentTime = fromMs((this._iterationDuration + this._loopDelay) * this._currentIteration) + time;
  }

  get progress() {
    return clamp(round(this._currentTime / this._duration, 10), 0, 1);
  }

  set progress(progress) {
    this.currentTime = this.duration * progress;
  }

  get iterationProgress() {
    return clamp(round(this._iterationTime / this._iterationDuration, 10), 0, 1);
  }

  set iterationProgress(progress) {
    this.iterationCurrentTime = this.iterationDuration * progress;
  }

  get currentIteration() {
    return this._currentIteration;
  }

  set currentIteration(iterationCount) {
    this.currentTime = fromMs((this._iterationDuration + this._loopDelay) * clamp(+iterationCount, 0, this.iterationCount - 1));
  }

  get reversed() {
    return !!this._reversed;
  }

  set reversed(reverse) {
    reverse ? this.reverse() : this.play();
  }

  get speed() {
    return super.speed;
  }

  set speed(playbackRate) {
    const previousSpeed = this._speed;
    super.speed = playbackRate;
    // Keep a running timer at the time of its last render, a start from the host clock loses the time since that render.
    if (this._running) this._startTime += this._currentTime * (1 / previousSpeed - 1 / this._speed) / engine._speed;
  }

  /**
   * @param  {Boolean} [softReset]
   * @return {this}
   */
  reset(softReset = false) {
    // If cancelled, revive the timer before rendering in order to have propertly composed tweens siblings
    reviveTimer(this);
    if (this._reversed && !this._reverse) this.reversed = false;
    // Rendering before updating the completed flag to prevent skips and to make sure the properties are not overridden
    // Set tickMode to tickModes.FORCE to force rendering
    tick(this, 0 - this._delay, 1, ~~softReset, tickModes.FORCE);
    // Reset timer properties after revive / render to make sure the props are not updated again
    resetTimerProperties(this, softReset);
    return this;
  }

  /**
   * @param  {Boolean} internalRender
   * @return {this}
   */
  init(internalRender = false) {
    this.fps = this._fps;
    this.speed = this._speed;
    // Manually calling .init() on timelines should render all children intial state
    // Forces all children to render once then render to 0 when reseted
    if (!internalRender && this._hasChildren) {
      tick(this, this._duration - this._delay, 1, ~~internalRender, tickModes.FORCE);
    }
    this.reset(internalRender);
    // Make sure to set autoplay to false to child timers so it doesn't attempt to autoplay / link
    const autoplay = this._autoplay;
    if (autoplay === true) {
      this.resume();
    } else if (autoplay && !isUnd(/** @type {ScrollObserver} */(autoplay).linked)) {
      /** @type {ScrollObserver} */(autoplay).link(this);
    }
    return this;
  }

  /** @return {this} */
  resetTime() {
    const timeScale = 1 / (this._speed * engine._speed);
    // TODO: See if we can safely use engine._lastTickTime here
    // if (!engine.reqId) engine.requestTick(now())
    // this._startTime = engine._lastTickTime - (this._currentTime + this._delay) * timeScale;
    this._startTime = now() - this._currentTime * timeScale;
    return this;
  }

  /** @return {this} */
  pause() {
    if (this.paused) return this;
    this.paused = true;
    this.onPause(this);
    return this;
  }

  /** @return {this} */
  resume() {
    if (!this.paused) return this;
    // Recompose the tween siblings of a cancelled timer before it plays again.
    reviveTimer(this);
    this.paused = false;
    // We can safely immediately render a timer that has no duration and no children
    if (this._duration <= minValue && this._delay <= 0 && !this._hasChildren) {
      tick(this, minValue - this._delay, 0, 0, tickModes.FORCE);
    } else {
      if (!this._running) {
        addChild(engine, this, sortByPriority);
        engine._hasChildren = true;
        this._running = true;
      }
      this.resetTime();
      // Forces the timer to advance by at least one frame when the next tick occurs
      this._startTime -= 12;
      // Record the engine time of this start, so the engine holds the timer on a frame with an earlier timestamp.
      engine._lastStartTime = this._startTime + this._currentTime / (this._speed * engine._speed);
      engine.wake();
    }
    return this;
  }

  /** @return {this} */
  restart() {
    return this.reset().resume();
  }

  /**
   * @param  {Number} time
   * @param  {Boolean|Number} [muteCallbacks]
   * @param  {Boolean|Number} [internalRender]
   * @return {this}
   */
  seek(time, muteCallbacks = 0, internalRender = 0) {
    return seekTimer(this, toMs(time), muteCallbacks, internalRender);
  }

  /** @return {this} */
  alternate() {
    const reversed = this._reversed;
    const count = this.iterationCount;
    const duration = this._iterationDuration;
    const timeScale = 1 / (this._speed * engine._speed);
    const lastRenderTime = this._startTime + this._currentTime * timeScale;
    // Calculate the maximum iterations possible given the iteration duration
    const iterations = count === Infinity ? floor(maxValue / duration) : count;
    this._reversed = +(this._alternate && !(iterations % 2) ? reversed : !reversed);
    if (count === Infinity) {
      // Handle infinite loops to loop on themself
      this.iterationProgress = this._reversed ? 1 - this.iterationProgress : this.iterationProgress;
    } else {
      // Move to the mirrored iteration first, so the seek to the mirrored time does not read as a loop.
      this._currentIteration = count - 1 - this._currentIteration;
      seekTimer(this, this._duration - min(this._currentTime, this._duration), 0, 0);
    }
    // Start the mirrored time at the time of the last render, so a turn between two frames loses no time.
    this._startTime = lastRenderTime - this._currentTime * timeScale;
    return this;
  }

  /** @return {this} */
  play() {
    if (this._reversed) this.alternate();
    return this.resume();
  }

  /** @return {this} */
  reverse() {
    if (!this._reversed) this.alternate();
    return this.resume();
  }

  // TODO: Move all the animation / tweens / children related code to Animation / Timeline

  /** @return {this} */
  cancel() {
    // Skip the removal when already cancelled, the tweens already left their lookups.
    if (this._cancelled) return this.pause();
    if (this._hasChildren) {
      forEachChildren(this, (/** @type {Renderable} */child) => child.cancel(), true);
    } else {
      forEachChildren(this, removeTweenSiblings);
    }
    this._cancelled = 1;
    // Pausing the timer removes it from the engine
    return this.pause();
  }

  /**
   * @param  {Number} newDuration
   * @return {this}
   */
  stretch(newDuration) {
    // Update the timeline of a child that stretches alone, a stretched timeline updates itself after its children.
    if (!isUnd(stretchTimer(this, normalizeTime(toMs(newDuration)))) && this.parent) /** @type {Timeline} */(this.parent).updateDurationAndTakeovers();
    return this;
  }

 /**
   * Cancels the timer by seeking it back to 0 and reverting the attached scroller if necessary
   * @param {Boolean} [render] Pass false to skip the seek to 0 and leave the clock where it is
   * @return {this}
   */
  revert(render = true) {
    if (render) tick(this, 0 - this._delay, 1, 0, tickModes.AUTO);
    const ap = /** @type {ScrollObserver} */(this._autoplay);
    if (ap && ap.linked === this) ap.revert();
    return this.cancel();
  }

 /**
   * Immediately completes the timer, cancels it and triggers the onComplete callback
   * @param  {Boolean|Number} [muteCallbacks]
   * @return {this}
   */
  complete(muteCallbacks = 0) {
    return seekTimer(this, this._duration, muteCallbacks, 0).cancel();
  }

  // Define then as a getter so getCompletionThen can hide it during resolution without a field on each Timer.
  /** @return {<T = Omit<this, 'then'>>(callback?: (this: void, self: Omit<this, 'then'>) => T) => Promise<Awaited<T>>} */
  get then() {
    return /** @type {any} */(getCompletionThen(this));
  }

}

/**
 * @param {TimerParams} [parameters]
 * @return {Timer}
 */
const createTimer = parameters => new Timer(parameters, null, 0).init();

export { Timer, createTimer, resetTimerProperties, stretchTimer };
