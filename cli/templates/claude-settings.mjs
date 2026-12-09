/**
 * Returns the `.claude/settings.json` content for a scaffolded app.
 * The plan-usage status line is only kept for the Docker + Claude Code setup.
 */
export function createClaudeSettings(rawSettings, { withStatusLine = false } = {}) {
  const settings = JSON.parse(rawSettings);
  if (!withStatusLine) delete settings.statusLine;
  return `${JSON.stringify(settings, null, 2)}\n`;
}
