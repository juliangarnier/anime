/**
 * Anime.js - timeline - ESM
 * @version v5.1.0
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

import { globals } from '../core/globals.js';
import { noop, compositionTypes, timeTolerance, tickModes, minValue, maxValue } from '../core/consts.js';
import { isUnd, mergeObjects, isObj, isFnc, isStr, fromMs, normalizeTime, toMs, forEachChildren, roundTime, abs, isArr, min, isNum, addChild } from '../core/helpers.js';
import { setValue } from '../core/values.js';
import { parseTargets } from '../core/targets.js';
import { render } from '../core/render.js';
import { revertValues } from '../core/styles.js';
import { engine } from '../engine/engine.js';
import { Timer, stretchTimer, resetTimerProperties } from '../timer/timer.js';
import { removeTargetsFromRenderable } from '../animation/composition.js';
import { stretchAnimation, refreshTweens, JSAnimation } from '../animation/animation.js';
import { parseEase } from '../easings/eases/parser.js';
import { parseTimelinePosition, updateTimelineDuration } from './position.js';
import { updateTimelineTakeovers, renderChangedOwners, getPreviousTimelineSibling, getCutTime, sampleTween, addTimelineTakeover, removeTimelineTakeover, rebuildTimelineTakeovers } from './composition.js';

/**
 * @import {
 *   TargetsParam,
 *   Tween,
 *   Callback,
 *   Tickable,
 *   TimerParams,
 *   AnimationParams,
 *   SetParams,
 *   Target,
 *   TimelineParams,
 *   TimelineMarkerParams,
 *   TimelineCallParams,
 *   TimelineSyncParams,
 *   TimelineSyncTarget,
 *   DefaultsParams,
 *   TimelinePosition,
 *   StaggerFunction,
 *   TargetsArray,
 *   TweakRegister,
 * } from '../types/index.js'
*/

/**
 * @import {
 *   WAAPIAnimation,
 * } from '../waapi/waapi.js'
 *
 * @import {
 *   Takeover,
 * } from './composition.js'
*/

/**
 * Renders the from value of a tween that owns its property first, so it shows before the timeline reaches it.
 * @param {Timer} child
 */
const renderFromValue = child => {
  for (let tween = /** @type {JSAnimation} */(child)._head; tween; tween = tween._next) {
    if (tween._fromFunc && !tween._isOverridden && tween._keyStart === -Infinity) {
      render(child, 0, 1, 0, tickModes.FORCE);
      break;
    }
  }
};

/**
 * Seeks a timer from the tween of its currentTime with the mute of the render, a write of the property always calls its callbacks.
 * @param {Timer} timer
 * @param {Number} time
 * @param {Tween} _
 * @param {Number} muteCallbacks
 */
const seekTimerTarget = (timer, time, _, muteCallbacks) => {
  timer.seek(time, muteCallbacks);
};

/**
 * @overload
 * @param  {TimerParams} childParams
 * @param  {Timeline} tl
 * @param  {Number} timePosition
 * @return {Timer|JSAnimation}
 *
 * @overload
 * @param  {AnimationParams} childParams
 * @param  {Timeline} tl
 * @param  {Number} timePosition
 * @param  {TargetsParam} targets
 * @param  {Number} [index]
 * @param  {TargetsArray} [allTargets]
 * @return {Timer|JSAnimation}
 *
 * @param  {TimerParams|AnimationParams} childParams
 * @param  {Timeline} tl
 * @param  {Number} timePosition
 * @param  {TargetsParam} [targets]
 * @param  {Number} [index]
 * @param  {TargetsArray} [allTargets]
 */
