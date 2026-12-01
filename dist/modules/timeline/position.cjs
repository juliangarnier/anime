/**
 * Anime.js - timeline - CJS
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var consts = require('../core/consts.cjs');
var helpers = require('../core/helpers.cjs');
var values = require('../core/values.cjs');

/**
 * @import {
 *   Tickable,
 *   Renderable,
 *   TimelinePosition,
 * } from '../types/index.js'
*/

/**
 * @import {
 *   Timeline,
 * } from './timeline.js'
*/

/**
 * @param {Timeline} timeline
 * @param {Number} [duration]
 */
const updateTimelineDuration = (timeline, duration) => {
  if (helpers.isUnd(duration)) {
    duration = 0;
    for (let child = /** @type {Renderable} */(timeline._head); child; child = child._next) {
      const end = child._offset + child._delay + child._duration;
      if (end > duration) duration = end;
    }
  }
  // Keep a duration below the rounding precision, a timeline stretched to 0 keeps a duration to divide by.
  timeline._iterationDuration = duration = helpers.roundTime(duration);
  timeline._duration = helpers.getTotalDuration(duration, timeline._loopDelay, timeline.iterationCount);
  if (timeline.parent) updateTimelineDuration(timeline.parent);
};

/**
 * Timeline's children offsets positions parser
 * @param  {Timeline} timeline
 * @param  {String} timePosition
 * @return {Number}
 */
const getPrevChildOffset = (timeline, timePosition) => {
  if (helpers.stringStartsWith(timePosition, '<')) {
    const prevAnimation = /** @type {Tickable} */(timeline._tail);
    // Start at 0 without a previous child, so '<' reads no duration of a missing child.
    return prevAnimation ? helpers.round(prevAnimation._offset + prevAnimation._delay + (timePosition[1] === '<' ? 0 : prevAnimation._duration), 7) : 0;
  }
};

/**
 * @param  {Timeline} timeline
 * @param  {TimelinePosition} [timePosition]
 * @return {Number}
 */
const parseTimelinePosition = (timeline, timePosition) => {
  let tlDuration = timeline._iterationDuration;
  if (tlDuration === consts.minValue) tlDuration = 0;
  if (helpers.isUnd(timePosition)) return tlDuration;
  if (helpers.isNum(+timePosition)) return helpers.toMs(+timePosition);
  const timePosStr = /** @type {String} */(timePosition);
  const prevOffset = getPrevChildOffset(timeline, timePosStr);
  const matchedRelativeOperator = consts.relativeValuesExecRgx.exec(timePosStr);
  const split = matchedRelativeOperator ? timePosStr.split(matchedRelativeOperator[0]) : [timePosStr];
  const label = split[0] ? timeline.labels[split[0]] : undefined;
  const offset = !helpers.isUnd(prevOffset) ? prevOffset : helpers.isUnd(label) ? tlDuration : helpers.toMs(label);
  if (!matchedRelativeOperator) return offset;
  const operator = matchedRelativeOperator[0][0];
  // Convert a time operand to ms, a multiplier has no unit.
  return helpers.round(values.getRelativeValue(offset, operator === '*' ? +split[1] : helpers.toMs(+split[1]), operator), 7);
};

exports.parseTimelinePosition = parseTimelinePosition;
exports.updateTimelineDuration = updateTimelineDuration;
