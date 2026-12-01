export function render(tickable: Timer, time: number, muteCallbacks: number, internalRender: number, tickMode: tickModes): number;
export function tick(tickable: Timer, time: number, muteCallbacks: number, internalRender: number, tickMode: number): void;
export function composeTweenValue(tween: Tween, progress: number): string | number;
import type { Timer } from '../timer/timer.js';
import { tickModes } from './consts.js';
import type { Tween } from '../types/index.js';
