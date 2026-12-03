import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { colorLevel, consoleLogger } from '../src/log.mjs';

describe('colorLevel', () => {
  const cases = [
    ['a pipe gets no color', {}, false, 0],
    ['a terminal gets basic colors', {}, true, 1],
    ['a truecolor terminal gets label swatches', { COLORTERM: 'truecolor' }, true, 3],
    ['24bit is the other spelling of truecolor', { COLORTERM: '24bit' }, true, 3],
    ['NO_COLOR wins over the terminal', { NO_COLOR: '1', COLORTERM: 'truecolor' }, true, 0],
    ['NO_COLOR wins over FORCE_COLOR', { NO_COLOR: '1', FORCE_COLOR: '3' }, true, 0],
    ['an empty NO_COLOR is ignored', { NO_COLOR: '' }, true, 1],
    ['FORCE_COLOR colors a pipe', { FORCE_COLOR: '1' }, false, 1],
    ['FORCE_COLOR=3 forces truecolor', { FORCE_COLOR: '3' }, false, 3],
    ['FORCE_COLOR=0 disables color', { FORCE_COLOR: '0' }, true, 0],
  ];
  for (const [title, env, isTTY, expected] of cases) {
    it(title, () => assert.equal(colorLevel(env, isTTY), expected));
  }
});

describe('consoleLogger', () => {
  const create = { type: 'create', name: '🐛 Fix', color: 'dc3545', description: '' };
  const recolor = { type: 'update', name: 'docs', changes: { color: '17a2b8' } };
  const remove = { type: 'delete', name: 'old' };

  /** @param {0 | 1 | 3} level */
  const capture = (level) => {
    const lines = [];
    return { lines, log: consoleLogger({ level, write: (line) => lines.push(line) }) };
  };

  it('prints plain operations without color', () => {
    const { lines, log } = capture(0);
    log.op(create, true);
    log.op(remove, false);
    assert.deepEqual(lines, ['[dry-run] + create  "🐛 Fix" #dc3545', '- delete  "old"']);
  });

  it('colors the line by kind of operation', () => {
    const { lines, log } = capture(1);
    log.op(create, false);
    log.op(recolor, false);
    log.op(remove, false);
    assert.deepEqual(lines.map((line) => line.slice(0, 5)), ['\x1b[32m', '\x1b[33m', '\x1b[31m']);
    assert.ok(lines.every((line) => !line.includes('[48;2;')), 'no swatch without truecolor');
  });

  it('shows the real color of the label on a truecolor terminal', () => {
    const { lines, log } = capture(3);
    log.op(create, false);
    log.op(recolor, false);
    log.op(remove, false);
    assert.ok(lines[0].includes('\x1b[48;2;220;53;69m  \x1b[0m'), lines[0]);
    assert.ok(lines[1].includes('\x1b[48;2;23;162;184m  \x1b[0m'), lines[1]);
    assert.ok(!lines[2].includes('[48;2;'), 'a deleted label has no target color');
  });
});
