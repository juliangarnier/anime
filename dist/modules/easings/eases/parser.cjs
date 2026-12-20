/**
 * Anime.js - easings - CJS
 * @version v5.1.0
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var consts = require('../../core/consts.cjs');
var helpers = require('../../core/helpers.cjs');
var none = require('../none.cjs');
var globals = require('../../core/globals.cjs');

/**
 * @import {
 *   EasingFunction,
 *   EasingFunctionWithParams,
 *   EasingParam,
 *   BackEasing,
 *   ElasticEasing,
 *   PowerEasing,
 * } from '../../types/index.js'
*/

/**
 * @param  {Number} p
 * @return {EasingFunction}
 */
const easeInPower = p => t => helpers.pow(t, p);

/** @type {EasingFunction} */
const easeInExpo = t => (helpers.pow(2, 10 * t) - 1) / 1023;

/**
 * @callback EaseType
 * @param {EasingFunction} Ease
 * @return {EasingFunction}
 */

/** @type {Record<String, EaseType>} */
const easeTypes = {
  in: easeIn => easeIn,
  out: easeIn => t => 1 - easeIn(1 - t),
  inOut: easeIn => t => t < .5 ? easeIn(t * 2) / 2 : 1 - easeIn(t * -2 + 2) / 2,
  outIn: easeIn => t => t < .5 ? (1 - easeIn(1 - t * 2)) / 2 : (easeIn(t * 2 - 1) + 1) / 2,
};

// Keep the power eases on their own ease types, so their easeIn call sees one kind of ease and stays inlined.
// Call easeIn from one place in each type, V8 leaves one of two calls out of line and that call allocates its numbers.
/** @type {Record<String, EaseType>} */
const powerEaseTypes = {
  in: easeIn => easeIn,
  out: easeIn => t => 1 - easeIn(1 - t),
  inOut: easeIn => t => {
    const eased = easeIn(t < .5 ? t * 2 : t * -2 + 2);
    return t < .5 ? eased / 2 : 1 - eased / 2;
  },
  outIn: easeIn => t => {
    const eased = easeIn(t < .5 ? 1 - t * 2 : t * 2 - 1);
    return t < .5 ? (1 - eased) / 2 : (eased + 1) / 2;
  },
};

/** @type {Record<String, Number>} */
const powers = {
  Quad: 2,
  Cubic: 3,
  Quart: 4,
  Quint: 5,
};

/**
 * Easing functions adapted and simplified from https://robertpenner.com/easing/
 * (c) 2001 Robert Penner
 */

const halfPI = helpers.PI / 2;
const doublePI = helpers.PI * 2;

/** @type {Record<String, EasingFunctionWithParams|EasingFunction>} */
const easeInFunctions = {
  /** @type {EasingFunction} */
  Sine: t => 1 - helpers.cos(t * halfPI),
  /** @type {EasingFunction} */
  Circ: t => 1 - helpers.sqrt(1 - t * t),
  Expo: easeInExpo,
  /** @type {EasingFunction} */
  Bounce: t => {
    let pow2, b = 4;
    while (t < ((pow2 = helpers.pow(2, --b)) - 1) / 11 && b);
    return 1 / helpers.pow(4, 3 - b) - 7.5625 * helpers.pow((pow2 * 3 - 2) / 22 - t, 2);
  },
  /** @type {BackEasing} */
  Back: (overshoot = 1.7) => t => (+overshoot + 1) * t * t * t - +overshoot * t * t,
  /** @type {ElasticEasing} */
  Elastic: (amplitude = 1, period = .3) => {
    const a = helpers.clamp(+amplitude, 1, 10);
    const p = helpers.clamp(+period, consts.minValue, 2);
    const s = (p / doublePI) * helpers.asin(1 / a);
    const e = doublePI / p;
    return t => -a * easeInExpo(t) * helpers.sin(((1 - t) - s) * e);
  }
};

