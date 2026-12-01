#!/usr/bin/env node
// Writes the declarations of src into dist/modules, as tsc -p tsconfig.types.json does, without the
// declarations that a JSDoc @internal tag marks, so the types of the package show only its public
// API. The stripInternal option of tsc does not apply to JavaScript sources. With -w, it writes
// them again on each change.

import { resolve } from 'node:path';
import ts from 'typescript';

/** The declarations in text without the ones that a JSDoc @internal tag marks. @param {string} text */
function stripInternal(text) {
  /** @type {ts.Node[]} */
  const internal = [];
  ts.createSourceFile('', text, ts.ScriptTarget.Latest, true).forEachChild(function find(node) {
    if (ts.getJSDocTags(node).some(tag => tag.tagName.text === 'internal')) internal.push(node);
    else node.forEachChild(find);
  });
  return internal.reduceRight((stripped, node) => stripped.slice(0, node.getFullStart()) + stripped.slice(node.end), text);
}

const watch = process.argv.includes('-w');
/** @type {ts.System} */
const system = { ...ts.sys, writeFile: (path, text, bom) => ts.sys.writeFile(path, stripInternal(text), bom) };
// Without -w, the watch status messages stay out of the output, as with tsc, and the error count sets the exit code.
/** @type {ts.WatchStatusReporter | undefined} */
const reportStatus = watch ? undefined : (diagnostic, newLine, options, errorCount) => { if (errorCount) process.exitCode = 1; };
const config = resolve(import.meta.dirname, '../tsconfig.types.json');
const program = ts.createWatchProgram(ts.createWatchCompilerHost(config, { preserveWatchOutput: true }, system, undefined, undefined, reportStatus));
if (!watch) program.close();
