/**
 * Anime.js - animation - CJS
 * @version v5.1.0
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var consts = require('../core/consts.cjs');
var helpers = require('../core/helpers.cjs');
var globals = require('../core/globals.cjs');
var targets = require('../core/targets.cjs');
var registry = require('../adapters/registry.cjs');
var values = require('../core/values.cjs');
var styles = require('../core/styles.cjs');
var units = require('../core/units.cjs');
var none = require('../easings/none.cjs');
var parser = require('../easings/eases/parser.cjs');
var timer = require('../timer/timer.cjs');
var composition = require('./composition.cjs');

/**
 * @import { InlineValueStore } from '../core/values.js'
 * @import {
 *   Tween,
 *   TweenDecomposedValue,
 *   TweenKeyValue,
 *   TweenParamsOptions,
 *   TweenValues,
 *   DurationKeyframes,
 *   PercentageKeyframes,
 *   AnimationParams,
 *   TweenPropValue,
 *   ArraySyntaxValue,
 *   TargetsParam,
 *   TimerParams,
 *   DOMTarget,
 *   TargetsArray,
 *   Callback,
 *   EasingFunction,
 * } from '../types/index.js'
 *
 * @import {
 *   Timeline,
 * } from '../timeline/timeline.js'
 *
 * @import {
 *   Spring,
 * } from '../easings/spring/index.js'
 */

// Use a named slot for inlineValueStore so numeric originals do not slow later updates.
/** @type {InlineValueStore} */
const inlineValueStore = Object.create(null);
inlineValueStore.value = consts.noOriginalValueSymbol;

let JSAnimationId = 0;

/**
 * Reads the number of a boolean tween back as a boolean. The value flips at half of the tween,
 * like a discrete CSS value.
 * @param {Number} value
 * @return {Boolean}
 */
const toBoolean = value => value >= .5;

/**
 * Divides the duration of an animation between its keyframes
 * The last keyframe takes the rest, so the parts rounded to 7 decimals add up to the duration.
 *
 * @param {Number} duration
 * @param {Number} index
 * @param {Number} length
 * @return {Number}
 */
const getKeyframeDuration = (duration, index, length) => {
  const part = duration / length;
  return index < length - 1 ? part : duration - (length - 1) * helpers.fromMs(helpers.toMs(part));
};

/**
 * @param {DurationKeyframes | PercentageKeyframes} keyframes
 * @param {AnimationParams} parameters
 * @return {AnimationParams}
 */
const generateKeyframes = (keyframes, parameters) => {
  /** @type {AnimationParams} */
  const properties = {};
  if (helpers.isArr(keyframes)) {
    const frames = /** @type {DurationKeyframes} */(keyframes);
    // Store the names in properties directly instead of a filtered array and a Set.
    for (let i = 0, l = frames.length; i < l; i++) {
      const frame = frames[i];
      for (let name in frame) {
        if (helpers.isKey(name)) properties[name] = null;
      }
    }
    for (let propName in properties) {
      const propArray = frames.map(key => {
        /** @type {TweenKeyValue} */
        const newKey = {};
        for (let p in key) {
          const keyValue = /** @type {TweenPropValue} */(key[p]);
          if (helpers.isKey(p)) {
            if (p === propName) {
              newKey.to = keyValue;
            }
          } else {
            newKey[p] = keyValue;
          }
        }
        return newKey;
      });
      properties[propName] = /** @type {ArraySyntaxValue} */(propArray);
    }

  } else {
    const totalDuration = /** @type {Number} */(values.setValue(parameters.duration, globals.globals.defaults.duration));
    const keys = Object.keys(keyframes)
    .map(key => { return {o: parseFloat(key) / 100, p: keyframes[key]} })
    .sort((a, b) => a.o - b.o);
    keys.forEach(key => {
      const offset = key.o;
      const prop = key.p;
      for (let name in prop) {
        if (helpers.isKey(name)) {
          let propArray = /** @type {Array} */(properties[name]);
          if (!propArray) propArray = properties[name] = [];
          // End each keyframe on a rounded time, so the rounded durations add up to the total.
          const duration = helpers.fromMs(helpers.toMs(offset * totalDuration));
          const length = propArray.length;
          const keyObj = { to: prop[name] };
          let durProgress = 0;
          for (let i = 0; i < length; i++) {
            durProgress += propArray[i].duration;
          }
          if (length === 1) {
            keyObj.from = propArray[0].to;
          }
          if (prop.ease) {
            keyObj.ease = prop.ease;
          }
          keyObj.duration = duration - durProgress;
          propArray.push(keyObj);
        }
      }
    });

    for (let name in properties) {
      const propArray = /** @type {Array} */(properties[name]);
      let prevEase;
      // let durProgress = 0
      for (let i = 0, l = propArray.length; i < l; i++) {
        const prop = propArray[i];
        // Emulate WAPPI easing parameter position
        const currentEase = prop.ease;
        prop.ease = prevEase ? prevEase : undefined;
        prevEase = currentEase;
        // durProgress += prop.duration;
        // if (i === l - 1 && durProgress !== totalDuration) {
        //   propArray.push({ from: prop.to, ease: prop.ease, duration: totalDuration - durProgress })
        // }
      }
      if (!propArray[0].duration) {
        propArray.shift();
      }
    }

  }

  return properties;
};