function addTlChild(childParams, tl, timePosition, targets, index, allTargets) {
  const isSetter = isNum(childParams.duration) && toMs(/** @type {Number} */(childParams.duration)) <= minValue;
  // Offset the tl position with -minValue for 0 duration animations or .set() calls in order to align their end value with the defined position
  // Place a call or a set before the start on the start, the playhead never goes before it.
  const adjustedPosition = isSetter ? Math.max(timePosition, 0) - minValue : timePosition;
  const tlChild = targets ?
    new JSAnimation(targets,/** @type {AnimationParams} */(childParams), tl, adjustedPosition, false, index, allTargets) :
    new Timer(/** @type {TimerParams} */(childParams), tl, adjustedPosition);
  // Set the setter before the first render, a child that targets a timer, like a synced child, then seeks it with the mute of each render.
  // Test the parameters first, so a child without currentTime or keyframes in them walks no tween.
  if ('currentTime' in childParams || 'keyframes' in childParams) forEachChildren(tlChild, (/** @type {Tween} */tween) => { if (tween.property === 'currentTime' && tween.target instanceof Timer) tween._setter = seekTimerTarget; });
  // Keep the zero length of a call or a set, the Timer constructor stores it and an animation replaces it with minValue.
  if (tlChild._iterationDuration <= minValue) tlChild._iterationDuration = 0;
  if (tl.composition) tlChild.init(true);
  // Hold the clock at the start at most, init leaves a child with a negative delay past its start without a render.
  tlChild._currentTime = min(tlChild._currentTime, 0);
  renderFromValue(tlChild);
  // Reset the child after the render of its from value, a later add does not reset the timeline.
  resetTimerProperties(tlChild, false, !!tl._reversed);
  // TODO: Might be better to insert at a position relative to startTime?
  addChild(tl, tlChild);
  updateTimelineDuration(tl, Math.max(tl._iterationDuration, tlChild._offset + tlChild._delay + tlChild._duration));
  return tlChild;
}

/**
 * The first add starts the timeline, and an add after the timeline began plays it again from the start.
 * An init on every add rendered all the children each time, 50 times slower to add 1,000 children.
 * A stagger position adds one child per target, so the first add can leave more than one child.
 * @param {Timeline} tl
 * @param {Timer|null} [firstAdded]
 */
function initAfterAdd(tl, firstAdded) {
  if (tl.composition && (tl.began || tl._head === firstAdded)) tl.init(true);
}

/**
 * Adds an animation without the editor registration hook.
 * @param {Timeline} tl
 * @param {TargetsParam} targets
 * @param {AnimationParams} childParams
 * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} position
 * @param {Timer[]} [added]
 * @return {Timer|null} The first added child
 */
function addTlAnimation(tl, targets, childParams, position, added) {
  // Expand a function position to one child per target, a tagged stagger resolves itself.
  const staggeredPosition = isFnc(position) ? position : null;
  if (staggeredPosition) {
    const parsedTargetsArray = parseTargets(targets);
    // Store initial duration before adding new children that will change the duration
    const tlDuration = tl._duration;
    // Store initial _iterationDuration before adding new children that will change the duration
    const tlIterationDuration = tl._iterationDuration;
    // Store the original id in order to add specific indexes to the new animations ids
    const id = childParams.id;
    let i = 0;
    // Stays null without targets, the empty timeline then starts as before.
    let firstAdded = null;
    parsedTargetsArray.forEach((/** @type {Target} */target) => {
      // Create a new parameter object for each staggered children
      const staggeredChildParams = { ...childParams };
      // Reset the duration of the timeline iteration before each stagger to prevent wrong start value calculation
      tl._duration = tlDuration;
      tl._iterationDuration = tlIterationDuration;
      if (!isUnd(id)) staggeredChildParams.id = id + '-' + i;
      const staggeredTimePosition = parseTimelinePosition(tl, staggeredPosition(target, i, parsedTargetsArray, null, tl));
      const child = addTlChild(
        staggeredChildParams,
        tl,
        staggeredTimePosition,
        target,
        i,
        parsedTargetsArray,
      );
      if (added) added.push(child);
      if (!i) firstAdded = child;
      i++;
    });
    // Scan the duration once at the end, position callbacks ran on the original duration and can stretch or add children.
    updateTimelineDuration(tl);
    return firstAdded;
  } else {
    // A tweak register position resolves to its default value
    const resolvedPosition = position && /** @type {TweakRegister} */(position).type ? /** @type {TweakRegister} */(position).defaultValue : position;
    const child = addTlChild(
      childParams,
      tl,
      parseTimelinePosition(tl, resolvedPosition),
      targets,
    );
    if (added) added.push(child);
    return child;
  }
}

