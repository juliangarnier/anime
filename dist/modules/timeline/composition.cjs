/**
 * Anime.js - timeline - CJS
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var consts = require('../core/consts.cjs');
var helpers = require('../core/helpers.cjs');
var render = require('../core/render.cjs');
var composition = require('../animation/composition.cjs');
var targets = require('../core/targets.cjs');
var values = require('../core/values.cjs');

/**
 * @import {
 *   Tween,
 * } from '../types/index.js'
 *
 * @import {
 *   JSAnimation,
 * } from '../animation/animation.js'
 *
 * @import {
 *   Timeline,
 * } from './timeline.js'
*/

/**
 * @typedef {Object} Takeover
 * @property {Number} time
 * @property {Tween} tween The first keyframe that takes the property, its _prevSibling is the tween that it takes it from
 */

/**
 * Gives a property to the keyframes of an animation or takes it from them.
 * @param {Tween} tween The first keyframe of the property
 * @param {overrideTypes} isOverridden
 */
const setPropertyOwner = (tween, isOverridden) => {
  for (let keyframe = tween; keyframe && keyframe.target === tween.target && keyframe.property === tween.property; keyframe = keyframe._next) {
    keyframe._isOverridden = isOverridden;
    // Set NaN so the keyframe writes its value when it owns the property again.
    keyframe._currentTime = NaN;
  }
};

/**
 * Moves the properties of a timeline to the tweens that own them at a time.
 * @param {Timeline} timeline
 * @param {Number} time
 */
const updateTimelineTakeovers = (timeline, time) => {
  const takeovers = timeline._takeovers;
  // Derive the owners from the time only, so a seek in any direction gives the same result.
  let index = timeline._takeoverIndex;
  while (index < takeovers.length && takeovers[index].time <= time) {
    const tween = takeovers[index++].tween;
    setPropertyOwner(tween._prevSibling, consts.overrideTypes.TIMELINE);
    setPropertyOwner(tween, consts.overrideTypes.NONE);
    timeline._changedOwners.push(tween);
  }
  while (index && takeovers[index - 1].time > time) {
    const tween = takeovers[--index].tween;
    setPropertyOwner(tween, consts.overrideTypes.TIMELINE);
    setPropertyOwner(tween._prevSibling, consts.overrideTypes.NONE);
    timeline._changedOwners.push(tween._prevSibling);
  }
  timeline._takeoverIndex = index;
};

/**
 * Cuts in at the start of the new tween, so the tweens before it play during its delay.
 * A child created reversed or with a playback ease does not reach a tween at its start time, so it cuts in at its position, or at the start of a tween with a negative delay.
 * @param  {JSAnimation} animation
 * @param  {Number} tweenStartTime
 * @return {Number} The time of the timeline at which a tween of the animation takes its property
 */
const getCutTime = (animation, tweenStartTime) => animation._offset + (animation._reverse || animation._ease ? Math.min(tweenStartTime, 0) : tweenStartTime) / animation._speed;

/**
 * Composes the value of the property of a tween of a timeline child at a time of its timeline into _value of the tween, without a write, for a new child that reads it.
 * @param  {Tween} tween
 * @param  {Number} time
 * @param  {Boolean} [isSampled] The tween holds its value at the time already
 * @return {Tween} The keyframe that plays the property at the time
 */