/**
 * Ends each tween that ends with its iteration on the iteration duration, then sets _hasSharedProgress and _hasSimpleTweens from the tween list.
 * @param {JSAnimation} animation
 * @param {Number} iterationDuration
 */
const initTweens = (animation, iterationDuration) => {
  const head = animation._head;
  // Share the ease when every tween has one timing, the identity ease has no call to save.
  // Shared progress holds while every tween keeps _changeDuration equal to _updateDuration.
  let shared = !!(head && head._next && head._ease !== none.none);
  // Simple tweens lerp a number into a JavaScript object, directly or through an adapter setter, with no keyframe,
  // sibling or blend, so they take renderSimpleTweens and skip the gate clauses of the general loop.
  let simple = !!head;
  let previous = null;
  let tween = head;
  while (tween) {
    // End a tween that ends with its iteration at the iteration duration itself, so a render at the duration gives its end value.
    const duration = iterationDuration - tween._startTime;
    if (tween._changeDuration === tween._updateDuration && helpers.abs(duration - tween._updateDuration) <= consts.minValue) tween._changeDuration = tween._updateDuration = duration;
    if (shared && (
      tween._ease !== head._ease ||
      tween._startTime !== head._startTime ||
      tween._updateDuration !== head._updateDuration
    )) shared = false;
    if (simple && (
      tween._valueType !== consts.valueTypes.NUMBER ||
      tween._tweenType !== consts.tweenTypes.OBJECT ||
      tween._composition === consts.compositionTypes.blend ||
      tween._isOverridden ||
      (previous && previous.target === tween.target && previous.property === tween.property)
    )) simple = false;
    previous = tween;
    tween = tween._next;
  }
  animation._hasSharedProgress = shared;
  animation._hasSimpleTweens = simple;
};

/**
 * Stretches an animation, or a timer of a timeline, to a duration in ms and scales its tweens.
 * @param  {JSAnimation|Timer} animation
 * @param  {Number} duration
 * @return {Number|undefined} The time scale when the duration changed
 */
const stretchAnimation = (animation, duration) => {
  const timeScale = timer.stretchTimer(animation, duration);
  if (!helpers.isUnd(timeScale)) helpers.forEachChildren(animation, (/** @type {Tween} */tween) => {
    // Rounding is necessary here to minimize floating point errors
    // Round the end of a tween and derive its durations from it, so a tween that ends with its iteration ends on the rounded iteration duration.
    const startTime = helpers.roundTime(tween._startTime * timeScale);
    tween._updateDuration = helpers.roundTime((tween._startTime + tween._updateDuration) * timeScale) - startTime || consts.minValue;
    tween._changeDuration = helpers.roundTime((tween._startTime + tween._changeDuration) * timeScale) - startTime || consts.minValue;
    tween._currentTime *= timeScale;
    tween._startTime = startTime;
    tween._keyStart = helpers.roundTime(tween._keyStart * timeScale);
    tween._keyEnd = helpers.roundTime(tween._keyEnd * timeScale);
  });
  return timeScale;
};

/**
 * Resolves the function-based values of an animation again.
 * @param {JSAnimation} animation
 */
