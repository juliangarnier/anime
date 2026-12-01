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
export function irregular(length?: number, randomness?: number, seed?: number | false): EasingFunction;
import type { EasingFunction } from '../../types/index.js';