/**
 * Adds one synced child.
 * @param {Timeline} tl
 * @param {Tickable|WAAPIAnimation|globalThis.Animation} child
 * @param {TimelinePosition|StaggerFunction<Number|String>} position
 * @param {Boolean} muted
 * @param {String|Number} [id]
 * @param {Timer[]} [added]
 */
function syncChild(tl, child, position, muted, id, added) {
  if (isUnd(child) || child && isUnd(child.pause)) return;
  muted = tl.muted || setValue(muted, tl.defaults.muted);
  if (!muted) child.pause();
  const effect = /** @type {globalThis.Animation} */(child).effect;
  // A native Animation reads its currentTime in ms, an Anime.js child in the time unit like its duration.
  const time = effect ? +effect.getTiming().duration : /** @type {Tickable} */(child).duration;
  // Forces WAAPI Animation to persist; otherwise, they will stop syncing on finish.
  if (!muted && !isUnd(/** @type {WAAPIAnimation} */(child).persist)) /** @type {WAAPIAnimation} */(child).persist = true;
  tl._hasChildren = true;
  initAfterAdd(tl, addTlAnimation(tl, child, { id, muted, currentTime: [0, time], duration: effect ? fromMs(time) : time, delay: 0, ease: 'linear', playbackEase: 'linear' }, position, added));
}

/**
 * Adds a timer without the editor registration hook.
 * @param {Timeline} tl
 * @param {TimerParams} parameters
 * @param {TimelinePosition} position
 */
function addTlTimer(tl, parameters, position) {
  tl._hasChildren = true;
  const child = addTlChild(parameters, tl, parseTimelinePosition(tl, position));
  initAfterAdd(tl, child);
  return child;
}

/**
 * @param {Timer} child
 */
const clearBegan = child => { child.began = false; };

let TLId = 0;

class Timeline extends Timer {

  /**
   * @param {TimelineParams} [parameters]
   */
  constructor(parameters = {}) {
    super(/** @type {TimerParams&TimelineParams} */(parameters), null, 0);
    /** @type {Tickable} */
    this._head;
    /** @type {Tickable} */
    this._tail;
    ++TLId;
    /** @type {String|Number} */
    this.id = !isUnd(parameters.id) ? parameters.id : TLId;
    /** @type {Number} */
    this._duration = 0; // TL duration starts at 0 and grows when adding children
    /** @type {Record<String, Number>} */
    this.labels = Object.create(null);
    const defaultsParams = parameters.defaults;
    const globalDefaults = globals.defaults;
    /** @type {DefaultsParams} */
    this.defaults = defaultsParams ? mergeObjects(defaultsParams, globalDefaults) : globalDefaults;
    /** @type {Boolean} */
    this.composition = setValue(parameters.composition, true);
    // Swap onRender for noop once so render never tests a mute flag.
    /** @type {Callback<this>} */
    this.onRender = this.muted ? noop : parameters.onRender || globalDefaults.onRender;
    const tlPlaybackEase = setValue(parameters.playbackEase, globalDefaults.playbackEase);
    this._ease = tlPlaybackEase ? parseEase(tlPlaybackEase) : null;
    /** @type {Array<Takeover>} */
    this._takeovers = [];
    /** @type {Number} */
    this._takeoverIndex = 0;
    // Keep the tweens that took a property in the current frame on the timeline, a synced timeline renders during the render of its parent.
    /** @type {Array<Tween>} */
    this._changedOwners = [];
    /** @type {Number} */
    this._iterationDuration = 0;
  }

