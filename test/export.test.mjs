import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseConfig } from '../src/config.mjs';
import { exportConfig } from '../src/export.mjs';
import { planChanges } from '../src/plan.mjs';

const remote = [
  { name: 'bug', color: 'D73A4A', description: "Something isn't working" },
  { name: '🚀 Release', color: '0d6efd', description: null },
  { name: 'no description', color: 'ededed', description: '' },
];

describe('exportConfig', () => {
  it('describes the labels of a repository as a config with its schema', () => {
    assert.deepEqual(exportConfig(remote), {
      $schema: 'https://raw.githubusercontent.com/j-ned/labelsync-pro/master/schema/labels.schema.json',
      labels: [
        { name: 'bug', color: 'd73a4a', description: "Something isn't working" },
        { name: '🚀 Release', color: '0d6efd' },
        { name: 'no description', color: 'ededed' },
      ],
    });
  });

  it('produces a config that leaves the exported repository untouched', () => {
    const { labels } = parseConfig(exportConfig(remote));
    const plan = planChanges(labels, remote, { prune: true });
    assert.deepEqual(plan.ops, []);
    assert.equal(plan.unchanged, remote.length);
  });

  it('refuses a repository without labels, which no config can describe', () => {
    assert.throws(() => exportConfig([]), /no labels/);
  });
});
