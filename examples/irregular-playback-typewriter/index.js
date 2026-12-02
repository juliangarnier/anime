import {
  animate,
  createTimeline,
  utils,
  stagger,
  easings,
} from 'animejs';

const $spans = utils.$('span');
const $cursor = utils.$('.cursor');
const keystrokesSteps = $spans.length - 1;
const keystrokesInterval = 125;

createTimeline({
  id: 'Typewriter typing',
  playbackEase: easings.irregular(keystrokesSteps, 2),
})
.set($spans, { opacity: [0, 1] }, stagger(keystrokesInterval))
.add($cursor, {
  id: 'Typewriter cursor advance',
  left: '100%',
  duration: keystrokesSteps * keystrokesInterval,
  ease: easings.steps(keystrokesSteps),
}, 0)
.init();

animate($cursor, {
  id: 'Typewriter cursor blink',
  opacity: 0,
  duration: 750,
  ease: 'inIn(2)',
  loop: true,
  alternate: true,
});