  /**
   * @overload
   * @param {TargetsParam} a1
   * @param {AnimationParams} a2
   * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [a3]
   * @return {this}
   *
   * @overload
   * @param {TimerParams} a1
   * @param {TimelinePosition} [a2]
   * @return {this}
   *
   * @param {TargetsParam|TimerParams} a1
   * @param {TimelinePosition|AnimationParams} a2
   * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [a3]
   */
  add(a1, a2, a3) {
    const isAnim = isObj(a2);
    const isTimer = isObj(a1);
    if (isAnim || isTimer) {
      this._hasChildren = true;
      if (isAnim) {
        const childParams = /** @type {AnimationParams} */(a2);
        const editorHook = globals.editor && globals.editor.addTimelineChild;
        // Let the editor add the child from its records when it answers true, its builder calls addTlAnimation itself.
        if (editorHook && editorHook(this, /** @type {TargetsParam} */(a1), childParams, a3, (targets, params, position) => {
          const added = [];
          initAfterAdd(this, addTlAnimation(this, targets, params, position, added));
          return added;
        })) return this;
        initAfterAdd(this, addTlAnimation(this, /** @type {TargetsParam} */(a1), childParams, a3));
      } else {
        // It's a Timer
        const editorHook = globals.editor && globals.editor.addTimelineTimer;
        const timerPosition = /** @type {TimelinePosition} */(a2);
        if (editorHook) editorHook(a1, timerPosition, this, (params, position = timerPosition) => [addTlTimer(this, params, position)]);
        else addTlTimer(this, /** @type {TimerParams} */(a1), timerPosition);
      }
      return this;
    }
  }

  /**
   * Schedules a timer or animation on this timeline. Pass a target, an array of targets,
   * or an object with `target`, optional `id`, and optional `muted` properties.
   * @param {TimelineSyncTarget|Array<TimelineSyncTarget>|TimelineSyncParams} [synced]
   * @param {TimelinePosition|StaggerFunction<Number|String>} [position]
   * @return {this}
   */
  sync(synced, position) {
    const parameters = /** @type {TimelineSyncParams} */(
      isObj(synced) && Object.hasOwn(synced, 'target') && !isFnc(/** @type {TimelineSyncTarget} */(synced).pause)
        ? synced : { target: synced }
    );
    const target = parameters.target;
    const multiple = isArr(target);
    if (isUnd(target) || !multiple && target && isUnd(target.pause)) return this;
    /**
     * @param {TimelinePosition|StaggerFunction<Number|String>} resolved
     * @param {TimelineSyncParams} [options]
     */
    const build = (resolved, options = parameters) => {
      /** @type {Timer[]} */
      const added = [];
      if (multiple) {
        const children = /** @type {Array<Tickable|WAAPIAnimation|globalThis.Animation>} */(target);
        // Resolve a function position per synced child against this timeline.
        for (let i = 0, l = children.length; i < l; i++) {
          const child = /** @type {Tickable} */(children[i]);
          const childPosition = /** @type {TimelinePosition} */(isFnc(resolved) ? resolved(child, i, children, null, this) : resolved);
          syncChild(this, child, childPosition, options.muted, undefined, added);
        }
      } else {
        syncChild(this, /** @type {Tickable|WAAPIAnimation|globalThis.Animation} */(target), resolved, options.muted, options.id, added);
      }
      return added;
    };
    const editor = globals.editor;
    const syncHook = editor && editor.addTimelineSync;
    if (syncHook) syncHook(target, parameters, position, this, build);
    else build(position);
    return this;
  }

  /**
   * @param  {TargetsParam} targets
   * @param  {SetParams} parameters
   * @param  {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [position]
   * @return {this}
   */
  set(targets, parameters, position) {
    if (isUnd(parameters)) return this;
    parameters.duration = 0;
    parameters.composition = compositionTypes.replace;
    return this.add(targets, parameters, position);
  }

