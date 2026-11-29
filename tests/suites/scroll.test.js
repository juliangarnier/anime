import {
  expect,
} from '../utils.js';

import {
  onScroll,
  scrollContainers,
  animate,
  utils
} from '../../dist/modules/index.js';

suite('Scroll', () => {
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
    $container.width = '100px';
    animation.revert();
    expect(scrollContainers.get($container)).to.equal(undefined);
  });

  ['x', 'y'].forEach(axis => {
    test(`Directional callbacks should follow rapid ${axis}-axis reversals`, async () => {
      const $container = document.createElement('div');
      $container.style.cssText = 'position: absolute; width: 100px; height: 100px; overflow: scroll;';
      $container.innerHTML = `
        <div style="position: relative; width: 400px; height: 400px;">
          <div style="position: absolute; left: 150px; top: 150px; width: 20px; height: 20px;"></div>
        </div>
      `;
      document.querySelector('#tests').appendChild($container);

      const calls = [];
      const observer = onScroll({
        container: $container,
        target: $container.firstElementChild.firstElementChild,
        axis,
        onEnterForward: () => calls.push('enterForward'),
        onEnterBackward: () => calls.push('enterBackward'),
        onLeaveForward: () => calls.push('leaveForward'),
        onLeaveBackward: () => calls.push('leaveBackward'),
      });

      try {
        await new Promise(resolve => utils.sync(resolve));

        const { scrollTicker, dataTimer } = observer.container;
        const scrollProperty = axis === 'x' ? 'scrollLeft' : 'scrollTop';
        let time = 0;
        const scroll = position => {
          $container[scrollProperty] = position;
          $container.dispatchEvent(new Event('scroll'));
          scrollTicker.seek(time += 16);
        };

        scroll(100);
        dataTimer.seek(16);
        // Reverse before the next velocity sample.
        scroll(40);
        scroll(200);
        dataTimer.seek(48);
        scroll(125);
        scroll(200);

        expect(calls).to.deep.equal(['enterForward', 'leaveBackward', 'enterBackward', 'leaveForward']);
      } finally {
        observer.revert();
        $container.remove();
      }
    });
  });
});
