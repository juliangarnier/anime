import {
  svg,
  animate,
  createTimeline,
  stagger,
  utils,
} from 'animejs';

const line = svg.createDrawable('line');

createTimeline({
  id: 'SVG graph loop timeline',
  loop: true,
  defaults: {
    ease: 'inOut(3)',
    duration: 2000,
  }
})
.add('#views', {
  id: 'SVG graph views fade in',
  opacity: [0, 1],
  duration: 500,
}, 0)
.add('#b', {
  id: 'SVG graph bar grow',
  x: [0, 0],
  width: [0, 900],
}, 0)
.add('#count', {
  id: 'SVG graph count up',
  innerHTML: { from:  0 },
  modifier: v => utils.round(v, 0).toLocaleString(),
}, '<<')
.add('#b', {
  id: 'SVG graph bar shrink',
  x: 900,
  width: 0,
  duration: 1500,
}, '+=500')
.add('#views', {
  id: 'SVG graph views fade out',
  opacity: 0,
  duration: 1500,
}, '<<')
.init()
