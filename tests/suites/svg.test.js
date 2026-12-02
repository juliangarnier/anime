import {
  expect,
} from '../utils.js';

import {
  animate,
  utils,
  svg,
  steps,
  createTimeline,
} from '../../dist/modules/index.js';

suite('SVG', () => {
  test('svg.createDrawable', resolve => {
    const line1El = document.querySelector('#line1');
    const line2El = document.querySelector('#line2');
    const circleEl = document.querySelector('#circle');
    const polygonEl = document.querySelector('#polygon');
    const polylineEl = document.querySelector('#polyline');
    const rectEl = document.querySelector('#rect');

    animate(svg.createDrawable(['#tests line', '#tests circle', '#tests polygon', '#tests polyline', '#tests rect', '#tests path']), {
      draw: '0 1',
      ease: 'inOutSine',
      translateX: [-100, 0],
      opacity: .5,
      duration: 10,
      onComplete: () => {
        expect(line1El.getAttribute('stroke-dasharray')).to.equal('1000 0');
        expect(line2El.getAttribute('stroke-dasharray')).to.equal('1000 0');
        expect(circleEl.getAttribute('stroke-dasharray')).to.equal('1000 0');
        expect(polygonEl.getAttribute('stroke-dasharray')).to.equal('1000 0');
        expect(polylineEl.getAttribute('stroke-dasharray')).to.equal('1000 0');
        expect(rectEl.getAttribute('stroke-dasharray')).to.equal('1000 0');
        resolve();
      }
    });
  });

  // It was possible to set unknown properties, like utils.set(svg, {d: '...'})
  // I removed this in order to better differenciate svg attributes from css properties
  // It's now mendatory for an SVG attribute to be defined on the SVG element in order to be either set using utils.set() or animated
  // test('Animating non existant attributes', resolve => {
  //   const squareEl = document.querySelector('#square');
  //   const pathTestsEl = document.querySelector('#path-tests');
  //   /** @type {HTMLElement} */
  //   const line1El = document.querySelector('#line1');
  //   const path1El = document.querySelector('#path-without-d-attribute-1');
  //   const path2El = document.querySelector('#path-without-d-attribute-2');

  //   animate(svg.createDrawable(['line', 'circle', 'polygon', 'polyline', 'rect', 'path']), {
  //     draw: '0 1',
  //     ease: 'inOutSine',
  //     opacity: .5,
  //     duration: 10,
  //     autoplay: false,
  //   });

  //   // Opacity animation should default to 1
  //   expect(line1El.style.opacity).to.equal('1');
  //   // Setting a non existing attribute
  //   expect(path1El.getAttribute('d')).to.equal(null);
  //   utils.set(path1El, { d: 'M250 300c0-27.614 22.386-50 50-50s50 22.386 50 50v50h-50c-27.614 0-50-22.386-50-50z' });
  //   // Setting a value on a non existing attribute
  //   expect(path1El.getAttribute('d')).to.equal('M250 300c0-27.614 22.386-50 50-50s50 22.386 50 50v50h-50c-27.614 0-50-22.386-50-50z');
  //   // Animating a non existing attribute
  //   expect(path2El.getAttribute('d')).to.equal(null);

  //   const animateNonExistantAttribute = animate(path2El, {
  //     d: 'M250 300c0-27.614 22.386-50 50-50s50 22.386 50 50v50h-50c-27.614 0-50-22.386-50-50z',
  //     duration: 10,
  //     ease: 'inOutQuad',
  //     autoplay: false
  //   });

  //   animateNonExistantAttribute.seek(animateNonExistantAttribute.duration);

  //   // Animating a value on a non existing attribute
  //   expect(path2El.getAttribute('d')).to.equal('M250 300c0-27.614 22.386-50 50-50s50 22.386 50 50v50h-50c-27.614 0-50-22.386-50-50z');
  //   const pathObj = svg.createMotionPath(path2El);
  //   const dashOffsetAnimation2 = animate(svg.createDrawable(path2El), {
  //     draw: '0 1',
  //     ease: 'inOutSine',
  //     duration: 10
  //   });

  //   dashOffsetAnimation2.seek(dashOffsetAnimation2.duration);

  //   expect(+path2El.getAttribute('stroke-dasharray').split(' ')[1]).to.equal(0);

  //   let pathsTestsRect = pathTestsEl.getBoundingClientRect();
  //   let squareRect = squareEl.getBoundingClientRect();
  //   // Path animation not started
  //   expect(squareRect.left - pathsTestsRect.left).to.equal(-7);
  //   animate(squareEl, {
  //     translateX: pathObj.x,
  //     translateY: pathObj.y,
  //     rotate: pathObj.angle,
  //     ease: 'inOutSine',
  //     duration: 10,
  //     onComplete: () => {
  //       pathsTestsRect = pathTestsEl.getBoundingClientRect();
  //       squareRect = squareEl.getBoundingClientRect();
  //       expect(squareRect.left - pathsTestsRect.left).to.be.above(100);
  //       resolve();
  //     }
  //   });
  // });

  test('stroke-linecap "round" path should be set to "butt" when hidden', () => {
    const [ $path ] = utils.$('#tests path')
    const [ $drawablePath ] = svg.createDrawable('#tests path');
    expect(getComputedStyle($path).strokeLinecap).to.equal('butt');
    $drawablePath.setAttribute('draw', '0 .5');
    expect(getComputedStyle($path).strokeLinecap).to.equal('round');
    $drawablePath.setAttribute('draw', '0 1');
    expect(getComputedStyle($path).strokeLinecap).to.equal('round');
    $drawablePath.setAttribute('draw', '.5 1');
    expect(getComputedStyle($path).strokeLinecap).to.equal('round');
    $drawablePath.setAttribute('draw', '1 1');
    expect(getComputedStyle($path).strokeLinecap).to.equal('butt');
    $drawablePath.setAttribute('draw', '.25 .25');
    expect(getComputedStyle($path).strokeLinecap).to.equal('butt');
  });

  test('Cancels and reverts a timeline that animates a drawable proxy and its own element', () => {
    const [ $line ] = utils.$('#tests line');
    const timeline = createTimeline({ autoplay: false })
      .add(svg.createDrawable($line), { draw: ['0 0', '0 1'], duration: 100 })
      .add($line, { opacity: [1, .5], duration: 100 });
    timeline.seek(150);
    expect(() => timeline.cancel()).to.not.throw();
    expect(() => timeline.revert()).to.not.throw();
    expect($line.style.opacity).to.equal('');
  });

  test('SVG Filters', () => {
    // Filters tests
    /** @type {HTMLElement} */
    const filterPolygonEl = document.querySelector('#polygon');
    const feTurbulenceEl = document.querySelector('#displacementFilter feTurbulence');
    const feDisplacementMapEl = document.querySelector('#displacementFilter feDisplacementMap');

    animate([feTurbulenceEl, feDisplacementMapEl], {
      baseFrequency: [.05, 1],
      scale: [15, 1],
      direction: 'alternate',
      ease: 'inOutExpo',
      duration: 100
    });

    // Scale property should be set as an attribute on SVG filter elements
    expect(feDisplacementMapEl.getAttribute('scale')).to.equal('15');

    animate(filterPolygonEl, {
      points: [
        '64 68.64 8.574 100 63.446 67.68 64 4 64.554 67.68 119.426 100',
        '64 128 8.574 96 8.574 32 64 0 119.426 32 119.426 96'
      ],
      translateX: [430, 430],
      translateY: [35, 35],
      scale: [.75, 1],
      ease: 'inOutExpo',
      duration: 100
    });

    // Scale property should be set as a CSS transform on non SVG filter elements
    expect(filterPolygonEl.style.transform).to.equal('translate(430px, 35px) scale(0.75)');

    // Non stylistic SVG attribute should be declared in came case
    expect(feTurbulenceEl.hasAttribute('baseFrequency')).to.equal(true);

    // Non stylistic SVG attribute should be declared in came case
    expect(feTurbulenceEl.hasAttribute('base-frequency')).to.equal(false);
  });

  test('svg.createMotionPath with offset', resolve => {
    /** @type {HTMLElement} */
    const squareEl = document.querySelector('#square');
    const [pathEl] = utils.$('#tests path');
    const pathSelector = 'motion-path-offset-test';
    pathEl.id = pathSelector;

    const motionPath = svg.createMotionPath(`#${pathSelector}`);
    const anim = animate(squareEl, {
      ...motionPath,
      duration: 10,
      autoplay: false,
    });
    anim.seek(0);

    const initialTransform = squareEl.style.transform;
    const offset = 0.5;
    const motionPathWithOffset = svg.createMotionPath(`#${pathSelector}`, offset);
    const animWithOffset = animate(squareEl, {
      ...motionPathWithOffset,
      duration: 10,
      autoplay: false,
    });
    animWithOffset.seek(0);
    
    const offsetTransform = squareEl.style.transform;
    expect(initialTransform).to.not.equal(offsetTransform);
    animWithOffset.seek(animWithOffset.duration);
    const finalOffsetTransform = squareEl.style.transform;
    expect(finalOffsetTransform).to.equal(offsetTransform);

    resolve();
  });

  test('Shares one path point between translateX and translateY of svg.createMotionPath', () => {
    /** @type {HTMLElement} */
    const $square = document.querySelector('#square');
    /** @type {SVGPathElement} */
    const $path = document.querySelector('#path');
    const lengths = [];
    $path.getPointAtLength = length => {
      lengths.push(length);
      return SVGGeometryElement.prototype.getPointAtLength.call($path, length);
    }
    const anim = animate($square, {
      ...svg.createMotionPath($path),
      ease: 'linear',
      duration: 100,
      autoplay: false,
    });
    lengths.length = 0;
    anim.seek(50);
    const half = utils.round($path.getTotalLength() / 2, 4);
    expect(lengths).to.deep.equal([half, half - 1, half + 1]);
    const point = SVGGeometryElement.prototype.getPointAtLength.call($path, half);
    const ctm = $path.getCTM();
    const x = point.x * ctm.a + point.y * ctm.c + ctm.e;
    const y = point.x * ctm.b + point.y * ctm.d + ctm.f;
    const [ translateX, translateY ] = $square.style.transform.match(/-?[\d.]+/g);
    expect([utils.round(+translateX, 2), utils.round(+translateY, 2)]).to.deep.equal([utils.round(x, 2), utils.round(y, 2)]);
  });

  test('Follows a path that changes while the progress of svg.createMotionPath holds', () => {
    /** @type {HTMLElement} */
    const $square = document.querySelector('#square');
    /** @type {SVGPathElement} */
    const $path = document.querySelector('#path');
    const { translateX, translateY } = svg.createMotionPath($path);
    const anim = animate($square, {
      translateX,
      translateY,
      ease: steps(1),
      duration: 100,
      autoplay: false,
    });
    anim.seek(10);
    $path.setAttribute('d', 'M10 20L300 20');
    anim.seek(20);
    const ctm = $path.getCTM();
    const pathStartX = 10 * ctm.a + 20 * ctm.c + ctm.e;
    const pathStartY = 10 * ctm.b + 20 * ctm.d + ctm.f;
    const [ x, y ] = $square.style.transform.match(/-?[\d.]+/g);
    expect([utils.round(+x, 2), utils.round(+y, 2)]).to.deep.equal([utils.round(pathStartX, 2), utils.round(pathStartY, 2)]);
  });

  test('morphTo morphs path d attribute from one shape to another', resolve => {
    const $path = document.querySelector('#path');
    const originalD = $path.getAttribute('d');
    const anim = animate($path, {
      d: svg.morphTo('#polygon'),
      duration: 10,
      autoplay: false,
    });
    anim.seek(0);
    expect($path.getAttribute('d')).to.not.equal(originalD);
    anim.seek(anim.duration);
    const endD = $path.getAttribute('d');
    expect(endD).to.not.equal(originalD);
    resolve();
  });

  test('morphTo morphs polygon points attribute', resolve => {
    const $polygon = document.querySelector('#polygon');
    const originalPoints = $polygon.getAttribute('points');
    const anim = animate($polygon, {
      points: svg.morphTo('#polyline', 0),
      duration: 10,
      autoplay: false,
    });
    anim.seek(anim.duration);
    expect($polygon.getAttribute('points')).to.not.equal(originalPoints);
    resolve();
  });

  test('morphTo timeline chaining reads previous end value', resolve => {
    const $polygon = document.querySelector('#polygon');
    const originalPoints = $polygon.getAttribute('points');
    // Set polygon points to match polyline so DOM-based reads produce a polyline->polyline no-op
    $polygon.setAttribute('points', document.querySelector('#polyline').getAttribute('points'));
    const tl = createTimeline({ defaults: { duration: 10 }, autoplay: false });
    tl.add($polygon, { points: svg.morphTo('#path') });
    tl.add($polygon, { points: svg.morphTo('#polyline') });
    tl.seek(15);
    const midPoints = $polygon.getAttribute('points');
    tl.seek(tl.duration);
    const endPoints = $polygon.getAttribute('points');
    // If prevTween works, second morph goes path->polyline (different mid vs end)
    // If broken, second morph goes polyline->polyline (mid equals end)
    expect(midPoints).to.not.equal(endPoints);
    $polygon.setAttribute('points', originalPoints);
    resolve();
  });

  test('morphTo with a delay reads the previous morph at the start of its tween', () => {
    const $svg = document.querySelector('#svg-element');
    const [$from, $middle, $to] = ['M0 0 L100 0', 'M0 100 L100 100', 'M0 200 L100 200'].map(d => {
      const $path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      $path.setAttribute('d', d);
      return $svg.appendChild($path);
    });
    const tl = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add($from, { d: svg.morphTo($middle, 0), duration: 1000 })
      .add($from, { d: svg.morphTo($to, 0), duration: 500, delay: 300 }, 500);
    tl.seek(799);
    expect($from.getAttribute('d')).to.equal('M0 79.9 L100 79.9');
    tl.seek(800);
    expect($from.getAttribute('d')).to.equal('M0 80 L100 80');
    tl.seek(1050);
    expect($from.getAttribute('d')).to.equal('M0 140 L100 140');
    tl.revert();
    $from.remove();
    $middle.remove();
    $to.remove();
  });

  test('morphTo reads the keyframe that the previous morph plays at its start', () => {
    const $svg = document.querySelector('#svg-element');
    const [$path, $looped, $middle, $to] = ['M0 0 L100 0', 'M0 0 L100 0', 'M0 100 L100 100', 'M0 200 L100 200'].map(d => {
      const $element = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      $element.setAttribute('d', d);
      return $svg.appendChild($element);
    });
    const keyframes = () => [{ to: svg.morphTo($middle, 0), duration: 100 }, { to: svg.morphTo($to, 0), duration: 100 }];
    const tl = createTimeline({ autoplay: false, defaults: { ease: 'linear' } })
      .add($path, { d: keyframes() }, 0)
      .add($path, { d: svg.morphTo($middle, 0), duration: 100 }, 50)
      .add($looped, { d: keyframes(), loop: 2 }, 0)
      .add($looped, { d: svg.morphTo($to, 0), duration: 100 }, 450);
    tl.seek(51);
    expect($path.getAttribute('d')).to.equal('M0 50.5 L100 50.5');
    tl.seek(451);
    expect($looped.getAttribute('d')).to.equal('M0 51.5 L100 51.5');
    tl.revert();
    for (const $element of [$path, $looped, $middle, $to]) $element.remove();
  });

  test('morphTo keyframe array reads prevTween value between keyframes', resolve => {
    const $path = document.querySelector('#path');
    const originalD = $path.getAttribute('d');
    const anim = animate($path, {
      d: [{ to: svg.morphTo('#polygon') }, { to: svg.morphTo('#polyline') }],
      duration: 100,
      autoplay: false,
    });
    anim.seek(50);
    const midD = $path.getAttribute('d');
    anim.seek(anim.duration);
    const endD = $path.getAttribute('d');
    // Both keyframes produce different endpoints (second morph starts from polygon, not original)
    expect(midD).to.not.equal(originalD);
    expect(endD).to.not.equal(originalD);
    expect(midD).to.not.equal(endD);
    $path.setAttribute('d', originalD);
    resolve();
  });

  test('morphTo revert restores original path', resolve => {
    const $path = document.querySelector('#path');
    const originalD = $path.getAttribute('d');
    const tl = createTimeline({ defaults: { duration: 10 }, autoplay: false });
    tl.add($path, { d: svg.morphTo('#polygon') });
    tl.seek(tl.duration);
    expect($path.getAttribute('d')).to.not.equal(originalD);
    tl.revert();
    expect($path.getAttribute('d')).to.equal(originalD);
    resolve();
  });

});
