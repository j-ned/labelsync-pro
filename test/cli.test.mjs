import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseConfig } from '../src/config.mjs';

const src = (file) => fileURLToPath(new URL(`../src/${file}`, import.meta.url));
const inSync = [{ name: 'bug', color: 'd73a4a', description: 'Broken' }];
const drifted = [{ name: 'bug', color: '000000', description: 'Broken' }];

/** Serves `labels` for me/app like the GitHub API and records every request. */
async function withApi(labels, fn) {
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(`${req.method} ${req.url}`);
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET' && req.url?.startsWith('/repos/me/app/labels')) return res.end(JSON.stringify(labels));
    res.statusCode = 404;
    res.end(JSON.stringify({ message: 'Not Found' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  try {
    return await fn(`http://127.0.0.1:${port}`, requests);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

/** @returns {Promise<{ code: number, stdout: string, stderr: string }>} */
function node(script, args, env) {
  return new Promise((resolve) => {
    execFile(process.execPath, [script, ...args], { env: { PATH: process.env.PATH, NO_COLOR: '1', ...env } }, (err, stdout, stderr) => {
      resolve({ code: err ? Number(err.code) : 0, stdout, stderr });
    });
  });
}

describe('command line', () => {
  /** @type {string} */
  let dir;
  /** @type {string} */
  let config;
  const cli = (api, ...args) => node(src('cli.mjs'), args, { GITHUB_TOKEN: 't', GITHUB_API_URL: api });

  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'labelsync-cli-'));
    config = path.join(dir, 'labels.json');
    await writeFile(config, JSON.stringify({ labels: [{ name: 'bug', color: 'd73a4a', description: 'Broken' }] }));
  });
  after(() => rm(dir, { recursive: true, force: true }));

  it('export prints a valid config for the labels of a repository', () =>
    withApi(inSync, async (api) => {
      const { code, stdout } = await cli(api, 'export', '--repo', 'me/app');
      assert.equal(code, 0);
      assert.deepEqual(parseConfig(JSON.parse(stdout)).labels, [{ name: 'bug', color: 'd73a4a', description: 'Broken', aliases: [] }]);
    }));

  it('export needs exactly one repository', () =>
    withApi(inSync, async (api) => {
      const { code, stderr } = await cli(api, 'export');
      assert.equal(code, 1);
      assert.match(stderr, /export: pass one --repo/);
    }));

  it('--check exits 0 when the repository matches the config', () =>
    withApi(inSync, async (api) => {
      assert.equal((await cli(api, '--check', '--repo', 'me/app', '--config', config)).code, 0);
    }));

  it('--check exits 2 on drift and writes nothing', () =>
    withApi(drifted, async (api, requests) => {
      const { code, stdout } = await cli(api, '--check', '--repo', 'me/app', '--config', config);
      assert.equal(code, 2);
      assert.match(stdout, /~ update  "bug" color #d73a4a/);
      assert.ok(requests.every((request) => request.startsWith('GET ')), requests.join(', '));
    }));

  it('--check and --apply contradict each other', () =>
    withApi(drifted, async (api, requests) => {
      const { code, stderr } = await cli(api, '--check', '--apply', '--repo', 'me/app', '--config', config);
      assert.equal(code, 1);
      assert.match(stderr, /--check cannot be combined with --apply/);
      assert.deepEqual(requests, []);
    }));

  it('--json prints only the report on stdout', () =>
    withApi(drifted, async (api) => {
      const { code, stdout, stderr } = await cli(api, '--json', '--repo', 'me/app', '--config', config);
      assert.equal(code, 0);
      const report = JSON.parse(stdout);
      assert.equal(report.dryRun, true);
      assert.deepEqual(report.totals, { repositories: 1, failed: 0, changes: 1 });
      assert.deepEqual(report.results[0].ops, [{ type: 'update', name: 'bug', changes: { color: 'd73a4a' } }]);
      assert.match(stderr, /~ update  "bug"/);
    }));
});

describe('action', () => {
  /** @type {string} */
  let dir;
  const action = (api, inputs) =>
    node(src('main.mjs'), [], {
      GITHUB_API_URL: api,
      GITHUB_REPOSITORY: 'me/app',
      GITHUB_OUTPUT: path.join(dir, 'output'),
      INPUT_TOKEN: 't',
      INPUT_CONFIG: path.join(dir, 'labels.json'),
      ...inputs,
    });

  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'labelsync-action-'));
    await writeFile(path.join(dir, 'labels.json'), JSON.stringify({ labels: [{ name: 'bug', color: 'd73a4a', description: 'Broken' }] }));
  });
  after(() => rm(dir, { recursive: true, force: true }));

  it('fail-on-drift fails the step without writing anything', () =>
    withApi(drifted, async (api, requests) => {
      const { code, stdout } = await action(api, { 'INPUT_FAIL-ON-DRIFT': 'true' });
      assert.notEqual(code, 0);
      assert.match(stdout, /::error::.*drifted from the config/);
      assert.ok(requests.every((request) => request.startsWith('GET ')), requests.join(', '));
      assert.match(await readFile(path.join(dir, 'output'), 'utf8'), /changes<<EOF_[^\n]+\n1\n/);
    }));

  it('fail-on-drift passes when the repository matches the config', () =>
    withApi(inSync, async (api) => {
      assert.equal((await action(api, { 'INPUT_FAIL-ON-DRIFT': 'true' })).code, 0);
    }));
});
