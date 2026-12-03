// @ts-check
import { describeOp } from './plan.mjs';

/**
 * @typedef {import('./labelsync.mjs').Logger} Logger
 * @typedef {import('./plan.mjs').Op} Op
 * @typedef {0 | 1 | 3} ColorLevel   none, basic ANSI colors, 24-bit colors
 */

const SIGN_COLOR = /** @type {const} */ ({ create: '32', update: '33', delete: '31' });

/**
 * Logger using GitHub Actions workflow commands, so errors show up as annotations
 * and every repository gets a collapsible group.
 * @returns {Logger}
 */
export function actionsLogger() {
  return {
    info: (m) => console.log(m),
    warn: (m) => console.log(`::warning::${escape(m)}`),
    error: (m) => console.log(`::error::${escape(m)}`),
    op: (op, dryRun) => console.log(formatOp(op, dryRun)),
    startGroup: (title) => console.log(`::group::${title}`),
    endGroup: () => console.log('::endgroup::'),
  };
}

/**
 * Terminal logger for the CLI. On a 24-bit terminal every operation shows the color the label will have.
 * @param {object} [options]
 * @param {ColorLevel} [options.level]
 * @param {(line: string) => void} [options.write]   where regular lines go (stderr when stdout carries JSON)
 * @returns {Logger}
 */
export function consoleLogger({ level = colorLevel(), write = console.log } = {}) {
  const paint = (/** @type {string} */ code, /** @type {string} */ m) => (level > 0 ? `\x1b[${code}m${m}\x1b[0m` : m);
  return {
    info: (m) => write(m),
    warn: (m) => console.warn(paint('33', `warning: ${m}`)),
    error: (m) => console.error(paint('31', `error: ${m}`)),
    op: (op, dryRun) => {
      const line = paint(SIGN_COLOR[op.type], formatOp(op, dryRun));
      write(level === 3 ? `${swatch(targetColor(op))} ${line}` : line);
    },
    startGroup: (title) => write(`\n${paint('1', title)}`),
    endGroup: () => {},
  };
}

/**
 * How much color the output supports, following the NO_COLOR and FORCE_COLOR conventions.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {boolean} [isTTY]
 * @returns {ColorLevel}
 */
export function colorLevel(env = process.env, isTTY = Boolean(process.stdout.isTTY)) {
  if (env.NO_COLOR) return 0;
  const forced = env.FORCE_COLOR;
  if (forced) return forced === '0' || forced === 'false' ? 0 : forced === '3' ? 3 : 1;
  if (!isTTY) return 0;
  return env.COLORTERM === 'truecolor' || env.COLORTERM === '24bit' ? 3 : 1;
}

/** @param {Op} op @param {boolean} dryRun */
function formatOp(op, dryRun) {
  return `${dryRun ? '[dry-run] ' : ''}${describeOp(op)}`;
}

/** The color the label ends up with, when the operation sets one. @param {Op} op */
function targetColor(op) {
  if (op.type === 'create') return op.color;
  return op.type === 'update' ? op.changes.color : undefined;
}

/** Two cells painted in `color` (6 hex digits), or as many spaces to keep lines aligned. @param {string | undefined} color */
function swatch(color) {
  if (color === undefined) return '  ';
  const value = Number.parseInt(color, 16);
  return `\x1b[48;2;${value >> 16};${(value >> 8) & 255};${value & 255}m  \x1b[0m`;
}

/** Workflow commands need %, CR and LF escaped. @param {string} m */
function escape(m) {
  return m.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}
