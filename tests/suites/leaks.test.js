import {
  expect, forEachChildren, withManualLoop,
} from '../utils.js';

import {
  engine,
} from '../../dist/modules/index.js';

suite('Leaks', () => {
  test('Engine should not contain any active tickable', () => {
    withManualLoop(() => {
      const time = performance.now();
      // The first frame reads the pause or the end of each tickable, the second removes it from the engine.
      engine.update(time + 16);
      engine.update(time + 32);
      forEachChildren(engine, child => {
        console.warn('Active child id:', child.id);
      });
      expect(engine._tail).to.equal(null);
    });
  });
});