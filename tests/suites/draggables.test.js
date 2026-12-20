import {
  expect,
  withManualLoop,
} from '../utils.js';

import {
  createTimer,
  createDraggable,
  utils,
} from '../../dist/modules/index.js';

const createMouseEvent = ($target, name, x, y) => $target.dispatchEvent(new MouseEvent('mouse' + name, {
  clientX: x,
  clientY: y,
  bubbles: true,
  cancelable: true
}));

const createTouchEvent = ($el, type, x, y) => {
  const touch = new Touch({
    identifier: 1,
    target: $el,
    clientX: x,
    clientY: y,
    pageX: x,
    pageY: y,
  });
  $el.dispatchEvent(new TouchEvent('touch' + type, {
    touches: type === 'end' ? [] : [touch],
    changedTouches: [touch],
    bubbles: true,
    composed: true,
    cancelable: true
  }));
};

suite('Draggables', () => {
  test('Triggering a reset in the onSettle callback should correctly set the values', resolve => {
    const draggable = createDraggable('#target-id', {
      container: '#css-tests',
      onSettle: self => {
        self.reset();
        expect(utils.get('#target-id', 'x', false)).to.equal(0);
        expect(utils.get('#target-id', 'y', false)).to.equal(0);
        resolve();
      }
    });
    draggable.animate.translateX(100, 10);
    draggable.animate.translateY(100, 10);
  });

  test('Reverting a draggable should properly disconect the ResizeObserver attached to it', resolve => {
    const [ $container ] = utils.$('#css-tests');
    let resizes = 0;
    const draggable = createDraggable('#target-id', {
      container: $container,
      onResize: () => {
        resizes++;
      }
    });
    draggable.revert();
    setTimeout(() => {
      $container.style.width = '100px';
    }, 1)
    setTimeout(() => {
      expect(resizes).to.equal(0);
      resolve();
    }, 200)
  });

  test('Removing the parent should not throw an error', resolve => {
    const draggable = createDraggable('#target-id', { container: '#css-tests' });
    setTimeout(() => {
      document.querySelector('#css-tests').remove();
    }, 0);
    setTimeout(() => {
      resolve();
      draggable.revert();
    }, 200);
  });

  test('onUpdate should only trigger when the dragged element actually moves', () => {
    const [ $target ] = utils.$('#target-id');
    const [ $container ] = utils.$('#css-tests');
    let updates = 0;
    let grabbed = 0;
    let dragged = 0;
    let released = 0;
    /** @type {Array<Number>} */
    let countsAtRelease;

    withManualLoop(frame => {
      const draggable = createDraggable($target, {
        container: $container,
        onUpdate: () => {
          updates++;
        },
        onGrab: () => grabbed++,
        onDrag: () => dragged++,
        onRelease: () => released++
      });

      expect(updates).to.equal(0);

      createMouseEvent($target, 'down', 0, 0);

      const timer = createTimer({
        onBegin: () => createMouseEvent(document, 'move', 10, 10),
        onUpdate: () => createMouseEvent(document, 'move', 10, 10),
        onComplete: () => {
          createMouseEvent(document, 'move', 10, 10);
          createMouseEvent(document, 'up', 10, 10);
          // The frames after the release move the element at a velocity that the draggable reads from the host time.
          countsAtRelease = [grabbed, released, updates];
        },
        duration: 50,
      });

      for (let time = 16; time <= 64; time += 16) frame(timer, time);
      draggable.revert();
    });

    // The pointer moves one time, to 10, 10, and stays there for 4 frames.
    expect(countsAtRelease).to.deep.equal([1, 1, 2]);
  });

  test('onUpdate should properly trigger when the dragged element only moves horizontally', resolve => {
    const [ $target ] = utils.$('#target-id');
    const [ $container ] = utils.$('#css-tests');
    let updates = 0;
    let x = 0;
    let y = 0;

    withManualLoop(frame => {
      const draggable = createDraggable($target, {
        container: $container,
        releaseStiffness: 10000,
        releaseDamping: 300,
        onUpdate: () => {
          updates++;
        },
        onSettle: () => {
          expect(updates).to.be.above(1);
          resolve();
          draggable.revert();
        }
      });

      expect(updates).to.equal(0);

      createMouseEvent($target, 'down', x, y);

      const timer = createTimer({
        onBegin: () => createMouseEvent(document, 'move', ++x, 0),
        onUpdate: () => createMouseEvent(document, 'move', ++x, 0),
        onComplete: () => createMouseEvent(document, 'move', ++x, 0),
        duration: 100,
      });

      for (let time = 16; time <= 112; time += 16) frame(timer, time);
      // The pointer moves 2 px in the first and in the last of the 7 frames and 1 px in the others, the drag starts after 3 px and the 4 last frames move the element.
      expect(x).to.equal(9);
      expect(draggable.x).to.equal(9);
      expect(updates).to.equal(4);
    });

    // The frames after the release move the element at a velocity that the draggable reads from the host time.
    createMouseEvent(document, 'up', ++x, 0);
  });

  test('Touch dragging should work in Shadow DOM', resolve => {
    const $container = document.querySelector('#css-tests');
    const $host = document.createElement('div');
    $container.appendChild($host);

    const shadowRoot = $host.attachShadow({ mode: 'open' });
    const $target = document.createElement('div');
    $target.style.cssText = 'width: 100px; height: 100px;';
    shadowRoot.appendChild($target);

    let updates = 0;
    let x = 0;
    let y = 0;

    const draggable = createDraggable($target, {
      releaseStiffness: 10000,
      releaseDamping: 300,
      onUpdate: () => {
        updates++;
      },
      onSettle: () => {
        expect(updates).to.be.above(0);
        draggable.revert();
        $host.remove();
        resolve();
      }
    });

    expect(updates).to.equal(0);

    createTouchEvent($target, 'start', x, y);

    createTimer({
      onUpdate: () => createTouchEvent($target, 'move', ++x, 0),
      onComplete: () => {
        createTouchEvent($target, 'end', ++x, 0);
      },
      duration: 100,
    });
  });

  test('Throws a TypeError on assignment to the velocity of a draggable', () => {
    const draggable = createDraggable('#target-id');
    // @ts-expect-error - velocity is read only
    expect(() => { draggable.velocity = 5; }).to.throw(TypeError);
    expect(draggable.velocity).to.equal(0);
    draggable.revert();
  });

});

