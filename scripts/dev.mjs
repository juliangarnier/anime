#!/usr/bin/env node
// npm run dev: rebuilds the modules and the types on each change, for the projects that link this
// checkout. Each line starts with the name and the version of this package, so this terminal
// reads apart from the ones of the other repositories.

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';

/**
 * Puts label in front of each line of the chunks it gets, and hands each whole line to write. A
 * chunk can end in the middle of a line, so that part waits for its end, or for end().
 * @param {string} label
 * @param {(line: string) => void} write
 */
export function prefixLines(label, write) {
  let rest = '';
  return {
    write(/** @type {string} */ chunk) {
      const lines = (rest + chunk).split('\n');
      rest = /** @type {string} */ (lines.pop());
      for (const line of lines) write(`${label} ${line}\n`);
    },
    end() {
      if (rest) write(`${label} ${rest}\n`);
      rest = '';
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..');
  const { name, version } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const label = styleText('yellow', `[${name} ${version}]`);
  const commands = [
    { command: 'node_modules/.bin/rollup', args: ['-c', '-w'] },
    { command: process.execPath, args: ['scripts/declarations.mjs', '-w'] },
  ];
  // The tools color their lines for a terminal, and a pipe is none, so they are told to.
  const color = process.stdout.isTTY ? { FORCE_COLOR: '1' } : {};
  const children = commands.map(({ command, args }) => {
    const child = spawn(command, args, { cwd: root, env: { ...process.env, ...color }, stdio: ['inherit', 'pipe', 'pipe'] });
    for (const [stream, out] of /** @type {const} */ ([[child.stdout, process.stdout], [child.stderr, process.stderr]])) {
      const lines = prefixLines(label, (line) => out.write(line));
      stream.setEncoding('utf8').on('data', lines.write).on('end', lines.end);
    }
    return child;
  });
  // One command that ends stops the others, so a build that failed does not leave half of them.
  for (const child of children) {
    child.on('exit', (code) => {
      process.exitCode ||= code ?? 1;
      for (const other of children) other.kill();
    });
  }
}
