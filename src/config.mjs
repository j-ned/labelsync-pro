// @ts-check
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * @typedef {object} Label
 * @property {string} name
 * @property {string} color        6 lowercase hex digits, no leading `#`
 * @property {string} description
 * @property {string[]} aliases    previous names, renamed in place so issues keep their label
 *
 * @typedef {object} Config
 * @property {Label[]} labels
 * @property {string[]} exclude    `owner/name` entries never touched
 */

// Limits enforced by the GitHub REST API.
const MAX_NAME = 50;
const MAX_DESCRIPTION = 100;
const COLOR = /^#?[0-9a-f]{6}$/i;
export const REPO_PATTERN = /^[^/\s]+\/[^/\s]+$/;

// Deep enough for preset → team → repository layering, small enough to stop a runaway remote chain.
const MAX_EXTENDS_DEPTH = 10;

const TOP_KEYS = new Set(['$schema', 'extends', 'labels', 'exclude']);
const LABEL_KEYS = new Set(['name', 'color', 'description', 'aliases']);

export class ConfigError extends Error {
  /** @param {string} source @param {string[]} problems */
  constructor(source, problems) {
    super(`Invalid config ${source}:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ConfigError';
    this.problems = problems;
  }
}

/**
 * Loads a config from a local path or an http(s) URL (handy to share one preset across repos),
 * following its `extends` chain.
 * @param {string} source
 * @param {{ fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<Config>}
 */
export function loadConfig(source, { fetchImpl = fetch } = {}) {
  return loadChain(source, fetchImpl, []);
}

/**
 * @param {string} source
 * @param {typeof fetch} fetchImpl
 * @param {string[]} chain   configs being loaded, outermost first
 * @returns {Promise<Config>}
 */
async function loadChain(source, fetchImpl, chain) {
  const id = isUrl(source) ? source : path.resolve(source);
  const label = chain.length > 0 ? `${source} (extended by ${chain.at(-1)})` : source;
  if (chain.includes(id)) throw new ConfigError(label, [`extends itself: ${[...chain, id].join(' → ')}`]);
  if (chain.length >= MAX_EXTENDS_DEPTH) throw new ConfigError(label, [`"extends" is nested more than ${MAX_EXTENDS_DEPTH} levels deep`]);

  const data = await readJson(source, label, fetchImpl);
  /** @type {Config[]} */
  const bases = [];
  for (const parent of parentsOf(data)) {
    bases.push(await loadChain(resolveParent(parent, id), fetchImpl, [...chain, id]));
  }
  return parseConfig(data, label, { bases });
}

/**
 * @param {string} source
 * @param {string} label
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<unknown>}
 */
async function readJson(source, label, fetchImpl) {
  let text;
  if (isUrl(source)) {
    const res = await fetchImpl(source);
    if (!res.ok) throw new ConfigError(label, [`HTTP ${res.status} while downloading the config`]);
    text = await res.text();
  } else {
    try {
      text = await readFile(source, 'utf8');
    } catch (err) {
      const hint = /** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT'
        ? 'file not found (did you run actions/checkout before LabelSync?)'
        : String(err);
      throw new ConfigError(label, [hint]);
    }
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    throw new ConfigError(label, [`not valid JSON: ${/** @type {Error} */ (err).message}`]);
  }
}

/**
 * Where a parent named in `extends` lives, relative to the config naming it.
 * A downloaded config must not be able to make us read local files.
 * @param {string} parent
 * @param {string} from   absolute path or URL of the extending config
 */
function resolveParent(parent, from) {
  if (!isUrl(from)) return isUrl(parent) ? parent : path.resolve(path.dirname(from), parent);
  const href = URL.canParse(parent, from) ? new URL(parent, from).href : '';
  if (!isUrl(href)) throw new ConfigError(from, [`a remote config can only extend http(s) URLs, got "${parent}"`]);
  return href;
}

/** The valid `extends` entries of a raw config; parseConfig reports the invalid ones. @param {unknown} data @returns {string[]} */
function parentsOf(data) {
  if (!isObject(data)) return [];
  const parents = typeof data.extends === 'string' ? [data.extends] : data.extends;
  return isParentList(parents) ? parents : [];
}

/** @param {unknown} value @returns {value is string[]} */
function isParentList(value) {
  return Array.isArray(value) && value.length > 0 && value.every((entry) => typeof entry === 'string' && entry.trim() !== '');
}

/**
 * Validates and normalizes a config. Accepts either a bare array of labels (v1 format)
 * or an object `{ extends, labels, exclude }`. Mirrors schema/labels.schema.json.
 * `bases` are the already loaded configs named by `extends`, in order: loadConfig provides them.
 * @param {unknown} data
 * @param {string} [source]
 * @param {{ bases?: Config[] }} [options]
 * @returns {Config}
 */
export function parseConfig(data, source = 'config', { bases = [] } = {}) {
  /** @type {string[]} */
  const problems = [];
  const root = Array.isArray(data) ? { labels: data } : data;

  if (!isObject(root)) throw new ConfigError(source, ['expected an array of labels or an object { "labels": [...] }']);

  for (const key of Object.keys(root)) {
    if (!TOP_KEYS.has(key)) problems.push(`unknown key "${key}"`);
  }

  const extended = root.extends !== undefined;
  if (extended && !isParentList(typeof root.extends === 'string' ? [root.extends] : root.extends)) {
    problems.push('"extends" must be a path or URL, or a non-empty array of them');
  }

  /** @type {Label[]} */
  const own = [];
  if (root.labels === undefined && extended) {
    // A config may only extend: its labels are the ones it inherits.
  } else if (!Array.isArray(root.labels) || root.labels.length === 0) {
    problems.push('"labels" must be a non-empty array');
  } else {
    root.labels.forEach((raw, i) => {
      const label = parseLabel(raw, `labels[${i}]`, problems);
      if (label) own.push(label);
    });
  }

  /** @type {string[]} */
  const exclude = bases.flatMap((base) => base.exclude);
  if (root.exclude !== undefined) {
    if (!Array.isArray(root.exclude)) {
      problems.push('"exclude" must be an array of "owner/name" strings');
    } else {
      root.exclude.forEach((repo, i) => {
        if (typeof repo !== 'string' || !REPO_PATTERN.test(repo)) problems.push(`exclude[${i}] must look like "owner/name"`);
        else exclude.push(repo);
      });
    }
  }

  const labels = overlay(bases.reduce((merged, base) => overlay(merged, base.labels), /** @type {Label[]} */ ([])), own);
  if (labels.length === 0 && problems.length === 0) problems.push('"labels" must be a non-empty array');

  // GitHub label names are case-insensitive: names and aliases must not collide.
  /** @type {Map<string, string>} */
  const seen = new Map();
  for (const label of labels) {
    for (const name of [label.name, ...label.aliases]) {
      const key = name.toLowerCase();
      const owner = seen.get(key);
      if (owner !== undefined) problems.push(`"${name}" is used more than once (also by "${owner}")`);
      else seen.set(key, label.name);
    }
  }

  if (problems.length > 0) throw new ConfigError(source, problems);
  return { labels, exclude: [...new Map(exclude.map((repo) => [repo.toLowerCase(), repo])).values()] };
}

/**
 * Layers `labels` over `base`. A name or alias used by the upper layer wins:
 * the inherited label of that name is replaced, an inherited alias of that name is dropped.
 * @param {Label[]} base
 * @param {Label[]} labels
 * @returns {Label[]}
 */
function overlay(base, labels) {
  const claimed = new Set(labels.flatMap((label) => [label.name, ...label.aliases]).map((name) => name.toLowerCase()));
  const inherited = base
    .filter((label) => !claimed.has(label.name.toLowerCase()))
    .map((label) => ({ ...label, aliases: label.aliases.filter((alias) => !claimed.has(alias.toLowerCase())) }));
  return [...inherited, ...labels];
}

/**
 * @param {unknown} raw
 * @param {string} at
 * @param {string[]} problems
 * @returns {Label | undefined}
 */
function parseLabel(raw, at, problems) {
  if (!isObject(raw)) {
    problems.push(`${at} must be an object`);
    return undefined;
  }
  const before = problems.length;

  for (const key of Object.keys(raw)) {
    if (!LABEL_KEYS.has(key)) problems.push(`${at}: unknown key "${key}"`);
  }

  const { name, color, description = '', aliases = [] } = raw;
  if (typeof name !== 'string' || name.trim() === '') problems.push(`${at}: "name" is required`);
  else if (name !== name.trim()) problems.push(`${at}: "name" has leading/trailing spaces`);
  else if ([...name].length > MAX_NAME) problems.push(`${at}: "name" exceeds ${MAX_NAME} characters`);

  if (typeof color !== 'string' || !COLOR.test(color)) problems.push(`${at}: "color" must be a 6-digit hex code like "d73a4a"`);

  if (typeof description !== 'string') problems.push(`${at}: "description" must be a string`);
  else if ([...description].length > MAX_DESCRIPTION) problems.push(`${at}: "description" exceeds ${MAX_DESCRIPTION} characters`);

  if (!Array.isArray(aliases) || aliases.some((a) => typeof a !== 'string' || a.trim() === '')) {
    problems.push(`${at}: "aliases" must be an array of non-empty strings`);
  }

  if (problems.length > before) return undefined;
  return {
    name: /** @type {string} */ (name),
    color: /** @type {string} */ (color).replace('#', '').toLowerCase(),
    description: /** @type {string} */ (description),
    aliases: /** @type {string[]} */ (aliases),
  };
}

/** @param {string} source */
function isUrl(source) {
  return /^https?:\/\//i.test(source);
}

/** @param {unknown} value @returns {value is Record<string, any>} */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
