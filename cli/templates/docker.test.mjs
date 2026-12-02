import test from 'node:test';
import assert from 'node:assert/strict';
import { createDockerFiles } from './docker.mjs';

function toFileMap(entries) {
  return new Map(entries);
}

test('createDockerFiles returns expected files with Claude Code, plugins, and gh by default', () => {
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
  assert.ok(devDockerfile.includes('ARG INSTALL_CLAUDE=true'));
  assert.ok(devDockerfile.includes('ENV PATH="/home/node/.local/bin:${PATH}"'));
  assert.ok(devDockerfile.includes('https://claude.ai/install.sh'));
  assert.ok(devDockerfile.includes('code-review@claude-plugins-official'));
  assert.equal(devDockerfile.includes('ponytail@ponytail'), false);

  const devcontainer = JSON.parse(files.get('.devcontainer/devcontainer.json'));
  assert.equal(devcontainer.name, 'Solar Wind (Dev Container)');
  assert.equal(devcontainer.build.args.INSTALL_CLAUDE, 'true');
  assert.ok(devcontainer.postCreateCommand.includes('src/design-system/cli/skills.mjs'));
  assert.deepEqual(devcontainer.mounts, [
    'source=claude-config-${localWorkspaceFolderBasename},target=/home/node/.claude,type=volume',
  ]);
});

test('createDockerFiles disables Claude Code install and ~/.claude mount when withClaude is false', () => {
  const files = toFileMap(
    createDockerFiles({ appSlug: 'solar-wind', appTitle: 'Solar Wind', withClaude: false })
  );

  const devcontainer = JSON.parse(files.get('.devcontainer/devcontainer.json'));
  assert.equal(devcontainer.build.args.INSTALL_CLAUDE, 'false');
  assert.equal('mounts' in devcontainer, false);
});
