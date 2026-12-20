export class Timeline extends Timer {
    /**
     * @param {TimelineParams} [parameters]
     */
    constructor(parameters?: TimelineParams);
    /** @type {Tickable} */
    _head: Tickable;
    /** @type {Tickable} */
    _tail: Tickable;
    /** @type {Record<String, Number>} */
    labels: Record<string, number>;
    /** @type {DefaultsParams} */
    defaults: DefaultsParams;
    /** @type {Boolean} */
    composition: boolean;
    /** @type {Callback<this>} */
    onRender: Callback<this>;
    _ease: import("../types/index.js").EasingFunction;
    /** @type {Array<Takeover>} */
    _takeovers: Array<Takeover>;
    /** @type {Number} */
    _takeoverIndex: number;
    /** @type {Array<Tween>} */
    _changedOwners: Array<Tween>;
    /**
     * @overload
     * @param {TargetsParam} a1
     * @param {AnimationParams} a2
     * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [a3]
     * @return {this}
     *
     * @overload
     * @param {TimerParams} a1
     * @param {TimelinePosition} [a2]
     * @return {this}
     *
     * @param {TargetsParam|TimerParams} a1
     * @param {TimelinePosition|AnimationParams} a2
     * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [a3]
     */
    add(a1: TargetsParam, a2: AnimationParams, a3?: TimelinePosition | StaggerFunction<number | string> | TweakRegister): this;
    /**
     * @overload
     * @param {TargetsParam} a1
     * @param {AnimationParams} a2
     * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [a3]
     * @return {this}
     *
     * @overload
     * @param {TimerParams} a1
     * @param {TimelinePosition} [a2]
     * @return {this}
     *
     * @param {TargetsParam|TimerParams} a1
     * @param {TimelinePosition|AnimationParams} a2
     * @param {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [a3]
     */
    add(a1: TimerParams, a2?: TimelinePosition): this;
    /**
     * Schedules a timer or animation on this timeline. Pass a target, an array of targets,
     * or an object with `target`, optional `id`, and optional `muted` properties.
     * @param {TimelineSyncTarget|Array<TimelineSyncTarget>|TimelineSyncParams} [synced]
     * @param {TimelinePosition|StaggerFunction<Number|String>} [position]
     * @return {this}
     */
    sync(synced?: TimelineSyncTarget | Array<TimelineSyncTarget> | TimelineSyncParams, position?: TimelinePosition | StaggerFunction<number | string>): this;
    /**
     * @param  {TargetsParam} targets
     * @param  {SetParams} parameters
     * @param  {TimelinePosition|StaggerFunction<Number|String>|TweakRegister} [position]
     * @return {this}
     */
    set(targets: TargetsParam, parameters: SetParams, position?: TimelinePosition | StaggerFunction<number | string> | TweakRegister): this;
    /**
     * Schedules a callback at a timeline position. Pass a callback directly or an object
     * with `callback`, optional `id`, and optional `muted` properties.
     * @param {Callback<this, void>|TimelineCallParams<this>} callback
     * @param {TimelinePosition} [position]
     * @return {this}
     */
    call(callback: Callback<this, void> | TimelineCallParams<this>, position?: TimelinePosition): this;
    /**
     * Names a timeline position for use in later additions. Reusing a name updates its position.
     * @param {String} labelName
     * @param {TimelinePosition} [position]
     * @return {this}
     */
    label(labelName: string, position?: TimelinePosition): this;
    /**
     * @param  {TargetsParam} targets
     * @param  {String} [propertyName]
     * @return {this}
     */
    remove(targets: TargetsParam, propertyName?: string): this;
    /**
     * @param  {Number} newDuration
     * @return {this}
     */
    stretch(newDuration: number): this;
    /**
     * @return {this}
     */
    refresh(): this;
    /**
     * @param  {Boolean} [softReset]
     * @return {this}
     */
    reset(softReset?: boolean): this;
    /**
     * @param {Boolean} [render] Pass false to restore the values without rendering the timeline at 0
     * @return {this}
     */
    revert(render?: boolean): this;
}
export function createTimeline(parameters?: TimelineParams): Timeline;
import { Timer } from '../timer/timer.js';
import type { Tickable } from '../types/index.js';
import type { DefaultsParams } from '../types/index.js';
import type { Callback } from '../types/index.js';
import type { Takeover } from './composition.js';
import type { Tween } from '../types/index.js';
import type { TargetsParam } from '../types/index.js';
import type { AnimationParams } from '../types/index.js';
import type { TimelinePosition } from '../types/index.js';
import type { StaggerFunction } from '../types/index.js';
import type { TweakRegister } from '../types/index.js';
import type { TimerParams } from '../types/index.js';
import type { TimelineSyncTarget } from '../types/index.js';
import type { TimelineSyncParams } from '../types/index.js';
import type { SetParams } from '../types/index.js';
import type { TimelineCallParams } from '../types/index.js';
import { tickModes } from '../core/consts.js';
import { JSAnimation } from '../animation/animation.js';
import type { TimelineParams } from '../types/index.js';
