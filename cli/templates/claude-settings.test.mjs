import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaudeSettings } from './claude-settings.mjs';

const raw = JSON.stringify({ model: 'opus', statusLine: { type: 'command', command: 'x' } });

test('createClaudeSettings drops statusLine by default', () => {
  const out = createClaudeSettings(raw);
  assert.deepEqual(JSON.parse(out), { model: 'opus' });
  assert.ok(out.endsWith('}\n'));
});

test('createClaudeSettings keeps statusLine when requested', () => {
  const out = JSON.parse(createClaudeSettings(raw, { withStatusLine: true }));
  assert.equal(out.model, 'opus');
  assert.equal(out.statusLine.command, 'x');
});