const sampleTween = (tween, time, isSampled) => {
  const animation = tween.parent;
  const duration = animation._duration;
  const iterationDuration = animation._iterationDuration;
  const period = iterationDuration + animation._loopDelay;
  const localTime = (time - animation._offset) * animation._speed - animation._delay;
  // Read a 0 ms child as complete past its start, its offset of minValue leaves a floating point error in the time.
  const animationTime = duration <= consts.minValue && localTime > 0 ? duration : helpers.clamp(localTime, 0, duration);
  const isCompleted = animationTime === duration;
  const iterationProgress = (animationTime + animation._reversed * animation._loopDelay) / period;
  const iteration = Math.min(~~(iterationProgress + helpers.abs(iterationProgress) * 1e-15), animation.iterationCount - 1);
  const elapsedTime = isCompleted ? duration : animationTime - iteration * period;
  let iterationTime = animation._reversed ^ (animation._alternate && iteration % 2) ? iterationDuration - elapsedTime : elapsedTime;
  if (animation._ease && iterationTime > 0 && iterationTime < iterationDuration) iterationTime = iterationDuration * animation._ease(iterationTime / iterationDuration) || 0;
  // Take the value from the keyframe that plays at the iteration time.
  let keyframe = composition.getFirstKeyframe(tween);
  while (keyframe._keyEnd <= iterationTime && keyframe._next && keyframe._next.target === keyframe.target && keyframe._next.property === keyframe.property) keyframe = keyframe._next;
  if (!isSampled) tween._value = render.composeTweenValue(keyframe, keyframe._ease(helpers.clamp(iterationTime - keyframe._startTime, 0, keyframe._changeDuration) / keyframe._updateDuration));
  return keyframe;
};

/**
 * Removes the takeover of a tween that is replaced for good.
 * @param {Tween} tween The first keyframe of a property
 */
const removeTimelineTakeover = tween => {
  const timeline = /** @type {Timeline} */(tween.parent.parent);
  const takeovers = timeline._takeovers;
  for (let i = takeovers.length; i--;) {
    const takeover = takeovers[i];
    if (takeover.tween === tween) {
      takeovers.splice(i, 1);
      if (i < timeline._takeoverIndex) timeline._takeoverIndex--;
    } else if (takeover.tween._prevSibling === tween) {
      // Link the tween that took the property from the replaced one to the one before it.
      takeover.tween._prevSibling = tween._prevSibling;
    }
  }
};

/**
 * Returns the tween that a new tween of a child takes its property from, and replaces the tweens of the timeline that take over later.
 * @param  {Tween} sibling The last tween of the timeline that took the property
 * @param  {Number} cutTime The time of the timeline at which the new tween takes the property
 * @return {Tween}
 */
const getPreviousTimelineSibling = (sibling, cutTime) => {
  const tail = sibling;
  while (sibling) {
    const firstKeyframe = composition.getFirstKeyframe(sibling);
    const siblingAnimation = firstKeyframe.parent;
    const siblingStartTime = siblingAnimation._offset + (siblingAnimation._delay + firstKeyframe._startTime) / siblingAnimation._speed;
    // Keep a sibling that has time to change before the cut, a from value still shows at its start.
    if (helpers.round(cutTime - siblingStartTime, 7) >= (firstKeyframe._fromFunc ? 0 : consts.minValue)) break;
    sibling = firstKeyframe._prevSibling;
    composition.overrideTween(firstKeyframe);
  }
  // Return the keyframe that plays at the cut, the new child sampled the tail at the cut for its value functions.
  return sibling && sampleTween(sibling, cutTime, sibling === tail);
};

/**
 * Records where a new tween of a child takes its property from the tween of an earlier child.
 * @param {Tween} tween
 * @param {Tween} prevSibling
 * @param {Number} tweenStartTime
 */
const addTimelineTakeover = (tween, prevSibling, tweenStartTime) => {
  const animation = tween.parent;
  const timeline = /** @type {Timeline} */(animation.parent);
  const takeovers = timeline._takeovers;
  // Take the property at the cut, or at the start of the tween with a from value.
  // Round like the time of the children, so two tweens that start at the same time take the property in the order of their children.
  const takeoverTime = helpers.round(tween._fromFunc ? animation._offset + tweenStartTime / animation._speed : getCutTime(animation, tweenStartTime), 7);
  let index = takeovers.length;
  while (index && takeovers[index - 1].time > takeoverTime) index--;
  // Undo the takeovers before the insertion, the next render moves the properties to their owners.
  updateTimelineTakeovers(timeline, -Infinity);
  takeovers.splice(index, 0, { time: takeoverTime, tween });
  tween._prevSibling = composition.getFirstKeyframe(prevSibling);
  tween._isOverridden = consts.overrideTypes.TIMELINE;
  // Clear _hasSimpleTweens so both animations take the general gate that tests _isOverridden.
  animation._hasSimpleTweens = prevSibling.parent._hasSimpleTweens = false;
};

