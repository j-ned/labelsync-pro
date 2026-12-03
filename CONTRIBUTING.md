# Contributing to LabelSync Pro

Thanks for helping. Issues and pull requests can be written in English or French.

## Reporting a bug

[Open a bug report](https://github.com/j-ned/labelsync-pro/issues/new?template=bug_report.yml). The most useful reports include:

- how you run it (Action or CLI) and the version;
- the workflow step or the command line;
- the smallest config that reproduces the problem;
- the log or job summary, ideally from a dry run (`dry-run: true`, or the CLI without `--apply`).

Remove tokens and private repository names before pasting anything.

## Requesting a feature

[Open a feature request](https://github.com/j-ned/labelsync-pro/issues/new?template=feature_request.yml). Start with the problem you have rather than the solution: it is easier to find an option that fits the rest of the tool. For larger changes, open the issue before writing code, so we can agree on the approach.

## Sending a pull request

You need Node.js 22 or later. There is nothing to install: the project has no dependencies and no build step.

```bash
git clone https://github.com/j-ned/labelsync-pro.git
cd labelsync-pro
npm test            # run the tests (node --test)
npm run validate    # check the presets against the schema
```

To try the CLI on a real repository without changing anything (it only previews without `--apply`):

```bash
node src/cli.mjs --repo you/your-repo --config presets/emoji-en.json
```

A pull request is ready when:

- it does one thing, linked to an issue when there is one;
- `npm test` and `npm run validate` pass (CI runs them on Node.js 22 and 24);
- a bug fix comes with a test that fails without the fix;
- the README is updated in **both** English and French when an input, flag or config key changes;
- `CHANGELOG.md` describes the change under the next version.

### Where things are

| File | Role |
|---|---|
| `src/config.mjs` | Reads and validates the config, resolves `extends` |
| `src/plan.mjs` | Computes the changes between the config and a repository (pure, no I/O) |
| `src/github.mjs` | GitHub API client, retries, pagination |
| `src/labelsync.mjs` | Runs the sync across repositories |
| `src/main.mjs` / `src/cli.mjs` | Entry points for the Action and the CLI |
| `src/report.mjs` / `src/log.mjs` | Job summary and terminal output |
| `presets/` / `schema/` | Ready-made label sets and the JSON schema |

Most logic changes belong in `src/plan.mjs` or `src/config.mjs`, which are pure and the easiest to test.

## License

By contributing, you agree that your contributions are released under the [MIT License](LICENSE).