/**
 * @typedef  {Object} EasesFunctions
 * @property {EasingFunction} linear
 * @property {EasingFunction} none
 * @property {PowerEasing} in
 * @property {PowerEasing} out
 * @property {PowerEasing} inOut
 * @property {PowerEasing} outIn
 * @property {EasingFunction} inQuad
 * @property {EasingFunction} outQuad
 * @property {EasingFunction} inOutQuad
 * @property {EasingFunction} outInQuad
 * @property {EasingFunction} inCubic
 * @property {EasingFunction} outCubic
 * @property {EasingFunction} inOutCubic
 * @property {EasingFunction} outInCubic
 * @property {EasingFunction} inQuart
 * @property {EasingFunction} outQuart
 * @property {EasingFunction} inOutQuart
 * @property {EasingFunction} outInQuart
 * @property {EasingFunction} inQuint
 * @property {EasingFunction} outQuint
 * @property {EasingFunction} inOutQuint
 * @property {EasingFunction} outInQuint
 * @property {EasingFunction} inSine
 * @property {EasingFunction} outSine
 * @property {EasingFunction} inOutSine
 * @property {EasingFunction} outInSine
 * @property {EasingFunction} inCirc
 * @property {EasingFunction} outCirc
 * @property {EasingFunction} inOutCirc
 * @property {EasingFunction} outInCirc
 * @property {EasingFunction} inExpo
 * @property {EasingFunction} outExpo
 * @property {EasingFunction} inOutExpo
 * @property {EasingFunction} outInExpo
 * @property {EasingFunction} inBounce
 * @property {EasingFunction} outBounce
 * @property {EasingFunction} inOutBounce
 * @property {EasingFunction} outInBounce
 * @property {BackEasing} inBack
 * @property {BackEasing} outBack
 * @property {BackEasing} inOutBack
 * @property {BackEasing} outInBack
 * @property {ElasticEasing} inElastic
 * @property {ElasticEasing} outElastic
 * @property {ElasticEasing} inOutElastic
 * @property {ElasticEasing} outInElastic
 */

/**
 * The built in easing functions, used by name like eases.outQuad or called like eases.out(2). The
 * standalone easings spring, cubicBezier, steps, irregular and linear are imported individually.
 * @type {EasesFunctions}
 */
const eases = (/*#__PURE__ */ (() => {
  /** @type {Record<String, Function>} */
  const list = { linear: none.none, none: none.none };
  for (let type in easeTypes) {
    const powerEaseType = powerEaseTypes[type];
    // Wrap the factory eases for the editor, the wrapper runs at the call so the curve stays raw.
    // Use the plain eases directly so they stay raw.
    list[type] = globals.makeTweakable('Ease', type, (p = 1.68) => powerEaseType(easeInPower(+p)));
    for (let name in powers) {
      list[type + name] = powerEaseType(easeInPower(powers[name]));
    }
    for (let name in easeInFunctions) {
      const easeIn = easeInFunctions[name];
      const easeType = easeTypes[type];
      list[type + name] = /** @type {EasingFunctionWithParams|EasingFunction} */(
        name === 'Back' || name === 'Elastic' ?
        globals.makeTweakable('Ease', type + name, (a, b) => easeType(/** @type {EasingFunctionWithParams} */(easeIn)(a, b))) :
        easeType(/** @type {EasingFunction} */(easeIn))
      );
    }
  }
  return /** @type {EasesFunctions} */(list);
})());

/** @type {Record<String, EasingFunction>} */
const easesLookups = Object.create(null);

/**
 * Returns the easing function of an ease string like 'outQuad' or 'out(3)'. A string with no
 * built in ease, like 'steps(4)', returns eases.none, a linear ease.
 * @param  {String} string
 * @return {EasingFunction}
 */
const parseEaseString = (string) => {
  if (easesLookups[string]) return easesLookups[string];
  const split = string.slice(0, -1).split('(');
  const hasParams = split.length > 1;
  const name = hasParams ? split[0] : string;
  const ease = Object.hasOwn(eases, name) && eases[name];
  const isFactory = easeTypes[name] || name.includes('Back') || name.includes('Elastic');
  if (!ease || hasParams && !isFactory) return none.none;
  return easesLookups[string] = isFactory ? ease(...(hasParams ? split[1].split(',') : [])) : ease;
};

/**
 * @param  {EasingParam} ease
 * @return {EasingFunction}
 */
const parseEase = ease => helpers.isFnc(ease) ? ease : helpers.isStr(ease) ? parseEaseString(/** @type {String} */(ease)) : none.none;

exports.easeTypes = easeTypes;
exports.eases = eases;
exports.parseEase = parseEase;
exports.parseEaseString = parseEaseString;