  /**
   * Schedules a callback at a timeline position. Pass a callback directly or an object
   * with `callback`, optional `id`, and optional `muted` properties.
   * @param {Callback<this, void>|TimelineCallParams<this>} callback
   * @param {TimelinePosition} [position]
   * @return {this}
   */
  call(callback, position) {
    const parameters = /** @type {TimelineCallParams<this>} */(isObj(callback) ? callback : {});
    const onComplete = isFnc(callback) ? callback : parameters.callback;
    if (!isFnc(onComplete)) return this;
    /**
     * @param {TimelinePosition} resolved
     * @param {TimelineMarkerParams} [options]
     */
    const build = (resolved, options = parameters) => [addTlTimer(this, {
      id: options.id, muted: options.muted, duration: 0, delay: 0, onComplete: () => onComplete(this),
    }, resolved)];
    const editor = globals.editor;
    if (editor && editor.addTimelineCall) editor.addTimelineCall(onComplete, parameters, position, this, build);
    else build(position);
    return this;
  }

  /**
   * Names a timeline position for use in later additions. Reusing a name updates its position.
   * @param {String} labelName
   * @param {TimelinePosition} [position]
   * @return {this}
   */
  label(labelName, position) {
    if (isUnd(labelName) || labelName && !isStr(labelName)) return this;
    const editor = globals.editor;
    if (editor && editor.addTimelineLabel) position = editor.addTimelineLabel(labelName, position, this);
    this.labels[labelName] = fromMs(parseTimelinePosition(this, position));
    return this;
  }

  /**
   * @param  {TargetsParam} targets
   * @param  {String} [propertyName]
   * @return {this}
   */
  remove(targets, propertyName) {
    removeTargetsFromRenderable(parseTargets(targets), this, propertyName);
    return this;
  }

  /**
   * @param  {Number} newDuration
   * @return {this}
   */
  stretch(newDuration) {
    const timeScale = newDuration > 0 && stretchTimer(this, normalizeTime(toMs(newDuration)));
    if (!timeScale) return this;
    const labels = this.labels;
    // Stretch the children in ms, a duration in the time unit would round trip through toMs.
    forEachChildren(this, (/** @type {JSAnimation} */child) => {
      // Scale the position of a child of a stretched timeline, a timer that stretches alone keeps its start.
      // Place the child from its scaled end, so its rounded duration ends it on the scaled end of the timeline.
      const end = roundTime((child._offset + child._delay + child._duration) * timeScale);
      // Keep a call or a set at the zero length it was created with.
      stretchAnimation(child, child._iterationDuration ? child._duration * timeScale : minValue);
      child._offset = end - child._delay - child._duration;
    });
    for (let labelName in labels) labels[labelName] = fromMs(roundTime(labels[labelName] * globals.timeScale * timeScale));
    for (let i = 0, takeovers = this._takeovers, l = takeovers.length; i < l; i++) takeovers[i].time = roundTime(takeovers[i].time * timeScale);
    return this;
  }

  // The core reaches the timeline code through these methods so an import of animate alone leaves it out.