const refreshTweens = animation => {
  helpers.forEachChildren(animation, (/** @type {Tween} */tween) => {
    const toFunc = tween._toFunc;
    const fromFunc = tween._fromFunc;
    // Treat noop as a literal start value so only a real _fromFunc runs again.
    // Resolve a set value as a to value, its from value takes the result.
    const hasFromFunc = fromFunc && fromFunc !== consts.noop && fromFunc !== toFunc;
    if (toFunc || hasFromFunc) {
      // Set NaN so the tween writes its new values at the next render.
      tween._currentTime = NaN;
      // When only toFunc exists, get from value from target
      values.setFromValue(tween, hasFromFunc ? fromFunc() : values.getOriginalAnimatableValue(tween.target, tween.property, tween._tweenType));
      if (toFunc) {
        const computedToValue = toFunc();
        const toValue = helpers.isObj(computedToValue) && !helpers.isUnd(computedToValue.to) ? computedToValue.to : computedToValue;
        if (helpers.isArr(toValue)) {
          const { t, n, u, o, d } = values.decomposeRawValue(toValue[0]);
          let number = n;
          if (u !== tween._unit && tween.target[consts.isDomSymbol]) {
            number = units.convertValueUnit(/** @type {DOMTarget} */(tween.target), n, u, tween._unit, t, true);
          }
          tween._fromNumbers = helpers.cloneArray(d);
          tween._fromNumber = o ? values.getRelativeValue(tween._fromNumber, number, o) : number;
          values.decomposeRawValue(toValue[1]);
        } else {
          values.decomposeRawValue(toValue);
        }
        const { d, s, o, n } = values.decomposedOriginalValue;
        tween._toNumbers = helpers.cloneArray(d);
        tween._strings = helpers.cloneArray(s);
        // Make sure to apply relative operators https://github.com/juliangarnier/anime/issues/1025
        tween._toNumber = o ? values.getRelativeValue(tween._fromNumber, n, o) : n;
        if (fromFunc === toFunc) {
          tween._fromNumber = tween._toNumber;
          tween._fromNumbers = helpers.cloneArray(tween._toNumbers);
        }
      }
    }
  });
  // This forces setter animations to render once
  // Skip a child that the timeline has not reached, its timeline writes its values at its start.
  if (animation._duration === consts.minValue && !(animation.parent && animation._currentTime < 0)) animation.reset(true).resume();
};

