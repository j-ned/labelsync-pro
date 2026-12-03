import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ConfigError, loadConfig, parseConfig } from '../src/config.mjs';

const problemsOf = (data) => {
  try {
    parseConfig(data);
  } catch (err) {
    assert.ok(err instanceof ConfigError);
    return err.problems;
  }
  assert.fail('expected a ConfigError');
};

describe('parseConfig', () => {
  it('accepts the v1 bare array format', () => {
    const config = parseConfig([{ name: 'bug', color: 'D73A4A' }]);
    assert.deepEqual(config, { labels: [{ name: 'bug', color: 'd73a4a', description: '', aliases: [] }], exclude: [] });
  });

  it('accepts the object format with $schema, exclude and aliases', () => {
    const config = parseConfig({
      $schema: 'x',
      labels: [{ name: 'fix', color: '#ff0000', description: 'Fix', aliases: ['bug'] }],
      exclude: ['me/repo'],
    });
    assert.equal(config.labels[0].color, 'ff0000');
    assert.deepEqual(config.labels[0].aliases, ['bug']);
    assert.deepEqual(config.exclude, ['me/repo']);
  });

  it('reports every problem at once', () => {
    const problems = problemsOf({ labels: [{ name: '', color: 'red' }, { name: 'ok', color: 'aaaaaa', extra: 1 }], foo: 1 });
    assert.equal(problems.length, 4);
  });

  it('rejects names colliding case-insensitively, aliases included', () => {
    assert.equal(problemsOf([{ name: 'Bug', color: 'aaaaaa' }, { name: 'bug', color: 'aaaaaa' }]).length, 1);
    assert.equal(problemsOf([{ name: 'fix', color: 'aaaaaa', aliases: ['bug'] }, { name: 'BUG', color: 'aaaaaa' }]).length, 1);
  });

  it('enforces GitHub length limits, counting emoji as characters', () => {
    assert.doesNotThrow(() => parseConfig([{ name: '🐛'.repeat(50), color: 'aaaaaa' }]));
    assert.equal(problemsOf([{ name: 'x'.repeat(51), color: 'aaaaaa' }]).length, 1);
    assert.equal(problemsOf([{ name: 'x', color: 'aaaaaa', description: 'd'.repeat(101) }]).length, 1);
  });

  it('rejects malformed exclude entries', () => {
    assert.equal(problemsOf({ labels: [{ name: 'x', color: 'aaaaaa' }], exclude: ['no-slash'] }).length, 1);
  });

  it('rejects an empty label list', () => {
    assert.ok(problemsOf([]).length > 0);
  });
});

describe('loadConfig', () => {
  it('explains a missing file', async () => {
    await assert.rejects(loadConfig('does/not/exist.json'), /actions\/checkout/);
  });

  it('downloads a config from a URL', async () => {
    const fetchImpl = async () => new Response(JSON.stringify([{ name: 'bug', color: 'aaaaaa' }]));
    const config = await loadConfig('https://example.com/labels.json', { fetchImpl });
    assert.equal(config.labels[0].name, 'bug');
  });

  it('ships valid presets', async () => {
    const dir = new URL('../presets/', import.meta.url);
    for (const file of await readdir(dir)) {
      const config = await loadConfig(new URL(file, dir).pathname);
      assert.ok(config.labels.length > 0, file);
    }
  });
});

describe('extends', () => {
  /** @type {string} */
  let dir;
  const write = (name, data) => writeFile(path.join(dir, name), JSON.stringify(data));
  const names = (config) => config.labels.map((label) => label.name);

  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'labelsync-extends-'));
    await write('base.json', {
      labels: [
        { name: 'Fix', color: 'dc3545', description: 'Base fix', aliases: ['bug'] },
        { name: 'Docs', color: '17a2b8' },
      ],
      exclude: ['me/base-excluded'],
    });
  });
  after(() => rm(dir, { recursive: true, force: true }));

  it('adds the labels of the extending config to the ones it extends, resolved next to the file', async () => {
    await write('child.json', { extends: './base.json', labels: [{ name: 'Security', color: '000000' }], exclude: ['me/own'] });
    const config = await loadConfig(path.join(dir, 'child.json'));
    assert.deepEqual(names(config), ['Fix', 'Docs', 'Security']);
    assert.deepEqual(config.exclude, ['me/base-excluded', 'me/own']);
  });

  it('lets the extending config redefine a label by name, whatever the case', async () => {
    await write('override.json', { extends: 'base.json', labels: [{ name: 'fix', color: 'ff0000' }] });
    const config = await loadConfig(path.join(dir, 'override.json'));
    assert.deepEqual(config.labels, [
      { name: 'Docs', color: '17a2b8', description: '', aliases: [] },
      { name: 'fix', color: 'ff0000', description: '', aliases: [] },
    ]);
  });

  it('gives a name claimed by the extending config priority over an inherited alias', async () => {
    await write('keep-bug.json', { extends: 'base.json', labels: [{ name: 'bug', color: 'd73a4a' }] });
    const config = await loadConfig(path.join(dir, 'keep-bug.json'));
    assert.deepEqual(names(config), ['Fix', 'Docs', 'bug']);
    assert.deepEqual(config.labels[0].aliases, []);
  });

  it('accepts a config that only extends, and several parents applied in order', async () => {
    await write('other.json', { labels: [{ name: 'Docs', color: '111111' }, { name: 'Chore', color: '6c757d' }] });
    await write('only.json', { extends: ['base.json', 'other.json'] });
    const config = await loadConfig(path.join(dir, 'only.json'));
    assert.deepEqual(names(config), ['Fix', 'Docs', 'Chore']);
    assert.equal(config.labels[1].color, '111111');
  });

  it('still requires labels when nothing is extended', () => {
    assert.match(problemsOf({ exclude: [] })[0], /"labels"/);
    assert.match(problemsOf({ extends: 42, labels: [{ name: 'x', color: 'aaaaaa' }] })[0], /"extends"/);
  });

  it('resolves a relative parent against the URL of a remote config', async () => {
    const files = {
      'https://example.com/team/labels.json': { extends: '../shared/base.json', labels: [{ name: 'Team', color: 'aaaaaa' }] },
      'https://example.com/shared/base.json': [{ name: 'Shared', color: 'bbbbbb' }],
    };
    const fetchImpl = async (url) => (files[url] ? new Response(JSON.stringify(files[url])) : new Response('', { status: 404 }));
    const config = await loadConfig('https://example.com/team/labels.json', { fetchImpl });
    assert.deepEqual(names(config), ['Shared', 'Team']);
  });

  it('refuses a remote config that reaches for a local file', async () => {
    const fetchImpl = async () => new Response(JSON.stringify({ extends: 'file:///etc/hostname', labels: [{ name: 'x', color: 'aaaaaa' }] }));
    await assert.rejects(loadConfig('https://example.com/labels.json', { fetchImpl }), /remote config can only extend http/);
  });

  it('reports a cycle instead of looping', async () => {
    await write('a.json', { extends: 'b.json', labels: [{ name: 'a', color: 'aaaaaa' }] });
    await write('b.json', { extends: 'a.json', labels: [{ name: 'b', color: 'bbbbbb' }] });
    await assert.rejects(loadConfig(path.join(dir, 'a.json')), /extends itself.*a\.json/s);
  });

  it('names the parent that cannot be loaded', async () => {
    await write('orphan.json', { extends: 'missing.json', labels: [{ name: 'x', color: 'aaaaaa' }] });
    await assert.rejects(loadConfig(path.join(dir, 'orphan.json')), /missing\.json/);
  });
});
