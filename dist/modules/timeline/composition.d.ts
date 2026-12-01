export function updateTimelineTakeovers(timeline: Timeline, time: number): void;
export function getCutTime(animation: JSAnimation, tweenStartTime: number): number;
export function sampleTween(tween: Tween, time: number, isSampled?: boolean): Tween;
export function removeTimelineTakeover(tween: Tween): void;
export function getPreviousTimelineSibling(sibling: Tween, cutTime: number): Tween;
export function addTimelineTakeover(tween: Tween, prevSibling: Tween, tweenStartTime: number): void;
export function renderChangedOwners(timeline: Timeline, muteCallbacks: number): number;
export function rebuildTimelineTakeovers(timeline: Timeline): void;
export type Takeover = {
    time: number;
    /**
     * The first keyframe that takes the property, its _prevSibling is the tween that it takes it from
     */
    tween: Tween;
};
import type { Timeline } from './timeline.js';
import type { JSAnimation } from '../animation/animation.js';
import type { Tween } from '../types/index.js';