class JSAnimation extends timer.Timer {
  /**
   * @param {TargetsParam} targets
   * @param {AnimationParams} parameters
   * @param {Timeline} [parent]
   * @param {Number} [parentPosition]
   * @param {Boolean} [fastSet=false]
   * @param {Number} [index=0]
   * @param {TargetsArray} [allTargets]
   */
  constructor(
    targets$1,
    parameters,
    parent,
    parentPosition,
    fastSet = false,
    index = 0,
    allTargets
  ) {

    super(/** @type {TimerParams & AnimationParams} */(parameters), parent, parentPosition);

    /** @type {Tween} */
    this._head;
    /** @type {Tween} */
    this._tail;
    // Define both flags before the loop, composition clears them while the tweens are created.
    /** @type {Boolean} */
    this._hasSharedProgress = false;
    /** @type {Boolean} */
    this._hasSimpleTweens = false;

    ++JSAnimationId;

    const parsedTargets = targets.registerTargets(targets$1);
    const targetsLength = parsedTargets.length;

    // If the parameters object contains a "keyframes" property, convert all the keyframes values to regular properties

    const kfParams = /** @type {AnimationParams} */(parameters).keyframes;
    const params = /** @type {AnimationParams} */(kfParams ? helpers.mergeObjects(generateKeyframes(/** @type {DurationKeyframes} */(kfParams), parameters), parameters) : parameters);

    const {
      id,
      delay,
      duration,
      ease,
      playbackEase,
      modifier,
      composition: composition$1,
      onRender,
    } = params;

    const animDefaults = parent ? parent.defaults : globals.globals.defaults;
    const animEase = values.setValue(ease, animDefaults.ease);
    const animPlaybackEase = values.setValue(playbackEase, animDefaults.playbackEase);
    const parsedAnimPlaybackEase = animPlaybackEase ? parser.parseEase(animPlaybackEase) : null;
    // Set the playback ease before the tweens, the timeline reads it to compose them.
    /** @type {EasingFunction} */
    this._ease = parsedAnimPlaybackEase;
    const hasSpring = !helpers.isUnd(/** @type {Spring} */(animEase).ease);
    const tEasing = hasSpring ? /** @type {Spring} */(animEase).ease : values.setValue(ease, parsedAnimPlaybackEase ? 'linear' : animDefaults.ease);
    const tDuration = hasSpring ? /** @type {Spring} */(animEase).settlingDuration : values.setValue(duration, animDefaults.duration);
    const tDelay = values.setValue(delay, animDefaults.delay);
    const tModifier = modifier || animDefaults.modifier;
    // If no composition is defined and the targets length is high (>= 1000) set the composition to 'none' (0) for faster tween creation
    const tComposition = helpers.isUnd(composition$1) && targetsLength >= consts.K ? consts.compositionTypes.none : !helpers.isUnd(composition$1) ? composition$1 : animDefaults.composition;
    // This allows targeting the current animation in the spring onComplete callback
    if (hasSpring) /** @type {Spring} */(animEase).parent = this;

    const animationMuted = this.muted;

    let iterationDuration = NaN;
    let iterationDelay = NaN;
    let shouldTriggerRender = 0;

    const tl = allTargets || parsedTargets;

    for (let targetIndex = 0; targetIndex < targetsLength; targetIndex++) {

      const target = parsedTargets[targetIndex];
      const ti = index || targetIndex;

      for (let p in params) {

        if (helpers.isKey(p)) {

          const tweenType = values.getTweenType(target, p);
          const adapterProp = registry.resolveAdapterEntry(target, p);

          const propName = styles.sanitizePropertyName(p, target, tweenType);

          const propValue = /** @type {TweenPropValue} */(params[p]);
          const isPropValueArray = helpers.isArr(propValue);

          /** @type {Array<TweenPropValue>} */
          let keyframes = null;
          let firstFromValue;
          let firstToValue;
          let hasFirstFrameValues = false;

          const isSetValue = fastSet && !isPropValueArray && !helpers.isObj(propValue);
          if (isSetValue) {
            firstFromValue = firstToValue = propValue;
            hasFirstFrameValues = true;
          }

          // TODO: Allow nested keyframes inside ObjectValue value (prop: { to: [.5, 1, .75, 2, 3] })
          if (isPropValueArray) {
            const arrayLength = /** @type {Array} */(propValue).length;
            const isNotObjectValue = !helpers.isObj(propValue[0]);
            if (arrayLength > 2 && isNotObjectValue) {
              // Read propValue before resolving frames so its getters keep their original order.
              keyframes = [];
              /** @type {Array.<Number>} */(propValue).forEach((v, i) => {
                if (!i) {
                  firstFromValue = v;
                } else if (i === 1) {
                  firstToValue = v;
                  hasFirstFrameValues = true;
                  keyframes.push(v);
                } else {
                  keyframes.push(v);
                }
              });
            } else if (arrayLength !== 2 || !isNotObjectValue) {
              keyframes = /** @type {Array.<TweenPropValue>} */(propValue);
            }
          }

          let prevTween = null;
          let prevKeyTween = null;
          let lastTweenChangeEndTime = 0;
          let tweenIndex = 0;
          let firstTween = null;

          for (let l = keyframes ? keyframes.length : 1; tweenIndex < l; tweenIndex++) {

            const keyframe = keyframes ? keyframes[tweenIndex] : propValue;
            const isFirstFrameValues = !tweenIndex && hasFirstFrameValues;
            /** @type {TweenParamsOptions & TweenValues} */
            let key = !isFirstFrameValues && helpers.isObj(keyframe) ?
              /** @type {TweenParamsOptions & TweenValues} */(keyframe) : null;

            const computedComposition = values.getFunctionValue(values.setValue(key?.composition, tComposition), target, ti, tl, null);
            let tweenComposition = helpers.isNum(computedComposition) ? computedComposition : consts.compositionNames[computedComposition];
            const tweenMuted = animationMuted || !!key?.muted;
            // A muted tween keeps its timing and its place in the tween list but joins no sibling list.
            if (tweenMuted) tweenComposition = consts.compositionTypes.none;
            // Timelines pass the last sibling tween if it belongs to the same timeline
            // Standalone animations only pass prevTween when the property has multiple keyframes
            const tailTween = tweenComposition !== consts.compositionTypes.none ? targets.getReplaceLookups(target)[propName] : null;
            const prevSiblingTween = parent && tailTween && tailTween.parent.parent === parent ? tailTween : prevTween;
            // Sample the previous child where the tween starts, before its delay for a delay function and with it for the value functions.
            const isSampled = prevSiblingTween && prevSiblingTween.parent !== this;
            let sampledTime = isSampled ? parent.sampleAtCut(prevSiblingTween, this, lastTweenChangeEndTime) : NaN;
            // Default delay value should only be applied to the first tween
            let tweenDelay = helpers.toMs(values.getFunctionValue(values.setValue(key?.delay, (!tweenIndex ? tDelay : 0)), target, ti, tl, prevSiblingTween));
            if (isSampled) sampledTime = parent.sampleAtCut(prevSiblingTween, this, lastTweenChangeEndTime + tweenDelay, sampledTime);
            const rawToValue = isFirstFrameValues ? firstToValue : key ? key.to : keyframe;
            let toFunc = isFirstFrameValues ? null : values.getValueResolver(rawToValue, target, ti, tl, prevSiblingTween);
            let computedToValue = toFunc ? toFunc() : rawToValue;

            let tweenToValue;
            // Allows function based values to return an object syntax value ({to: v})
            if (!isFirstFrameValues && helpers.isObj(computedToValue) && !helpers.isUnd(computedToValue.to)) {
              // Keep the delay read before the call when the keyframe sets none, so a delay function runs once.
              tweenDelay = helpers.isUnd(computedToValue.delay) && helpers.isUnd(key?.delay) ? tweenDelay : helpers.toMs(values.getFunctionValue(values.setValue(computedToValue.delay, !tweenIndex ? tDelay : 0), target, ti, tl, prevSiblingTween));
              // Sample again at the delay of the object, and call the function again when the sample moves.
              if (isSampled && parent.sampleAtCut(prevSiblingTween, this, lastTweenChangeEndTime + tweenDelay, sampledTime) !== sampledTime && toFunc) computedToValue = toFunc();
              key = computedToValue;
              tweenToValue = computedToValue.to;
            } else {
              tweenToValue = computedToValue;
            }
            const rawFromValue = key?.from;
            let fromFunc = values.getValueResolver(rawFromValue, target, ti, tl, prevSiblingTween);
            const tweenFromValue = fromFunc ? fromFunc() : rawFromValue;
            const easeToParse = key?.ease || tEasing;

            const easeFunctionResult = values.getFunctionValue(easeToParse, target, ti, tl, prevSiblingTween);
            const keyEasing = helpers.isFnc(easeFunctionResult) || helpers.isStr(easeFunctionResult) ? easeFunctionResult : easeToParse;

            const hasSpring = !helpers.isUnd(keyEasing) && !helpers.isUnd(/** @type {Spring} */(keyEasing).ease);
            const tweenEasing = hasSpring ? /** @type {Spring} */(keyEasing).ease : keyEasing;
            // Calculate default individual keyframe duration by dividing the tl of keyframes
            const tweenDuration = hasSpring ? /** @type {Spring} */(keyEasing)._settlingDuration : helpers.toMs(values.getFunctionValue(values.setValue(key?.duration, (l > 1 ? getKeyframeDuration(values.getFunctionValue(tDuration, target, ti, tl, prevSiblingTween), tweenIndex, l) : tDuration)), target, ti, tl, prevSiblingTween));
            const hasFromValue = !helpers.isUnd(tweenFromValue);
            const hasToValue = isFirstFrameValues || !helpers.isUnd(tweenToValue);
            const isFromToArray = helpers.isArr(tweenToValue);
            const isFromToValue = isFirstFrameValues || isFromToArray || (hasFromValue && hasToValue);
            // prevTween skips muted keyframes, so only the index tells a first keyframe from a later one.
            const tweenStartTime = tweenIndex ? lastTweenChangeEndTime + tweenDelay : tweenDelay;

            // Force a onRender callback if the animation contains at least one from value and autoplay is set to false
            if (!shouldTriggerRender && !tweenMuted && (hasFromValue || isFromToArray || isFirstFrameValues)) shouldTriggerRender = 1;

            let prevSibling = prevTween;
            if (!prevTween && tweenComposition !== consts.compositionTypes.none) prevSibling = composition.getPreviousSibling(target, propName, this, tweenStartTime);

            // Decompose values
            /** @type {valueTypes} */
            let fromType, toType;
            /** @type {Number} */
            let fromNumber, toNumber;
            /** @type {String} */
            let fromUnit, toUnit, fromOperator, toOperator;
            /** @type {TweenDecomposedValue['d']} */
            let fromNumbers, toNumbers;
            /** @type {TweenDecomposedValue['s']} */
            let fromStrings, toStrings;
            /** @type {InlineValueStore['value']} */
            let inlineValue = consts.noOriginalValueSymbol;
            let toValue = tweenToValue;
            if (isFromToValue) {
              const fromValue = isFirstFrameValues ? firstFromValue : isFromToArray ? tweenToValue[0] : tweenFromValue;
              const fromValueFunc = isFirstFrameValues || isFromToArray ? values.getValueResolver(fromValue, target, ti, tl, prevSiblingTween) : null;
              if (fromValueFunc) fromFunc = fromValueFunc;
              const resolvedFromValue = fromValueFunc ? fromValueFunc() : fromValue;
              ({ t: fromType, n: fromNumber, u: fromUnit, o: fromOperator, d: fromNumbers, s: fromStrings } = values.decomposeRawValue(resolvedFromValue));
              toValue = isFirstFrameValues ? firstToValue : isFromToArray ? tweenToValue[1] : tweenToValue;
              // Share the resolver of a set value, so refresh resolves the value once for both ends.
              const toValueFunc = isSetValue ? fromValueFunc : isFirstFrameValues || isFromToArray ? values.getValueResolver(toValue, target, ti, tl, prevSiblingTween) : null;
              if (toValueFunc) toFunc = toValueFunc;
              toValue = isSetValue ? resolvedFromValue : toValueFunc ? toValueFunc() : toValue;
              ({ t: toType, n: toNumber, u: toUnit, o: toOperator, d: toNumbers, s: toStrings } = values.decomposeRawValue(toValue));
              // Needed to force an inline style registration
              // Capture originalValue only once so later keyframes do not replace the value used for restoration.
              const originalValue = prevTween ? undefined : values.getOriginalAnimatableValue(target, propName, tweenType, inlineValueStore);
              if (!prevTween) {
                inlineValue = inlineValueStore.value;
              }
              if (fromType === consts.valueTypes.NUMBER) {
                if (!prevSibling) values.decomposeRawValue(originalValue);
                if ((prevSibling ? prevSibling._valueType : values.decomposedOriginalValue.t) === consts.valueTypes.UNIT) {
                  fromType = consts.valueTypes.UNIT;
                  fromUnit = prevSibling ? prevSibling._unit : values.decomposedOriginalValue.u;
                }
              }
            } else {
              if (hasToValue) {
                values.decomposeRawValue(tweenToValue);
              } else if (prevTween) {
                values.decomposeTweenValue(prevTween);
              } else {
                // No need to get and parse the original value if the tween is part of a timeline and has a previous sibling part of the same timeline
                const useSibling = parent && prevSibling && prevSibling.parent.parent === parent;
                const originalValue = useSibling ? prevSibling._value : values.getOriginalAnimatableValue(target, propName, tweenType, inlineValueStore);
                if (!useSibling) {
                  inlineValue = inlineValueStore.value;
                }
                values.decomposeRawValue(originalValue);
              }
              ({ t: toType, n: toNumber, u: toUnit, o: toOperator, d: toNumbers, s: toStrings } = values.decomposedOriginalValue);
              if (hasFromValue) {
                values.decomposeRawValue(tweenFromValue);
              } else if (prevTween) {
                values.decomposeTweenValue(prevTween);
              } else {
                // No need to get and parse the original value if the tween is part of a timeline and has a previous sibling part of the same timeline
                const useSibling = parent && prevSibling && prevSibling.parent.parent === parent;
                const originalValue = useSibling ? prevSibling._value : values.getOriginalAnimatableValue(target, propName, tweenType, inlineValueStore);
                if (!useSibling) {
                  inlineValue = inlineValueStore.value;
                }
                values.decomposeRawValue(originalValue);
              }
              ({ t: fromType, n: fromNumber, u: fromUnit, o: fromOperator, d: fromNumbers, s: fromStrings } = values.decomposedOriginalValue);
            }

            // Apply operators
            if (fromOperator) {
              let originalNumber;
              if (!prevSibling) {
                const originalValue = values.getOriginalAnimatableValue(target, propName, tweenType, inlineValueStore);
                inlineValue = inlineValueStore.value;
                originalNumber = values.decomposeRawValue(originalValue).n;
              } else {
                originalNumber = prevSibling._toNumber;
              }
              fromNumber = values.getRelativeValue(originalNumber, fromNumber, fromOperator);
            }

            if (toOperator) {
              // A set value is its own from value, so its operator applies once.
              toNumber = isSetValue ? fromNumber : values.getRelativeValue(fromNumber, toNumber, toOperator);
            }

            // Values homogenization in cases of type difference between "from" and "to"
            if (fromType !== toType) {
              if (fromType === consts.valueTypes.COMPLEX || toType === consts.valueTypes.COMPLEX) {
                if (fromType === consts.valueTypes.COMPLEX) {
                  toStrings = helpers.cloneArray(fromStrings);
                  toNumbers = fromNumbers.map(() => toNumber);
                } else {
                  fromStrings = helpers.cloneArray(toStrings);
                  fromNumbers = toNumbers.map(() => fromNumber);
                }
                fromType = toType = consts.valueTypes.COMPLEX;
              } else if (fromType === consts.valueTypes.UNIT || toType === consts.valueTypes.UNIT) {
                if (fromType === consts.valueTypes.UNIT) toUnit = fromUnit;
                else fromUnit = toUnit;
                fromType = toType = consts.valueTypes.UNIT;
              } else {
                // Default to opaque black so a number side never drags alpha to transparent.
                if (fromType === consts.valueTypes.COLOR) toNumbers = [0, 0, 0, 1];
                else fromNumbers = [0, 0, 0, 1];
                fromType = toType = consts.valueTypes.COLOR;
              }
            }

            // Unit conversion
            if (fromUnit !== toUnit) {
              if (toUnit) {
                fromNumber = units.convertValueUnit(/** @type {DOMTarget} */(target), fromNumber, fromUnit, toUnit, fromType);
                fromUnit = toUnit;
              } else {
                toNumber = units.convertValueUnit(/** @type {DOMTarget} */(target), toNumber, toUnit, fromUnit, toType);
                toUnit = fromUnit;
              }
            }

            // Fill in non existing complex values
            if (toNumbers && fromNumbers && (toNumbers.length !== fromNumbers.length)) {
              // TODO: Check if n should be used instead of 0 for default complex values
              if (fromNumbers.length > toNumbers.length) {
                toNumbers = fromNumbers.map((/** @type {Number} */_, /** @type {Number} */i) => helpers.isUnd(toNumbers[i]) ? 0 : toNumbers[i]);
                toStrings = helpers.cloneArray(fromStrings);
              } else {
                fromNumbers = toNumbers.map((/** @type {Number} */_, /** @type {Number} */i) => helpers.isUnd(fromNumbers[i]) ? 0 : fromNumbers[i]);
                fromStrings = helpers.cloneArray(toStrings);
              }
            }

            // Modifiers are treated differently and don't accept function based value to prevent having to pass a function wrapper
            // A boolean stays a boolean on a target that holds script values. CSS has no boolean, a style keeps 1 and 0.
            const tweenModifier = key?.modifier || (typeof toValue === 'boolean' && (tweenType === consts.tweenTypes.OBJECT || tweenType === consts.tweenTypes.ATTRIBUTE) ? toBoolean : tModifier);

            // Tween factory

            const tweenUpdateDuration = tweenDuration || consts.minValue;

            // Resolve the adapter setter once so render skips the lookup per frame.
            const tweenSetter = adapterProp ? adapterProp.set : null;

            // Rounding is necessary here to minimize floating point errors of decimal times
            lastTweenChangeEndTime = helpers.round(tweenStartTime + tweenUpdateDuration, 7);

            /** @type {Tween} */
            const tween = {
              parent: this,
              property: propName,
              target: target,
              _value: null,
              _toFunc: toFunc,
              // Store noop in _fromFunc for a literal start value so no tween needs a _hasFromValue field.
              _fromFunc: fromFunc || (hasFromValue || isFromToArray || isFirstFrameValues ? consts.noop : null),
              _ease: parser.parseEase(tweenEasing),
              _fromNumbers: fromNumbers ? helpers.cloneArray(fromNumbers) : consts.emptyArray,
              _toNumbers: toNumbers ? helpers.cloneArray(toNumbers) : consts.emptyArray,
              _strings: toStrings ? helpers.cloneArray(toStrings) : consts.emptyArray,
              _fromNumber: fromNumber,
              _toNumber: toNumber,
              _numbers: fromNumbers ? helpers.cloneArray(fromNumbers) : consts.emptyArray, // For additive tween and animatables
              _number: fromNumber, // For additive tween and animatables
              _unit: toUnit,
              _modifier: tweenModifier,
              _currentTime: 0,
              _startTime: tweenStartTime,
              _updateDuration: tweenUpdateDuration,
              _changeDuration: tweenUpdateDuration,
              // NOTE: Investigate bit packing to stores ENUM / BOOL
              _tweenType: tweenType,
              _setter: tweenSetter,
              _valueType: toType,
              // Encode muting in fields the render gate reads, so render needs no mute check.
              _composition: tweenMuted ? consts.compositionTypes.muted : tweenComposition,
              _isOverridden: tweenMuted ? consts.overrideTypes.PERMANENT : consts.overrideTypes.NONE,
              _keyStart: prevKeyTween && tweenComposition !== consts.compositionTypes.blend ? tweenStartTime : -Infinity,
              _keyEnd: Infinity,
              _prevSibling: null, // The previous owner of the property in a timeline, or the blend tween added before this one
              _inlineValue: inlineValue,
              _prev: null,
              _next: null,
            };

            if (tweenComposition !== consts.compositionTypes.none) {
              composition.composeTween(tween);
            }

            // Pre-compute the tween end value for function-based value chaining (ie morphTo / scrambleText in keyframe arrays and timelines)
            if (!tweenMuted) {
              const vt = tween._valueType;
              if (vt === consts.valueTypes.COMPLEX) {
                tween._value = values.composeComplexValue(tween, 1, -1);
              } else if (vt === consts.valueTypes.UNIT) {
                tween._value = `${tweenModifier(tween._toNumber)}${tween._unit}`;
              } else if (vt === consts.valueTypes.COLOR) {
                tween._value = `rgba(${helpers.round(tweenModifier(toNumbers[0]), 0)},${helpers.round(tweenModifier(toNumbers[1]), 0)},${helpers.round(tweenModifier(toNumbers[2]), 0)},${tweenModifier(toNumbers[3])})`;
              } else {
                tween._value = tweenModifier(tween._toNumber);
              }
            }

            if (!firstTween) firstTween = tween;

            if (!tweenMuted) {
              prevTween = tween;
              // Hold the keyframe before a blend keyframe until the next one that replaces it, a blend adds to the property at every time.
              if (tweenComposition !== consts.compositionTypes.blend) {
                if (prevKeyTween) prevKeyTween._keyEnd = tweenStartTime;
                prevKeyTween = tween;
              }
            }

            helpers.addChild(this, tween);

          }

          // Update animation timings with the added tweens properties

          if (firstTween && (isNaN(iterationDelay) || firstTween._startTime < iterationDelay)) {
            iterationDelay = firstTween._startTime;
          }

          if (isNaN(iterationDuration) || lastTweenChangeEndTime > iterationDuration) {
            iterationDuration = lastTweenChangeEndTime;
          }

        }

      }

    }

    if (!targetsLength) {
      console.warn(`No target found. Make sure the element you're trying to animate is accessible before creating your animation.`);
    }

    if (iterationDelay) {
      helpers.forEachChildren(this, (/** @type {Tween} */tween) => {
        tween._startTime -= iterationDelay;
        tween._keyStart -= iterationDelay;
        tween._keyEnd -= iterationDelay;
      });
      iterationDuration = helpers.round(iterationDuration - iterationDelay, 7);
    }

    // Prevents iterationDuration to be NaN if no valid animatable props have been provided
    // Prevents _iterationCount to be NaN if no valid animatable props have been provided
    if (!iterationDuration) {
      iterationDuration = consts.minValue;
      this.iterationCount = 0;
    }
    /** @type {TargetsArray} */
    this.targets = parsedTargets;
    /** @type {String|Number} */
    this.id = !helpers.isUnd(id) ? id : JSAnimationId;
    /** @type {Number} */
    this._duration = iterationDuration === consts.minValue ? consts.minValue : helpers.getTotalDuration(iterationDuration, this._loopDelay, this.iterationCount);
    // Swap onRender for noop once so render never tests a mute flag.
    /** @type {Callback<this>} */
    this.onRender = animationMuted ? consts.noop : onRender || animDefaults.onRender;
    // Initialize the tweens in a module function, more constructor code can move setup to a slower V8 tier.
    initTweens(this, iterationDuration);
    /** @type {Number} */
    this._delay = iterationDelay || 0;
    // NOTE: I'm keeping delay values separated from offsets in timelines because delays can override previous tweens and it could be confusing to debug a timeline with overridden tweens and no associated visible delays.
    // this._delay = parent ? 0 : iterationDelay;
    // this._offset += parent ? iterationDelay : 0;
    /** @type {Number} */
    this._iterationDuration = iterationDuration;

    if (!this._autoplay && shouldTriggerRender) this.onRender(this);
  }

