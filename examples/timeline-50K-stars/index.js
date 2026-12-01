import { animate, createTimeline, utils, steps, cubicBezier } from 'animejs';

const [$animation] = utils.$('#animation');
const [$button] = utils.$('.star-button');
const [$cursor] = utils.$('.cursor');
const [$count] = utils.$('.count');
const [$label] = utils.$('.label');
const [$star] = utils.$('.star-icon');
const [$starPoly] = utils.$('.star-icon polygon');

const data = {
  count: 1,
  add: 1,
  mult: 0,
}

const increaseCount = (cursor) => {
  $label.innerHTML = `Starred`;
  $starPoly.setAttribute('fill', 'currentColor');
  const $starClone = /** @type {HTMLElement} */($star.cloneNode(true));
  $starClone.classList.add('star-particle');
  $animation.appendChild($starClone);
  const left = /** @type {HTMLElement} */($button).offsetLeft + 4;
  animate($starClone, {
    translateY: { to: utils.random(-175, -225), ease: 'out'},
    translateX: [
      { from: left, to: left + utils.random(-40, 40), ease: 'out'},
      { to: left + utils.random(-40, 40), ease: 'inOut(2)'}
    ],
    color: { from: '#FFDD8E' },
    scale: [1, 1.2, 1, .8],
    ease: 'inOut(2)',
    opacity: 0,
  })
  if (cursor) {
    const $cursorClone = /** @type {HTMLElement} */($cursor.cloneNode(true));
    $animation.appendChild($cursorClone);
    createTimeline()
    .add($cursorClone, {
      x: { to: [utils.random(-250, 250), utils.random(-70, 70)], ease: 'out(3)' },
      y: { to: [utils.random(0, 1) ? -300 : 300, utils.random(0, 10)], ease: 'out(6)' },
      backgroundPosition: { to: '-40px 0px', ease: steps(1), duration: 150 },
      opacity: [0, 1],
      duration: 400,
    })
    .add($cursorClone, {
      x: { to: utils.random(-250, 250), ease: 'inOut(3)' },
      y: { to: utils.random(0, 1) ? -300 : 300, ease: 'inOut(6)' },
      backgroundPosition: { to: '0px 0px', ease: steps(1), duration: 50 },
      opacity: 0,
      duration: 750,
    })
    .init()
  }
}

utils.set($cursor, {
  id: 'Stars cursor rest',
  x: 300,
  y: -250,
});

const clickAnimation = createTimeline({
  id: 'Stars click loop',
  loop: 500,
  autoplay: false,
  onLoop: self => self.refresh()
})
.add('.star-button', {
  id: 'Stars click button press',
  scale: [1, .97, 1],
  rotate: () => utils.random(-data.mult, data.mult),
  ease: 'out(4)',
}, 0)
.call({ id: 'Stars click particle', callback: () => increaseCount(true) }, 0)
.init()

createTimeline({ id: 'Stars 50K intro' })
.add($cursor, {
  id: 'Stars cursor approach',
  x: { to: 0, ease: 'out(3)' },
  y: { to: 10, ease: 'out(6)' },
  backgroundPosition: { to: '-40px 0px', ease: steps(1), duration: 250 },
  duration: 750,
})
.add('.star-button', {
  id: 'Stars button first press',
  scale: [1, .97, 1],
  ease: 'out(4)',
  duration: 750,
}, '<+=500')
.set($count, { id: 'Stars count shows one', innerHTML: '1' }, '<<+=500')
.call({ id: 'Stars first star burst', callback: () => increaseCount(true) }, '<<')
.label('CLICK START', '+=250')
.set($count, { id: 'Stars count shows two', innerHTML: '2' }, 'CLICK START')
.set($count, { id: 'Stars count shows three', innerHTML: '3' }, 'CLICK START+=400')
.set($count, { id: 'Stars count shows four', innerHTML: '4' }, 'CLICK START+=500')
.set($count, { id: 'Stars count shows five', innerHTML: '5' }, 'CLICK START+=600')
.set($count, { id: 'Stars count shows six', innerHTML: '6' }, 'CLICK START+=700')
.add($cursor, {
  id: 'Stars cursor leave',
  x: { to: -150, ease: 'inOut(3)' },
  y: { to: 250, ease: 'inOut(6)' },
  backgroundPosition: { to: '0px 0px', ease: steps(1), duration: 50 },
  duration: 750,
}, 'CLICK START-=500')
.add(data, {
  id: 'Stars click intensity',
  mult: [0, 0, 1.5, .25, 0, 0],
  duration: 10000,
  ease: cubicBezier(1,0,0,1),
}, 'CLICK START')
.add(clickAnimation, {
  id: 'Stars click progress',
  progress: 1,
  duration: 10000,
  ease: cubicBezier(.65,0,0,1),
}, 'CLICK START')
.add($count, {
  id: 'Stars count rush',
  innerHTML: ['5', '40000'],
  modifier: utils.round(0),
  ease: cubicBezier(1,0,1,1),
  duration: 5000
}, 'CLICK START+=800')
.add($count, {
  id: 'Stars count settle',
  innerHTML: '49999',
  modifier: utils.round(0),
  ease: cubicBezier(0,1,0,1),
  duration: 4250
}, '<')
.add($cursor, {
  id: 'Stars cursor return',
  x: { to: 0, ease: 'out(3)' },
  y: { to: 10, ease: 'out(6)' },
  backgroundPosition: { to: '-40px 0px', ease: steps(1), duration: 250 },
  duration: 750,
}, '<+=250')
.add('.star-button', {
  id: 'Stars button last press',
  scale: [1, .97, 1],
  ease: 'out(4)',
  duration: 750,
}, '<+=500')
.set($count, { id: 'Stars count shows fifty thousand', innerHTML: '50000' }, '<<+=500')
.call({ id: 'Stars last star burst', callback: () => increaseCount(false) }, '<<')
.add($cursor, {
  id: 'Stars cursor exit',
  x: { to: -150, ease: 'inOut(3)' },
  y: { to: 250, ease: 'inOut(6)' },
  backgroundPosition: { to: '0px 0px', ease: steps(1), duration: 250 },
  duration: 750,
}, '<<+=1000')
.add($animation, {
  id: 'Stars scene zoom',
  scale: 1.25,
  translateZ: 0,
  duration: 13000,
  ease: 'inOutQuad',
}, 'CLICK START')
