/**
 * Anime.js - timeline - ESM
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

import { relativeValuesExecRgx, minValue } from '../core/consts.js';
import { isUnd, isNum, toMs, round, roundTime, getTotalDuration, stringStartsWith } from '../core/helpers.js';
import { getRelativeValue } from '../core/values.js';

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
  if (isUnd(duration)) {
    duration = 0;
    for (let child = /** @type {Renderable} */(timeline._head); child; child = child._next) {
      const end = child._offset + child._delay + child._duration;
      if (end > duration) duration = end;
    }
  }
  // Keep a duration below the rounding precision, a timeline stretched to 0 keeps a duration to divide by.
  timeline._iterationDuration = duration = roundTime(duration);
  timeline._duration = getTotalDuration(duration, timeline._loopDelay, timeline.iterationCount);
  if (timeline.parent) updateTimelineDuration(timeline.parent);
};

/**
 * Timeline's children offsets positions parser
 * @param  {Timeline} timeline
 * @param  {String} timePosition
 * @return {Number}
 */
const getPrevChildOffset = (timeline, timePosition) => {
  if (stringStartsWith(timePosition, '<')) {
    const prevAnimation = /** @type {Tickable} */(timeline._tail);
    // Start at 0 without a previous child, so '<' reads no duration of a missing child.
    return prevAnimation ? round(prevAnimation._offset + prevAnimation._delay + (timePosition[1] === '<' ? 0 : prevAnimation._duration), 7) : 0;
  }
};

/**
 * @param  {Timeline} timeline
 * @param  {TimelinePosition} [timePosition]
 * @return {Number}
 */
const parseTimelinePosition = (timeline, timePosition) => {
  let tlDuration = timeline._iterationDuration;
  if (tlDuration === minValue) tlDuration = 0;
  if (isUnd(timePosition)) return tlDuration;
  if (isNum(+timePosition)) return toMs(+timePosition);
  const timePosStr = /** @type {String} */(timePosition);
  const prevOffset = getPrevChildOffset(timeline, timePosStr);
  const matchedRelativeOperator = relativeValuesExecRgx.exec(timePosStr);
  const split = matchedRelativeOperator ? timePosStr.split(matchedRelativeOperator[0]) : [timePosStr];
  const label = split[0] ? timeline.labels[split[0]] : undefined;
  const offset = !isUnd(prevOffset) ? prevOffset : isUnd(label) ? tlDuration : toMs(label);
  if (!matchedRelativeOperator) return offset;
  const operator = matchedRelativeOperator[0][0];
  // Convert a time operand to ms, a multiplier has no unit.
  return round(getRelativeValue(offset, operator === '*' ? +split[1] : toMs(+split[1]), operator), 7);
};

export { parseTimelinePosition, updateTimelineDuration };
