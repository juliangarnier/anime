import { test } from 'node:test';
import assert from 'node:assert/strict';

import { prefixLines } from '../../scripts/dev.mjs';

test('each line of npm run dev gets the label once, also a line that comes in two chunks, and the last one without a line end', () => {
  /** @type {string[]} */
  const written = [];
  const lines = prefixLines('[lib 1.0.0]', (line) => written.push(line));
  lines.write('js built\ntypes bu');
  assert.deepEqual(written, ['[lib 1.0.0] js built\n'], 'half a line is written before its end, or a line has no label');
  lines.write('ilt\n\nwatching');
  assert.deepEqual(written, ['[lib 1.0.0] js built\n', '[lib 1.0.0] types built\n', '[lib 1.0.0] \n'], 'a line in two chunks gets two labels, or an empty line is lost');
  lines.end();
  lines.end();
  assert.deepEqual(written.slice(3), ['[lib 1.0.0] watching\n'], 'the last line is lost, or written twice');
});
