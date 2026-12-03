import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exitCode } from '../src/report.mjs';

const op = { type: 'delete', name: 'old' };
const result = (overrides = {}) => ({ repo: 'me/a', status: 'synced', ops: [], unchanged: 1, extra: [], ...overrides });
const report = (...results) => ({ dryRun: true, prune: false, results, skipped: [] });

describe('exitCode', () => {
  it('is 0 when every repository is in sync', () => {
    assert.equal(exitCode(report(result()), { failOnDrift: true }), 0);
  });

  it('is 0 for planned changes unless drift must fail', () => {
    assert.equal(exitCode(report(result({ ops: [op] })), { failOnDrift: false }), 0);
  });

  it('is 2 when a repository drifted from the config', () => {
    assert.equal(exitCode(report(result(), result({ ops: [op] })), { failOnDrift: true }), 2);
  });

  it('is 1 when a repository failed, drift or not', () => {
    const failed = result({ status: 'failed', error: 'boom' });
    assert.equal(exitCode(report(failed, result({ ops: [op] })), { failOnDrift: true }), 1);
    assert.equal(exitCode(report(failed), { failOnDrift: false }), 1);
  });
});