  /**
   * @internal
   * @param {Number} time
   * @param {Number} muteCallbacks
   * @param {Number} internalRender
   * @param {tickModes} tickMode
   * @param {Number} previousIteration The iteration of the timeline before its own render
   */
  renderChildren(time, muteCallbacks, internalRender, tickMode, previousIteration) {
    const tlIsRunningBackwards = this.backwards;
    const tlChildrenTime = internalRender ? time : this._iterationTime;

    let tlChildrenHasRendered = 0;

    // If the timeline has looped forward, we need to manually triggers children skipped callbacks
    if (!internalRender && this._currentIteration !== previousIteration) {
      const tlIterationDuration = this._iterationDuration;
      const isTurn = !!(this._alternate && (this._currentIteration - previousIteration) & 1);
      // Render with the direction of the iteration that the timeline left, a turn changed it.
      const wasRunningBackwards = this.backwards = isTurn !== tlIsRunningBackwards;
      forEachChildren(this, (/** @type {JSAnimation} */child) => {
        const isSetter = child._duration <= minValue;
        const childEndTime = child._offset + child._delay + child._duration;
        // Render past the edge a child that the playhead did not pass, so a long frame runs its callbacks and writes its end values.
        // Render only a call or a set on the way back, an animation runs no callback backwards.
        if (child.completed === wasRunningBackwards && (isSetter || !wasRunningBackwards)) {
          render(child, wasRunningBackwards ? -maxValue : maxValue, muteCallbacks, 0, tickModes.FORCE);
        }
        const isOnTurnEdge = isTurn && isSetter && (wasRunningBackwards ? childEndTime <= 0 : childEndTime >= tlIterationDuration);
        // Start the child past its end when the next iteration enters backwards, so its callbacks run again.
        // A call on the edge of a turn already ran, so it starts on the side it does not run from.
        child.began = child.completed = isOnTurnEdge ? !tlIsRunningBackwards : tlIsRunningBackwards;
      }, wasRunningBackwards);
      this.backwards = tlIsRunningBackwards;
      if (!muteCallbacks) this.onLoop(this);
    }

    // Give each property to the tween that owns it at this time before the children render.
    if (!internalRender && this._takeovers.length) updateTimelineTakeovers(this, tlChildrenTime);
    const tlTakeoverIndex = this._takeoverIndex;

    // Save next before the render, a render can remove the current child.
    let child = /** @type {JSAnimation} */(tlIsRunningBackwards ? this._tail : this._head);
    while (child) {
      const next = /** @type {JSAnimation} */(tlIsRunningBackwards ? child._prev : child._next);
      const childLocalTime = (tlChildrenTime - child._offset) * child._speed - child._delay;
      // Read a time within timeTolerance of the end of a started child, or of its start, as that bound, its floating point error must not decide a start or an end.
      const childTime = childLocalTime > 0 && abs(childLocalTime - child._duration) < timeTolerance ? child._duration : abs(childLocalTime) < timeTolerance ? 0 : childLocalTime;
      // Keep a forced render forced, so the frameRate of a child does not skip a reset.
      // Limit a child during an engine frame only, at the time of that frame, so a seek from outside a frame always renders it.
      const childTickMode = child._fps < this._fps && tickMode !== tickModes.FORCE && engine._ticking ? child.requestTick(engine._currentTime, engine._deltaTime) : tickMode;
      // Update the owners again after a callback of a child that seeks the timeline or another child.
      if (this._takeoverIndex !== tlTakeoverIndex) updateTimelineTakeovers(this, tlChildrenTime);
      tlChildrenHasRendered += render(child, childTime, muteCallbacks, internalRender, childTickMode);
      child = next;
    }

    tlChildrenHasRendered += renderChangedOwners(this, muteCallbacks);


    // Renders on timeline are triggered by its children so it needs to be set after rendering the children
    if (!muteCallbacks && tlChildrenHasRendered) this.onRender(this);
    // Clear began after the children, render keeps it for them on a move back to the start.
    if (time <= 0) {
      this.began = false;
      // Begin a child that plays at the start again on the next move forward, like a child at 0.
      forEachChildren(this, clearBegan);
    }
    // Triggers the timeline onComplete() once the current time has reached the end
    if (this._currentTime >= this._duration) {
      // Make sure the paused flag is false in case it has been skipped in the render function
      this.paused = true;
      if (!this.completed) {
        this.completed = true;
        if (!muteCallbacks) {
          this.onComplete(this);
          this._resolve(this);
        }
      }
    }
  }

  /**
   * @internal
   * @param {Number} time
   */
  updateTakeovers(time) {
    updateTimelineTakeovers(this, time);
  }

