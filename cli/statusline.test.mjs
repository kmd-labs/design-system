import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

// Scaffolded apps copy this file, so the status line ships with every app.
const { statusLine } = JSON.parse(fs.readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8'));
const run = input => execSync(statusLine.command, { input, shell: '/bin/bash' }).toString().trim();

test('status line shows plan usage, context and cost', () => {
  const now = Math.floor(Date.now() / 1000);
  const out = run(JSON.stringify({
    rate_limits: { five_hour: { used_percentage: 42.3, resets_at: now + 5000 }, seven_day: { used_percentage: 10, resets_at: now + 300000 } },
    context_window: { used_percentage: 17.6 },
    cost: { total_cost_usd: 1.234 }
  }));
  assert.match(out, /^5h 42% \(resets 1h2\dm\) \| 7d 10% \(resets 3d1\dh\) \| ctx 18% \| \$1\.23$/);
});

test('status line skips missing fields and survives bad input', () => {
  assert.equal(run(JSON.stringify({ context_window: { used_percentage: 5 } })), 'ctx 5%');
  assert.equal(run(''), '');
});
