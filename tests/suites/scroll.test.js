import {
  expect,
  getChildAtIndex,
} from '../utils.js';

import {
  onScroll,
  scrollContainers,
  animate,
  createTimeline,
  createTimer,
  engine,
  utils
} from '../../dist/modules/index.js';

suite('Scroll', () => {
  /** @param {import('../../dist/modules/events/scroll.js').ScrollObserver} observer */
  const debugElements = observer => {
    const root = observer.$debug;
    const markers = Array.from(root.children).flatMap(layer => Array.from(layer.children));
    return {
      root,
      markers: markers.map(marker => /** @type {HTMLElement} */(marker)),
      lines: markers.map(marker => /** @type {HTMLElement} */(marker.firstElementChild)),
      labels: markers.map(marker => /** @type {HTMLElement} */(marker.lastElementChild)),
    };
  };

  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

  /** @param {() => any} condition */
  const waitFor = async condition => { while (!condition()) await frame(); };

  // A 100px scroller with a 100px target at 400px, in view between a scroll of 300 and 500
  /** @param {'x'|'y'} [axis] */
  const createScroller = (axis = 'y') => {
    const isX = axis === 'x';
    const $container = document.createElement('div');
    $container.style.cssText = `position:relative;width:100px;height:100px;overflow:hidden;overflow-${axis}:scroll`;
    $container.innerHTML = isX
      ? '<div style="position:relative;width:1000px;height:100px"><div style="position:absolute;left:400px;width:100px;height:100px"></div></div>'
      : '<div style="position:relative;width:100px;height:1000px"><div style="position:absolute;top:400px;width:100px;height:100px"></div></div>';
    document.querySelector('#tests').appendChild($container);
    const $target = /** @type {HTMLElement} */($container.firstElementChild.firstElementChild);
    /** @param {Number} position */
    const scrollTo = async position => {
      $container[isX ? 'scrollLeft' : 'scrollTop'] = position;
      for (let i = 0; i < 3; i++) await frame();
    };
    return { $container, $target, scrollTo };
  };

  test('ScrollObserver with custom id', () => {
    const observer = onScroll({
      target: '#target-id',
      id: 'my-scroll-observer',
    });
    expect(observer.id).to.equal('my-scroll-observer');
    observer.revert();
  });

  test('ScrollObserver horizontal axis', resolve => {
    const observer = onScroll({
      target: '#target-id',
      axis: 'x',
    });
    utils.sync(() => {
      expect(observer.horizontal).to.equal(true);
      observer.revert();
      resolve();
    });
  });

  test('ScrollObserver debug uses full-span compact markers', resolve => {
    const observer = onScroll({
      target: '#target-id',
      debug: true,
    });
    utils.sync(() => {
      try {
        const { root: $debug, markers: $markers, lines: $lines, labels: $labels } = debugElements(observer);
        expect($markers).to.have.length(4);
        expect($markers.map($marker => $marker.children.length)).to.deep.equal([2, 2, 2, 2]);
        expect($lines.map($line => $line.style.width)).to.deep.equal(['100%', '100%', '100%', '100%']);
        expect($lines.map($line => $line.style.height)).to.deep.equal(['1px', '1px', '1px', '1px']);
        expect($lines.map($line => $line.style.backgroundImage.includes('repeating-linear-gradient')))
          .to.deep.equal([true, true, true, true]);
        expect($lines.map($line => $line.style.backgroundPositionX)).to.deep.equal(['0px', '0px', '2px', '2px']);
        expect($labels.map($label => $label.textContent)).to.deep.equal([
          'container: end', 'container: start', 'target: start', 'target: end'
        ]);
        expect($labels.slice(0, 2).map($label => $label.style.left)).to.deep.equal(['0px', '0px']);
        expect($labels.slice(2).map($label => $label.style.right)).to.deep.equal(['0px', '0px']);
        expect($labels.every($label => ['0px', '1px'].includes($label.style.top || $label.style.bottom))).to.equal(true);
        expect($labels.map($label => $label.style.borderRadius)).to.deep.equal(['2px', '2px', '2px', '2px']);
        expect($lines[0].getBoundingClientRect().bottom)
          .to.be.at.most($markers[0].parentElement.getBoundingClientRect().bottom);
        $markers.forEach(($marker, i) => {
          const lineRect = $lines[i].getBoundingClientRect();
          const labelRect = $labels[i].getBoundingClientRect();
          expect(Math.abs(($labels[i].style.bottom ? labelRect.bottom : labelRect.top) - lineRect.top)).to.be.below(.01);
        });
        expect(/** @type {HTMLElement} */($debug.children[1]).style.position).to.equal('absolute');
        expect($debug.style.filter).to.equal('');
      } finally {
        observer.revert();
        resolve();
      }
    });
  });

  test('ScrollObserver horizontal debug uses full-height markers', resolve => {
    const observer = onScroll({
      target: '#target-id',
      axis: 'x',
      debug: true,
    });
    utils.sync(() => {
      try {
        const { markers: $markers, lines: $lines, labels: $labels } = debugElements(observer);
        expect($lines.map($line => $line.style.width)).to.deep.equal(['1px', '1px', '1px', '1px']);
        expect($lines.map($line => $line.style.height)).to.deep.equal(['100%', '100%', '100%', '100%']);
        expect($lines.map($line => $line.style.backgroundImage.includes('repeating-linear-gradient')))
          .to.deep.equal([true, true, true, true]);
        expect($lines.map($line => $line.style.backgroundPositionY)).to.deep.equal(['0px', '0px', '2px', '2px']);
        expect($labels.slice(0, 2).map($label => $label.style.top)).to.deep.equal(['0px', '0px']);
        expect($labels.slice(2).map($label => $label.style.bottom)).to.deep.equal(['0px', '0px']);
        expect($labels.every($label => ['0px', '1px'].includes($label.style.left || $label.style.right))).to.equal(true);
        expect($lines[0].getBoundingClientRect().right)
          .to.be.at.most($markers[0].parentElement.getBoundingClientRect().right);
        expect($lines[1].getBoundingClientRect().left)
          .to.be.above($markers[1].parentElement.getBoundingClientRect().left);
        $markers.forEach(($marker, i) => {
          const lineRect = $lines[i].getBoundingClientRect();
          const labelRect = $labels[i].getBoundingClientRect();
          expect(Math.abs(($labels[i].style.right ? labelRect.right : labelRect.left) - lineRect.left)).to.be.below(.01);
        });
      } finally {
        observer.revert();
        resolve();
      }
    });
  });

  test('ScrollObserver debug refresh preserves marker DOM across a replacement', resolve => {
    const observer = onScroll({
      target: '#target-id',
      debug: true,
    });
    utils.sync(() => {
      const { root: $debug, markers: $markers } = debugElements(observer);
      const replacement = onScroll({
        target: '#target-id',
        enter: 'center center',
        debug: true,
      });
      replacement.refreshDebug(observer);
      observer.revert();
      expect($debug.isConnected).to.equal(true);
      utils.sync(() => {
        try {
          expect(replacement.$debug).to.equal($debug);
          const replacementElements = debugElements(replacement);
          expect(replacementElements.markers).to.deep.equal($markers);
          const $labels = replacementElements.labels;
          expect($labels.map($label => $label.textContent)).to.deep.equal([
            'container: center', 'container: start', 'target: center', 'target: end'
          ]);
        } finally {
          replacement.revert();
          resolve();
        }
      });
    });
  });

  test('ScrollObserver updates debug once per geometry refresh', resolve => {
    const observer = onScroll({
      target: '#target-id',
      debug: true,
    });
    const refreshDebug = observer.refreshDebug;
    let updates = 0;
    observer.refreshDebug = function(previous) {
      updates++;
      return refreshDebug.call(this, previous);
    };
    utils.sync(() => {
      try {
        expect(updates).to.equal(1);
        updates = 0;
        const zIndex = observer.container.zIndex;
        observer.container.refresh();
        expect(updates).to.equal(1);
        expect(observer.container.zIndex).to.equal(zIndex);
      } finally {
        observer.revert();
        resolve();
      }
    });
  });

  test('ScrollObserver with sync mode', () => {
    const observer = onScroll({
      target: '#target-id',
      sync: true,
    });
    expect(observer.sync).to.equal(true);
    expect(observer.syncSmooth).to.equal(1);
    observer.revert();
  });

  test('ScrollObserver with sync smooth value', () => {
    const observer = onScroll({
      target: '#target-id',
      sync: 0.5,
    });
    expect(observer.sync).to.equal(true);
    expect(observer.syncSmooth).to.equal(0.5);
    observer.revert();
  });

  test('Smooths sync by elapsed time instead of frame count', resolve => {
    const observer = onScroll({
      target: '#target-id',
      sync: 0.5,
    });
    const animation = animate({ x: 0 }, {
      x: 100,
      ease: 'linear',
      autoplay: observer,
    });
    utils.sync(() => {
      const container = observer.container;
      const catchUp = (frames, deltaTime) => {
        animation.seek(0);
        observer.offsetStart = 0;
        observer.offsetEnd = 100;
        observer.distance = 100;
        container.scrollY = 50;
        container.scrollDeltaTime = deltaTime;
        for (let i = 0; i < frames; i++) observer.handleScroll();
        return animation.progress;
      };
      const oneFrameAt60fps = catchUp(1, 1000 / 60);
      const twoFramesAt120fps = catchUp(2, 1000 / 120);
      observer.revert();
      animation.revert();
      expect(oneFrameAt60fps).to.be.above(0);
      expect(twoFramesAt120fps).to.be.closeTo(oneFrameAt60fps, .0001);
      resolve();
    });
  });

  test('Catches up with a smooth sync in about 65ms at .99, 0.9s at .5 and 8s at .1', resolve => {
    const syncs = [.99, .5, .1];
    const pairs = syncs.map(sync => {
      const observer = onScroll({ target: '#target-id', sync });
      return { observer, animation: animate({ x: 0 }, { x: 100, ease: 'linear', autoplay: observer }) };
    });
    utils.sync(() => {
      // Count the ms until the linked progress is within 0.002 of a scroll progress of .5
      const catchUpTimes = pairs.map(({ observer, animation }) => [1000 / 60, 1000 / 120].map(deltaTime => {
        animation.seek(0);
        observer.offsetStart = 0;
        observer.offsetEnd = 100;
        observer.distance = 100;
        observer.container.scrollY = 50;
        observer.container.scrollDeltaTime = deltaTime;
        let time = 0;
        for (; time < 20000 && Math.abs(animation.progress - .5) >= .002; time += deltaTime) observer.handleScroll();
        return time;
      }));
      pairs.forEach(({ observer, animation }) => { observer.revert(); animation.revert(); });
      const ranges = [[40, 100], [850, 1000], [7000, 9000]];
      catchUpTimes.forEach(([at60fps, at120fps], i) => {
        expect(at60fps, `sync ${syncs[i]}`).to.be.within(ranges[i][0], ranges[i][1]);
        expect(at120fps, `sync ${syncs[i]}`).to.be.closeTo(at60fps, 1000 / 60);
      });
      resolve();
    });
  });

  test('ScrollObserver with sync linear', () => {
    const observer = onScroll({
      target: '#target-id',
      sync: 'linear',
    });
    expect(observer.sync).to.equal(true);
    expect(observer.syncSmooth).to.equal(1);
    observer.revert();
  });

  test('ScrollObserver callbacks are assigned', () => {
    let enterCalled = false;
    let leaveCalled = false;
    let updateCalled = false;
    let resizeCalled = false;
    const observer = onScroll({
      target: '#target-id',
      onEnter: () => { enterCalled = true; },
      onLeave: () => { leaveCalled = true; },
      onUpdate: () => { updateCalled = true; },
      onResize: () => { resizeCalled = true; },
    });
    expect(typeof observer.onEnter).to.equal('function');
    expect(typeof observer.onLeave).to.equal('function');
    expect(typeof observer.onUpdate).to.equal('function');
    expect(typeof observer.onResize).to.equal('function');
    observer.revert();
  });

  test('ScrollObserver link() method', () => {
    const animation = animate('#target-id', {
      x: 100,
      autoplay: false,
    });
    const observer = onScroll({
      target: '#target-id',
    }).link(animation);
    expect(observer.linked).to.equal(animation);
    expect(animation.paused).to.equal(true);
    observer.revert();
    animation.revert();
  });

  test('ScrollObserver linked via autoplay', () => {
    const observer = onScroll({
      target: '#target-id',
    });
    const animation = animate('#target-id', {
      x: 100,
      autoplay: observer,
    });
    expect(observer.linked).to.equal(animation);
    observer.revert();
    animation.revert();
  });

  test('ScrollObserver linked timeline via autoplay', () => {
    const observer = onScroll({
      target: '#target-id',
    });
    const tl = createTimeline({
      autoplay: observer,
    })
    .add('#target-id', { x: 100 })
    .add('#target-id', { y: 100 });
    expect(observer.linked).to.equal(tl);
    observer.revert();
    tl.revert();
  });

  test('ScrollObserver repeat false should revert after completion', resolve => {
    const observer = onScroll({
      target: '#target-id',
      repeat: false,
    });
    utils.sync(() => {
      expect(observer.repeat).to.equal(false);
      observer.revert();
      resolve();
    });
  });

  test('ScrollObserver refresh() updates bounds', resolve => {
    const observer = onScroll({
      target: '#target-id',
    });
    utils.sync(() => {
      observer.refresh();
      expect(observer.offset).to.be.a('number');
      expect(observer.offsetStart).to.be.a('number');
      expect(observer.offsetEnd).to.be.a('number');
      expect(observer.distance).to.be.a('number');
      observer.revert();
      resolve();
    });
  });

  test('ScrollObserver resizeTicker completing before target is resolved should not throw', () => {
    const observer = onScroll({
      target: '#target-id',
    });
    expect(observer.target).to.equal(null);
    expect(() => observer.container.resizeTicker.complete()).to.not.throw();
    observer.revert();
  });

  test('ScrollObserver onResize callback is triggered on container refresh', resolve => {
    let resizeCount = 0;
    const observer = onScroll({
      target: '#target-id',
      onResize: () => { resizeCount++; },
    });
    utils.sync(() => {
      expect(resizeCount).to.equal(0);
      observer.container.refreshScrollObservers();
      expect(resizeCount).to.equal(1);
      observer.container.refreshScrollObservers();
      expect(resizeCount).to.equal(2);
      observer.revert();
      resolve();
    });
  });

  test('Reverting an animation with onScroll should also revert the ScrollObserver', () => {
    const [ $container ] = utils.$('#css-tests');
    const animation = animate('#target-id', {
      rotate: 360,
      autoplay: onScroll({
        container: '#css-tests',
      })
    });
    expect(scrollContainers.get($container)).to.not.equal(undefined);
    $container.remove();
    $container.style.width = '100px';
    animation.revert();
    expect(scrollContainers.get($container)).to.equal(undefined);
  });

  test('Keeps a linked animation with a negative delay at its time on refresh', resolve => {
    const observer = onScroll({
      target: '#target-id',
    });
    const target = { x: 0 };
    const animation = animate(target, {
      x: 100,
      duration: 1000,
      delay: -500,
      ease: 'linear',
      autoplay: observer,
    });
    utils.sync(() => {
      animation.seek(0);
      observer.refresh();
      const x = target.x;
      observer.revert();
      animation.revert();
      // Correct: the refresh seeks back to 0, broken: it seeks to the 500 ms that the delay skips, 50
      expect(x).to.equal(0);
      resolve();
    });
  });

  test('ScrollObserver automatically infers target from chained timeline child', resolve => {
    const observer = onScroll();
    const tl = createTimeline({
      autoplay: observer,
      // The first add must not synchronously relink the observer.
      composition: false,
    }).add('#target-id', {
      x: 100,
    });
    utils.sync(() => {
      const [ $target ] = utils.$('#target-id');
      expect(observer.target).to.equal($target);
      tl.revert();
      resolve();
    });
  });

  test('An unmatched explicit target falls back to body instead of a timeline child', async () => {
    const observer = onScroll({ target: '#missing-scroll-target' });
    const tl = createTimeline({ autoplay: observer, composition: false }).add('#target-id', { x: 100 });
    try {
      await new Promise(resolve => utils.sync(resolve));
      expect(observer.target).to.equal(document.body);
    } finally {
      tl.revert();
    }
  });

  test('Early refresh does not evaluate thresholds until the timeline has a target', () => {
    const targets = [];
    const observer = onScroll({
      enter: self => {
        targets.push(self.target);
        return 'end start';
      },
    });
    const tl = createTimeline({ autoplay: observer, composition: false });
    try {
      observer.refresh();
      expect(targets).to.deep.equal([]);
      expect(observer.ready).to.equal(false);
      tl.add('#target-id', { x: 100 });
      observer.refresh();
      const [ $target ] = utils.$('#target-id');
      expect(targets).to.deep.equal([$target]);
      expect(observer.ready).to.equal(true);
    } finally {
      tl.revert();
    }
  });

  test('ScrollObserver can refresh immediately when first linked to a non-DOM animation', () => {
    const observer = onScroll();
    const animation = animate({ x: 0 }, { x: 100, autoplay: observer });
    try {
      expect(observer.target).to.equal(document.body);
      expect(observer.refresh()).to.equal(observer);
    } finally {
      animation.revert();
    }
  });

  test('ScrollObserver falls back to body when relinked without a DOM target', () => {
    const observer = onScroll();
    const [ $target ] = utils.$('#target-id');
    const animation = animate($target, { x: 100, autoplay: observer });
    const next = animate({ x: 0 }, { x: 100, autoplay: false });
    try {
      expect(observer.target).to.equal($target);
      observer.link(next);
      expect(observer.target).to.equal(document.body);
    } finally {
      observer.revert();
      animation.revert();
      next.revert();
    }
  });

  test('Stops every scroll timer once scrolling stops', async () => {
    const { $container, $target, scrollTo } = createScroller();
    const observer = onScroll({ container: $container, target: $target });
    const container = observer.container;
    const timers = [container.scrollTicker, container.dataTimer, container.wakeTicker, container.resizeTicker];
    try {
      await scrollTo(400);
      await waitFor(() => container.scrollTicker.paused);
      await frame();
      await frame();
      const engineTickables = [];
      for (let tickable = engine._head; tickable; tickable = tickable._next) engineTickables.push(tickable);
      expect(container.dataTimer.paused).to.equal(true);
      expect(timers.filter(timer => engineTickables.includes(timer))).to.have.length(0);
    } finally {
      observer.revert();
    }
  });

  test('Reads the direction and velocity of a scroll that starts after a pause', async () => {
    const { $container, $target, scrollTo } = createScroller();
    /** @type {Array<[Boolean, Number]>} */
    const entries = [];
    const observer = onScroll({
      container: $container,
      target: $target,
      onEnter: self => entries.push([self.backward, self.velocity]),
    });
    try {
      await scrollTo(900);
      await waitFor(() => observer.container.scrollTicker.paused);
      expect(observer.velocity).to.equal(0);
      $container.scrollTop = 400;
      await waitFor(() => entries.length);
      expect(entries[0][0]).to.equal(true);
      expect(entries[0][1]).to.be.above(0);
    } finally {
      observer.revert();
    }
  });

  test('Measures the velocity of the first frame of a scroll that starts after a pause', async () => {
    const { $container, $target } = createScroller();
    /** @type {Array<Number>} */
    const velocities = [];
    const observer = onScroll({ container: $container, target: $target, onEnter: self => velocities.push(self.velocity) });
    try {
      await waitFor(() => observer.container.scrollTicker.paused);
      // Let the paused timers leave the engine, as on a page where nothing scrolls for a while
      for (let i = 0; i < 10; i++) await frame();
      const frameStart = await frame();
      const frameDuration = await frame() - frameStart;
      $container.scrollTop = 400;
      await waitFor(() => velocities.length);
      expect(velocities[0]).to.be.closeTo(400 / frameDuration, 400 / frameDuration * .15);
    } finally {
      observer.revert();
    }
  });

  test('Measures the velocity of a steady scroll in px per ms', async () => {
    const { $container, $target, scrollTo } = createScroller();
    /** @type {Array<Number>} */
    const velocities = [];
    const observer = onScroll({ container: $container, target: $target, onUpdate: self => velocities.push(self.velocity) });
    try {
      await scrollTo(300);
      velocities.length = 0;
      const frameStart = await frame();
      let frameEnd = frameStart;
      for (let i = 0; i < 18; i++) {
        $container.scrollTop += 10;
        frameEnd = await frame();
      }
      const speed = 180 / (frameEnd - frameStart);
      const meanVelocity = velocities.reduce((sum, velocity) => sum + velocity, 0) / velocities.length;
      expect(meanVelocity).to.be.closeTo(speed, speed * .15);
    } finally {
      observer.revert();
    }
  });

  for (const [frameDuration, timerFrameRate] of [[8, 0], [16, 0], [33, 0], [16, 30]]) {
    test(`Reads the same velocity for the same scroll speed on ${frameDuration} ms frames${timerFrameRate ? ` with ${timerFrameRate} fps timers` : ''}`, () => {
      engine.pause();
      const defaultLoop = engine.useDefaultMainLoop;
      const frameRate = engine.defaults.frameRate;
      engine.useDefaultMainLoop = false;
      if (timerFrameRate) engine.defaults.frameRate = timerFrameRate;
      const { $container, $target } = createScroller();
      const observer = onScroll({ container: $container, target: $target });
      const container = observer.container;
      // Wait one host frame, then run the scroll event and the engine frame like a browser frame
      /** @param {Number} distance */
      const scrollFrame = distance => {
        const frameEnd = Date.now() + frameDuration;
        while (Date.now() < frameEnd);
        if (distance) {
          $container.scrollTop += distance;
          container.handleScroll();
        }
        engine.update();
      };
      try {
        // Scroll 1 px per ms
        for (let i = 0; i < 6; i++) scrollFrame(frameDuration);
        const steadyVelocity = observer.velocity;
        while (!container.dataTimer.paused) scrollFrame(0);
        scrollFrame(0);
        scrollFrame(frameDuration);
        const velocities = [steadyVelocity, observer.velocity];
        velocities.forEach(velocity => expect(velocity, `${velocities}`).to.be.closeTo(1, .15));
      } finally {
        observer.revert();
        engine.defaults.frameRate = frameRate;
        engine.useDefaultMainLoop = defaultLoop;
        engine.resume();
      }
    });
  }

  for (const [frameDuration, timerFrameRate] of [[8, 0], [16, 0], [33, 0], [16, 30]]) {
    test(`Smooths the first sync frame after a pause over one ${frameDuration} ms frame${timerFrameRate ? ` with ${timerFrameRate} fps timers` : ''}`, () => {
      engine.pause();
      const defaultLoop = engine.useDefaultMainLoop;
      const frameRate = engine.defaults.frameRate;
      engine.useDefaultMainLoop = false;
      if (timerFrameRate) engine.defaults.frameRate = timerFrameRate;
      const { $container, $target } = createScroller();
      const observer = onScroll({ container: $container, target: $target, sync: .9 });
      const animation = animate({ x: 0 }, { x: 100, ease: 'linear', autoplay: observer });
      const container = observer.container;
      /** @param {Number} distance */
      const scrollFrame = distance => {
        const frameEnd = Date.now() + frameDuration;
        while (Date.now() < frameEnd);
        if (distance) {
          $container.scrollTop += distance;
          container.handleScroll();
        }
        engine.update();
      };
      try {
        scrollFrame(400);
        for (let i = 0; i < 1000 && !container.dataTimer.paused; i++) scrollFrame(0);
        scrollFrame(0);
        const startProgress = animation.progress;
        scrollFrame(50);
        const scrollProgress = observer.progress;
        const firstProgress = animation.progress;
        let frames = 0;
        do { scrollFrame(0); frames++; } while (animation.progress === firstProgress && frames < 10);
        // Compare the damping time of each update, the first one covers one frame and the next one the frames since the first
        const firstStep = Math.log((scrollProgress - firstProgress) / (scrollProgress - startProgress));
        const nextStep = Math.log((scrollProgress - animation.progress) / (scrollProgress - firstProgress));
        expect(startProgress).to.be.closeTo(.5, .001);
        expect(scrollProgress).to.equal(.75);
        expect(firstStep / nextStep, `${frames} frames`).to.be.closeTo(1 / frames, .15 / frames);
      } finally {
        animation.revert();
        engine.defaults.frameRate = frameRate;
        engine.useDefaultMainLoop = defaultLoop;
        engine.resume();
      }
    });
  }

  test('Starts a smooth sync on the first frame of a scroll that starts after a pause', async () => {
    const { $container, $target, scrollTo } = createScroller();
    let scrollTime = 0;
    let updateTime = 0;
    const observer = onScroll({ container: $container, target: $target, sync: .99, onUpdate: () => updateTime = performance.now() });
    const animation = animate({ x: 0 }, { x: 100, ease: 'linear', autoplay: observer });
    $container.addEventListener('scroll', () => scrollTime = performance.now());
    try {
      await scrollTo(200);
      await waitFor(() => observer.container.scrollTicker.paused);
      // Let the paused timers leave the engine, as on a page where nothing scrolls for a while
      for (let i = 0; i < 10; i++) await frame();
      updateTime = 0;
      $container.scrollTop = 400;
      await waitFor(() => updateTime);
      // The scroll event and the frame callbacks run in the same frame, a later frame is at least 8ms later
      expect(updateTime - scrollTime).to.be.below(4);
      expect(animation.progress).to.be.above(0);
    } finally {
      animation.revert();
    }
  });

  /**
   * @param {HTMLElement} $container
   * @param {HTMLElement} $target
   * @param {'x'|'y'} [axis]
   */
  const observeCalls = ($container, $target, axis = 'y') => {
    /** @type {Array<String>} */
    const calls = [];
    const observer = onScroll({
      container: $container,
      target: $target,
      axis,
      onEnter: () => calls.push('enter'),
      onEnterForward: () => calls.push('enterForward'),
      onEnterBackward: () => calls.push('enterBackward'),
      onLeave: () => calls.push('leave'),
      onLeaveForward: () => calls.push('leaveForward'),
      onLeaveBackward: () => calls.push('leaveBackward'),
    });
    return { observer, calls };
  };

  for (const axis of /** @type {Array<'x'|'y'>} */(['y', 'x'])) {
    test(`Calls the enter and leave callbacks of each direction on the ${axis} axis`, async () => {
      const { $container, $target, scrollTo } = createScroller(axis);
      const { observer, calls } = observeCalls($container, $target, axis);
      try {
        // Each crossing follows a step in the same direction, so the direction is already known when it crosses
        for (const position of [250, 350, 600, 550, 450, 250]) await scrollTo(position);
        expect(calls).to.deep.equal([
          'enter', 'enterForward', 'leave', 'leaveForward',
          'enter', 'enterBackward', 'leave', 'leaveBackward',
        ]);
      } finally {
        observer.revert();
      }
    });
  }

  test('Calls onLeave when a scroll from inside stops exactly on an edge', async () => {
    const { $container, $target, scrollTo } = createScroller();
    const { observer, calls } = observeCalls($container, $target);
    try {
      for (const position of [250, 350, 500, 450, 300]) await scrollTo(position);
      expect(calls).to.deep.equal([
        'enter', 'enterForward', 'leave', 'leaveForward',
        'enter', 'enterBackward', 'leave', 'leaveBackward',
      ]);
    } finally {
      observer.revert();
    }
  });

  for (const [edge, start, out, leave] of /** @type {Array<[String, Number, Number, String]>} */([['end', 500, 600, 'leaveForward'], ['start', 300, 200, 'leaveBackward']])) {
    test(`Calls onLeave when a first scroll on the ${edge} edge moves out`, async () => {
      const { $container, $target, scrollTo } = createScroller();
      await scrollTo(start);
      const { observer, calls } = observeCalls($container, $target);
      observer.onUpdate = () => calls.push('update');
      try {
        await waitFor(() => calls.length);
        // Refresh on the edge so a second check of the same scroll calls nothing
        observer.refresh();
        expect(calls).to.deep.equal(['enter', 'enterForward']);
        await scrollTo(out);
        expect(calls).to.deep.equal(['enter', 'enterForward', 'update', 'leave', leave]);
      } finally {
        observer.revert();
      }
    });
  }

  test('Enters once when a first scroll on an edge moves into the view', async () => {
    const { $container, $target, scrollTo } = createScroller();
    await scrollTo(500);
    const { observer, calls } = observeCalls($container, $target);
    try {
      await waitFor(() => calls.length);
      await scrollTo(450);
      await scrollTo(600);
      expect(calls).to.deep.equal(['enter', 'enterForward', 'leave', 'leaveForward']);
    } finally {
      observer.revert();
    }
  });

  test('Calls onUpdate with the scroll progress while the target is in view', async () => {
    const { $container, $target, scrollTo } = createScroller();
    /** @type {Array<Number>} */
    const progresses = [];
    const observer = onScroll({
      container: $container,
      target: $target,
      onUpdate: self => progresses.push(self.progress),
    });
    try {
      await scrollTo(200);
      expect(progresses).to.deep.equal([]);
      await scrollTo(400);
      expect(progresses[progresses.length - 1]).to.equal(.5);
    } finally {
      observer.revert();
    }
  });

  test('Runs the sync methods of each direction on the linked animation', async () => {
    const { $container, $target, scrollTo } = createScroller();
    const animation = animate({ x: 0 }, {
      x: 100,
      duration: 100000,
      autoplay: onScroll({ container: $container, target: $target, sync: 'play pause reverse pause' }),
    });
    /** @type {Array<[Boolean, Boolean]>} */
    const states = [];
    // Start in the middle so the reversed playback does not reach the start and complete
    animation.seek(50000);
    try {
      for (const position of [250, 350, 600, 550, 450, 250]) {
        await scrollTo(position);
        states.push([animation.paused, animation.reversed]);
      }
      expect(states).to.deep.equal([
        [true, false], [false, false], [true, false],
        [true, false], [false, true], [true, true],
      ]);
    } finally {
      animation.revert();
    }
  });

  for (const [kind, create] of /** @type {Array<[String, Function]>} */([
    ['animation', autoplay => animate({ x: 0 }, { x: 100, ease: 'linear', autoplay })],
    ['timeline', autoplay => createTimeline({ autoplay }).add({ x: 0 }, { x: 100, ease: 'linear' })],
    ['timer', autoplay => createTimer({ duration: 1000, autoplay })],
  ])) {
    test(`Seeks a linked ${kind} to the scroll progress with sync true`, async () => {
      const { $container, $target, scrollTo } = createScroller();
      const linked = create(onScroll({ container: $container, target: $target, sync: true }));
      try {
        await scrollTo(400);
        expect(linked.progress).to.equal(.5);
      } finally {
        linked.revert();
      }
    });
  }

  test('Seeks the linked animation to the eased scroll progress with an ease sync', async () => {
    const { $container, $target, scrollTo } = createScroller();
    const animation = animate({ x: 0 }, {
      x: 100,
      ease: 'linear',
      autoplay: onScroll({ container: $container, target: $target, sync: 'inQuad' }),
    });
    try {
      await scrollTo(400);
      expect(animation.progress).to.equal(.25);
    } finally {
      animation.revert();
    }
  });

  test('Calls onSyncComplete once a smooth sync reaches the end', async () => {
    const { $container, $target, scrollTo } = createScroller();
    let completions = 0;
    const animation = animate({ x: 0 }, {
      x: 100,
      ease: 'linear',
      autoplay: onScroll({ container: $container, target: $target, sync: .99, onSyncComplete: () => completions++ }),
    });
    try {
      await scrollTo(600);
      expect(animation.progress).to.be.below(1);
      await waitFor(() => completions);
      expect(animation.progress).to.equal(1);
      expect(completions).to.equal(1);
    } finally {
      animation.revert();
    }
  });

  test('Reverts an observer with repeat false once it completes', async () => {
    const { $container, $target, scrollTo } = createScroller();
    const observer = onScroll({ container: $container, target: $target, repeat: false });
    try {
      await scrollTo(350);
      expect(observer.reverted).to.equal(false);
      await scrollTo(600);
      expect(observer.reverted).to.equal(true);
      expect(scrollContainers.get($container)).to.equal(undefined);
    } finally {
      observer.revert();
    }
  });

  test('Timeline revert restores child values and releases the attached observer', () => {
    const [ $container ] = utils.$('#css-tests');
    const [ $target ] = utils.$('#target-id');
    const originalTransform = $target.style.transform;
    const observer = onScroll({
      container: '#css-tests',
      target: '#target-id',
    });
    const tl = createTimeline({
      autoplay: observer,
    }).add('#target-id', {
      rotate: 360,
    });
    expect(scrollContainers.get($container)).to.not.equal(undefined);
    expect(observer.reverted).to.equal(false);
    const child = getChildAtIndex(tl, 0);
    tl.seek(tl.duration / 2);
    expect($target.style.transform).to.not.equal(originalTransform);
    expect(child.cancelled).to.equal(false);
    // Skip rendering at 0 so this checks value restoration by revert itself.
    tl.revert(false);
    expect(scrollContainers.get($container)).to.equal(undefined);
    expect(observer.reverted).to.equal(true);
    expect(child.cancelled).to.equal(true);
    expect($target.style.transform).to.equal(originalTransform);
  });
});
