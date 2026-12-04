import test from 'node:test';
import assert from 'node:assert/strict';
import { createDockerFiles } from './docker.mjs';
import { AGENT_NAMES, resolveAgent } from './agents.mjs';

function toFileMap(entries) {
  return new Map(entries);
}

function devcontainerFor(agent) {
  const files = toFileMap(createDockerFiles({ appSlug: 'solar-wind', appTitle: 'Solar Wind', agent }));
  return JSON.parse(files.get('.devcontainer/devcontainer.json'));
}

test('createDockerFiles defaults to Claude Code with its plugins and gh', () => {
  const files = toFileMap(createDockerFiles({ appSlug: 'solar-wind', appTitle: 'Solar Wind' }));

  assert.deepEqual([...files.keys()], [
    '.dockerignore',
    'nginx.conf',
    'Dockerfile',
    '.devcontainer/Dockerfile',
    '.devcontainer/devcontainer.json',
  ]);

  const devDockerfile = files.get('.devcontainer/Dockerfile');
  assert.ok(devDockerfile.includes('githubcli-archive-keyring.gpg'));
  assert.ok(devDockerfile.includes('apt-get install -y --no-install-recommends gh'));
  assert.ok(devDockerfile.includes('ARG AI_AGENT=claude'));
  assert.ok(devDockerfile.includes('ENV PATH="/home/node/.local/bin:${PATH}"'));
  assert.ok(devDockerfile.includes('https://claude.ai/install.sh'));
  assert.ok(devDockerfile.includes('code-review@claude-plugins-official'));
  assert.ok(devDockerfile.includes('ponytail@ponytail'));
  assert.ok(devDockerfile.includes('modern-web-guidance@googlechrome'));

  const devcontainer = JSON.parse(files.get('.devcontainer/devcontainer.json'));
  assert.equal(devcontainer.name, 'Solar Wind (Dev Container)');
  assert.deepEqual(devcontainer.runArgs, ['--name', 'solar-wind']);
  assert.equal(devcontainer.build.args.AI_AGENT, 'claude');
  assert.deepEqual(devcontainer.mounts, [
    'source=claude-config-${localWorkspaceFolderBasename},target=/home/node/.claude,type=volume',
  ]);
});

test('every agent installs both plugins in the shared Dockerfile', () => {
  const devDockerfile = toFileMap(createDockerFiles({ appSlug: 'a', appTitle: 'A' })).get('.devcontainer/Dockerfile');
  assert.ok(devDockerfile.includes('agy plugin install https://github.com/DietrichGebert/ponytail'));
  assert.ok(devDockerfile.includes('agy plugin install https://github.com/GoogleChrome/modern-web-guidance'));
  assert.ok(devDockerfile.includes('opencode plugin add @dietrichgebert/ponytail'));
  assert.ok(devDockerfile.includes('/home/node/.config/opencode/skills/'));
});

test('the chosen agent sets the build arg and its own volumes', () => {
  assert.equal(devcontainerFor('antigravity').build.args.AI_AGENT, 'antigravity');
  assert.deepEqual(devcontainerFor('antigravity').mounts, [
    'source=antigravity-config-${localWorkspaceFolderBasename},target=/home/node/.gemini,type=volume',
  ]);
  assert.equal(devcontainerFor('opencode').mounts.length, 2);

  const none = devcontainerFor('none');
  assert.equal(none.build.args.AI_AGENT, 'none');
  assert.equal('mounts' in none, false);
});

test('resolveAgent accepts known agents and rejects typos', () => {
  assert.deepEqual(AGENT_NAMES, ['claude', 'antigravity', 'opencode', 'none']);
  assert.equal(resolveAgent(' Claude '), 'claude');
  assert.throws(() => resolveAgent('cluade'), /Unknown agent "cluade"/);
  assert.throws(() => createDockerFiles({ appSlug: 'a', appTitle: 'A', agent: 'gpt' }), /Unknown agent/);
});