/**
 * Renders a child that took a property in this frame and did not write it, its time stays past its end or before its start.
 * @param  {Timeline} timeline
 * @param  {Number} muteCallbacks
 * @return {Number} The number of rendered children
 */
const renderChangedOwners = (timeline, muteCallbacks) => {
  const changedOwners = timeline._changedOwners;
  let hasRendered = 0;
  while (changedOwners.length) {
    const owner = changedOwners.pop();
    const ownerAnimation = owner.parent;
    if (isNaN(owner._currentTime) && !owner._isOverridden) {
      hasRendered += render.render(ownerAnimation, ownerAnimation._currentTime, muteCallbacks, 0, consts.tickModes.FORCE);
    }
  }
  return hasRendered;
};

/**
 * Composes a replace tween again after a time or a member of its timeline changes.
 * @param {Tween} tween
 */
const recomposeTimelineTween = tween => {
  if (tween._composition === consts.compositionTypes.replace && !tween._isOverridden) {
    const animation = tween.parent;
    const tweenStartTime = animation._delay + tween._startTime;
    // Take the property from the earlier children only at the first keyframe that plays, like the constructor.
    const prevSibling = composition.getFirstKeyframe(tween) === tween ? composition.getPreviousSibling(tween.target, tween.property, animation, tweenStartTime) : null;
    composition.composeTween(tween, tweenStartTime);
    // Read the start value again, a child that stretches alone moves the cut and can change the owner.
    if (prevSibling && tween._prevSibling && !tween._fromFunc) values.setFromValue(tween, sampleTween(prevSibling, getCutTime(animation, tweenStartTime))._value);
  }
};

/**
 * Releases the property of a replace tween and gives it back its full duration before its timeline composes it again.
 * @param {Tween} tween
 */
const releaseTimelineTween = tween => {
  if (tween._composition === consts.compositionTypes.replace) {
    const lookups = targets.getReplaceLookups(tween.target);
    const sibling = lookups[tween.property];
    if (sibling && sibling.parent.parent === tween.parent.parent) lookups[tween.property] = null;
    // Keep a tween that a newer animation outside its live timeline replaced, only a revived timeline takes its property back.
    tween._isOverridden = sibling && sibling.parent.parent !== tween.parent.parent && !tween.parent.parent._cancelled ? consts.overrideTypes.PERMANENT : consts.overrideTypes.NONE;
    tween._changeDuration = tween._updateDuration;
    tween._prevSibling = null;
    tween._currentTime = NaN;
  }
};

/**
 * Builds the takeovers of a timeline again from its children, after a child stretches, leaves or comes back.
 * @param {Timeline} timeline
 */
const rebuildTimelineTakeovers = timeline => {
  timeline._takeovers.length = timeline._takeoverIndex = 0;
  helpers.forEachChildren(timeline, (/** @type {JSAnimation} */child) => helpers.forEachChildren(child, releaseTimelineTween));
  helpers.forEachChildren(timeline, (/** @type {JSAnimation} */child) => helpers.forEachChildren(child, recomposeTimelineTween));
};

exports.addTimelineTakeover = addTimelineTakeover;
exports.getCutTime = getCutTime;
exports.getPreviousTimelineSibling = getPreviousTimelineSibling;
exports.rebuildTimelineTakeovers = rebuildTimelineTakeovers;
exports.removeTimelineTakeover = removeTimelineTakeover;
exports.renderChangedOwners = renderChangedOwners;
exports.sampleTween = sampleTween;
exports.updateTimelineTakeovers = updateTimelineTakeovers;