  /**
   * @internal
   * @param  {Tween} sibling
   * @param  {JSAnimation} animation
   * @param  {Number} tweenStartTime
   * @return {Tween}
   */
  getSiblingAtCut(sibling, animation, tweenStartTime) {
    return getPreviousTimelineSibling(sibling, getCutTime(animation, tweenStartTime));
  }

  /**
   * @internal
   * @param  {Tween} sibling
   * @param  {JSAnimation} animation
   * @param  {Number} tweenStartTime
   * @param  {Number} [sampledTime] The time of the last sample of the sibling
   * @return {Number} The time of the timeline at which the sibling is sampled
   */
  sampleAtCut(sibling, animation, tweenStartTime, sampledTime) {
    const cutTime = getCutTime(animation, tweenStartTime);
    if (cutTime !== sampledTime) sampleTween(sibling, cutTime);
    return cutTime;
  }

  /**
   * @internal
   * @param {Tween} tween
   * @param {Tween} prevSibling
   * @param {Number} tweenStartTime
   */
  addTakeover(tween, prevSibling, tweenStartTime) {
    addTimelineTakeover(tween, prevSibling, tweenStartTime);
  }

  /**
   * @internal
   * @param {Tween} tween
   */
  removeTakeover(tween) {
    removeTimelineTakeover(tween);
  }

  /**
   * Composes the children again after a revival, a removal or a stretch, each one can change the owner of a property.
   * @internal
   */
  rebuildTakeovers() {
    // Hold each child at its end at most, so its next render passes the timer gate and writes the tweens that it owns again.
    forEachChildren(this, (/** @type {Timer} */child) => { child._currentTime = min(child._currentTime, child._duration); });
    rebuildTimelineTakeovers(this);
    // Show the from value of a child before its start again, a revert can restore the value of its target.
    forEachChildren(this, (/** @type {Timer} */child) => { if (child._currentTime < 0) renderFromValue(child); });
  }

  /**
   * Composes the children again after a refresh, no property changes its owner, so a child that rests renders no new value.
   * @internal
   */
  refreshTakeovers() {
    // Compose again so a tween takes its start value from the tween before it instead of the target.
    if (this._takeovers.length) rebuildTimelineTakeovers(this);
  }

  /**
   * @internal
   * @param {Number} duration
   */
  updateDuration(duration) {
    updateTimelineDuration(this, duration);
  }

  /**
   * Updates the duration and the takeovers after a child stretches alone or loses tweens.
   * @internal
   * @param {Number} [duration]
   */
  updateDurationAndTakeovers(duration) {
    updateTimelineDuration(this, duration);
    // Rebuild the takeovers when the removal can change which child owns a shared property.
    // A rebuild on every removal made remove 2.3 times slower on 1,000 children.
    if (this._takeovers.length) this.rebuildTakeovers();
  }

  /**
   * @return {this}
   */
  refresh() {
    forEachChildren(this, (/** @type {JSAnimation|Timer} */child) => {
      if (/** @type {JSAnimation} */(child).refresh) refreshTweens(/** @type {JSAnimation} */(child));
    });
    this.refreshTakeovers();
    return this;
  }

  /**
   * @param  {Boolean} [softReset]
   * @return {this}
   */
  reset(softReset = false) {
    super.reset(softReset);
    // Start the children past their end when the timeline starts reversed, its playhead starts at its end.
    forEachChildren(this, (/** @type {Timer} */child) => resetTimerProperties(child, softReset, !!this._reversed));
    return this;
  }

  /**
   * @param {Boolean} [render] Pass false to restore the values without rendering the timeline at 0
   * @return {this}
   */
  revert(render = true) {
    super.revert(render);
    // Traverse the children once with revertValues, it restores every child value.
    return revertValues(this);
  }
}

/**
 * @param {TimelineParams} [parameters]
 * @return {Timeline}
 */
const createTimeline = parameters => {
  if (globals.editor) {
    return /** @type {Timeline} */(/** @type {unknown} */(globals.editor.addTimeline(parameters)));
  }
  return new Timeline(parameters).init();
};

export { Timeline, createTimeline };
