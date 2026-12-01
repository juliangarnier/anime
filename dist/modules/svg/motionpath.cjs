/**
 * Anime.js - svg - CJS
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var consts = require('../core/consts.cjs');
var helpers$1 = require('../core/helpers.cjs');
var helpers = require('./helpers.cjs');

/**
 * @import {
 *   TargetsParam,
 *   FunctionValue,
 *   TweenObjectValue,
 *   TweenModifier,
 * } from '../types/index.js'
*/

// Motion path animation

/**
 * @param {Number} totalLength
 * @param {Number} progress
 * @param {Number} lookup
 * @param {Boolean} shouldClamp
 * @return {Number}
 */
const getLengthOnPath = (totalLength, progress, lookup, shouldClamp) => {
  const point = progress + lookup;
  return shouldClamp
    ? Math.max(0, Math.min(point, totalLength)) // Clamp between 0 and totalLength
    : (point % totalLength + totalLength) % totalLength; // Wrap around
};

/**
 * @param {SVGGeometryElement} $path
 * @param {String} pathProperty
 * @param {Number} offset
 * @param {{
 *   length: Number,
 *   point: DOMPoint,
 * }} xLookup
 * @return {FunctionValue}
 */
const getPathProgress = ($path, pathProperty, offset, xLookup) => {
  return $el => {
    const totalLength = +($path.getTotalLength());
    const inSvg = $el[consts.isSvgSymbol];
    const ctm = $path.getCTM();
    const shouldClamp = offset === 0;
    /** @type {TweenObjectValue} */
    return {
      from: 0,
      to: totalLength,
      /** @type {TweenModifier} */
      modifier: progress => {
        const offsetLength = offset * totalLength;
        const newProgress = progress + offsetLength;
        if (pathProperty === 'a') {
          const p0 = $path.getPointAtLength(getLengthOnPath(totalLength, newProgress, -1, shouldClamp));
          const p1 = $path.getPointAtLength(getLengthOnPath(totalLength, newProgress, 1, shouldClamp));
          return helpers$1.atan2(p1.y - p0.y, p1.x - p0.x) * 180 / helpers$1.PI;
        } else {
          const length = getLengthOnPath(totalLength, newProgress, 0, shouldClamp);
          // Read the point of x on each call so a path that changes is followed, y shares it at the same length.
          if (pathProperty === 'x') {
            xLookup.length = length;
            xLookup.point = $path.getPointAtLength(length);
          }
          const p = length === xLookup.length ? xLookup.point : $path.getPointAtLength(length);
          return pathProperty === 'x' ?
            inSvg || !ctm ? p.x : p.x * ctm.a + p.y * ctm.c + ctm.e :
            inSvg || !ctm ? p.y : p.x * ctm.b + p.y * ctm.d + ctm.f
        }
      }
    }
  }
};

/**
 * @param {TargetsParam} path
 * @param {Number} [offset=0]
 */
const createMotionPath = (path, offset = 0) => {
  const $path = helpers.getPath(path);
  if (!$path) return;
  const xLookup = { length: NaN, point: /** @type {DOMPoint} */(null) };
  return {
    translateX: getPathProgress($path, 'x', offset, xLookup),
    translateY: getPathProgress($path, 'y', offset, xLookup),
    rotate: getPathProgress($path, 'a', offset, xLookup),
  }
};

exports.createMotionPath = createMotionPath;
