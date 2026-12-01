export const engine: Engine;
declare class Engine extends Clock {
    useDefaultMainLoop: boolean;
    pauseOnDocumentHidden: boolean;
    /** @type {DefaultsParams} */
    defaults: DefaultsParams;
    paused: boolean;
    /** @type {Number|NodeJS.Timeout} */
    reqId: number | NodeJS.Timeout;
    /** @type {Number} */
    _lastTime: number;
    /** @type {Number} */
    _lastStartTime: number;
    /** @type {Boolean} */
    _ticking: boolean;
    /** @param {Number} [time] A timestamp of the performance.now() clock, like the one of requestAnimationFrame */
    update(time?: number): void;
    wake(): this;
    pause(): this;
    resume(): this;
    set timeUnit(unit: "ms" | "s");
    get timeUnit(): "ms" | "s";
    set precision(precision: number);
    get precision(): number;
}
import { Clock } from '../core/clock.js';
import type { DefaultsParams } from '../types/index.js';
export {};
