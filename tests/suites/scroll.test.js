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

  test('Window container height should fall back to vh when lvh is not supported', () => {
    const observer = onScroll({ target: '#target-id' });
    const container = observer.container;
    const createElement = document.createElement;
    // Simulates a browser that drops declarations using the lvh unit
    document.createElement = function(...args) {
      const $el = createElement.apply(document, args);
      const set = (style, prop, value) => {
        if (!`${value}`.includes('lvh')) style[prop] = value;
        return true;
      };
      Object.defineProperty($el, 'style', { value: new Proxy($el.style, { set }) });
      return $el;
    };
    try {
      container.updateBounds();
    } finally {
      document.createElement = createElement;
    }
    const { winHeight, height } = container;
    observer.revert();
    expect(winHeight).to.equal(window.innerHeight);
    expect(height).to.equal(window.innerHeight);
  });
});
