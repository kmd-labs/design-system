import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_MANIFEST_PATH,
  loadSkillsManifest,
  buildSkillsArgs,
  syncSkills,
} from './skills.mjs';

test('loadSkillsManifest reads default skills.json with provider-agnostic agents and skills', () => {
  const manifest = loadSkillsManifest(DEFAULT_MANIFEST_PATH);
  assert.deepEqual(manifest.agents, ['antigravity', 'claude-code', 'opencode']);
  assert.ok(manifest.skills.some(s => s.source === 'GoogleChrome/modern-web-guidance'));
  assert.ok(manifest.skills.some(s => s.source === 'DietrichGebert/ponytail'));
});

test('buildSkillsArgs handles single skill, multiple skills, and no skill', () => {
  const agents = ['antigravity', 'claude-code', 'opencode'];

  assert.deepEqual(
    buildSkillsArgs({ source: 'GoogleChrome/modern-web-guidance', skill: 'modern-web-guidance' }, agents),
    [
      '--yes',
      'skills',
      'add',
      'GoogleChrome/modern-web-guidance',
      '--skill',
      'modern-web-guidance',
      '--agent',
      'antigravity',
      '--agent',
      'claude-code',
      '--agent',
      'opencode',
      '--copy',
      '--yes',
    ]
  );

  assert.deepEqual(
    buildSkillsArgs({ source: 'owner/repo', skills: ['a', 'b'] }, ['antigravity']),
    ['--yes', 'skills', 'add', 'owner/repo', '--skill', 'a', '--skill', 'b', '--agent', 'antigravity', '--copy', '--yes']
  );

  assert.deepEqual(
    buildSkillsArgs({ source: 'owner/repo' }, ['opencode']),
    ['--yes', 'skills', 'add', 'owner/repo', '--agent', 'opencode', '--copy', '--yes']
  );
});

test('syncSkills executes runner for each entry and skips runner in dryRun mode', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kmd-skills-test-'));
  try {
    const manifestPath = path.join(tmpDir, 'skills.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        agents: ['antigravity', 'opencode'],
        skills: [
          { source: 'GoogleChrome/modern-web-guidance', skill: 'modern-web-guidance' },
          { source: 'DietrichGebert/ponytail', skill: 'ponytail' },
        ],
      })
    );

    const calls = [];
    const res = syncSkills({
      cwd: tmpDir,
      manifestPath,
      runner: (cmd, args, opts) => calls.push({ cmd, args, cwd: opts.cwd }),
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[0].cmd, 'npx');
    assert.equal(calls[0].cwd, tmpDir);
    assert.ok(calls[0].args.includes('--copy'));
    assert.ok(calls[0].args.includes('GoogleChrome/modern-web-guidance'));
    assert.ok(calls[1].args.includes('DietrichGebert/ponytail'));
    assert.deepEqual(res.installed, ['modern-web-guidance', 'ponytail']);

    const dryCalls = [];
    const dryRes = syncSkills({
      cwd: tmpDir,
      manifestPath,
      dryRun: true,
      runner: (cmd, args, opts) => dryCalls.push({ cmd, args, cwd: opts.cwd }),
    });
    assert.equal(dryCalls.length, 0);
    assert.equal(dryRes.commands.length, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