  /**
   * @return {this}
   */
  refresh() {
    refreshTweens(this);
    // Compose the timeline again so its later children start from the new values.
    if (this.parent) /** @type {Timeline} */(this.parent).refreshTakeovers();
    return this;
  }

  /**
   * @param  {Number} newDuration
   * @return {this}
   */
  stretch(newDuration) {
    // Update the timeline of a child that stretches alone, a stretched timeline updates itself after its children.
    if (!helpers.isUnd(stretchAnimation(this, helpers.normalizeTime(helpers.toMs(newDuration)))) && this.parent) /** @type {Timeline} */(this.parent).updateDurationAndTakeovers();
    return this;
  }

  /**
   * Cancel the animation and revert all the values affected by this animation to their original state
   * @param {Boolean} [render] Pass false to restore the values without rendering the animation at 0
   * @return {this}
   */
  revert(render = true) {
    super.revert(render);
    return styles.revertValues(this);
  }

}

/**
 * @param {TargetsParam} targets
 * @param {AnimationParams} parameters
 * @return {JSAnimation}
 */
const animate = (targets, parameters) => {
  if (globals.globals.editor) {
    return globals.globals.editor.addAnimation(targets, parameters);
  } else {
    return new JSAnimation(targets, parameters).init();
  }
};

exports.JSAnimation = JSAnimation;
exports.animate = animate;
exports.refreshTweens = refreshTweens;
exports.stretchAnimation = stretchAnimation;
