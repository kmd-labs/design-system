#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DESIGN_SYSTEM_ROOT = path.resolve(__dirname, '..');

export const DEFAULT_MANIFEST_PATH = path.join(DESIGN_SYSTEM_ROOT, 'skills.json');

/** Reads and validates a skills.json manifest file. */
export function loadSkillsManifest(manifestPath = DEFAULT_MANIFEST_PATH) {
  const raw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(raw);

  if (!Array.isArray(manifest?.agents) || !Array.isArray(manifest?.skills)) {
    throw new Error(`Invalid skills manifest at ${manifestPath}: expected "agents" and "skills" arrays.`);
  }

  return manifest;
}

/** Builds the `npx skills add` CLI argument list for a manifest entry. */
export function buildSkillsArgs(entry, agents) {
  let skillArgs = [];
  if (typeof entry.skill === 'string' && entry.skill.trim() !== '') {
    skillArgs = ['--skill', entry.skill.trim()];
  } else if (Array.isArray(entry.skills)) {
    skillArgs = entry.skills.flatMap(s => ['--skill', s]);
  }

  const agentArgs = agents.flatMap(a => ['--agent', a]);

  return ['--yes', 'skills', 'add', entry.source, ...skillArgs, ...agentArgs, '--copy', '--yes'];
}

/** Syncs all skills declared in the manifest using `npx skills add --copy`. */
export function syncSkills({
  cwd = process.cwd(),
  manifestPath = DEFAULT_MANIFEST_PATH,
  dryRun = false,
  runner = (cmd, args, opts) => execFileSync(cmd, args, { cwd: opts.cwd, stdio: 'inherit' }),
} = {}) {
  const manifest = loadSkillsManifest(manifestPath);
  const commands = [];

  for (const entry of manifest.skills) {
    const args = buildSkillsArgs(entry, manifest.agents);
    commands.push(['npx', ...args]);

    if (dryRun) {
      console.log(`npx ${args.join(' ')}`);
    } else {
      runner('npx', args, { cwd });
    }
  }

  return {
    installed: manifest.skills.map(s => s.skill || s.source),
    commands,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const dryRun = process.argv.includes('--dry-run');
  const manifestIdx = process.argv.indexOf('--manifest');
  const manifestPath =
    manifestIdx !== -1 && process.argv[manifestIdx + 1]
      ? path.resolve(process.cwd(), process.argv[manifestIdx + 1])
      : DEFAULT_MANIFEST_PATH;

  syncSkills({ cwd: process.cwd(), manifestPath, dryRun });
}
