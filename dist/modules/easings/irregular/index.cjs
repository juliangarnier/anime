/**
 * Anime.js - easings - CJS
 * @version v5.0.0-beta.4
 * @license MIT
 * @copyright 2026 - Julian Garnier
 */

'use strict';

var helpers = require('../../core/helpers.cjs');
var random = require('../../utils/random.cjs');
var factory = require('../linear/factory.cjs');
var globals = require('../../core/globals.cjs');

/**
 * @import {
 *   EasingFunction,
 * } from '../../types/index.js'
*/

/**
 * Generate random steps
 * @param  {Number} [length] - The number of steps
 * @param  {Number} [randomness] - How strong the randomness is
 * @param  {Number|false} [seed] - A number repeats the same steps at each call, false or omitted draws new ones
 * @return {EasingFunction}
 */
const irregularFactory = (length = 10, randomness = 1, seed) => {
  // Keep one step below a length of 2 so the ease still reaches 1.
  const total = helpers.max(length - 1, 1);
  const draw = helpers.isNum(seed) ? random.createSeededRandom(seed, 0, 1, 9) : Math.random;
  const values = [0];
  // Give each step a random speed, so the progress stalls and surges around a constant pace and never holds still or reaches 1 early.
  // Raise each draw to randomness, so a higher randomness makes more slow steps and 0 gives every step the same speed.
  for (let i = 0; i < total; i++) values.push(values[i] + helpers.pow(draw(), randomness));
  const sum = values[total];
  return factory.linearFactory(...values.map(value => value / sum));
};

/** Creates an easing that moves in random steps. */
const irregular = /** @type {typeof irregularFactory} */(globals.makeTweakable('Ease', 'irregular', irregularFactory));

exports.irregular = irregular;
