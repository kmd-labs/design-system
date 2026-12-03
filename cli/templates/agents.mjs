/**
 * AI coding agents the Dev Container can pre-install, each with the same third-party plugins.
 * Every agent installs plugins through its own plugin system, so hooks and commands come along too.
 */

export const DEFAULT_AGENT = 'claude';

/** Third-party plugins installed for every agent. Listed in the README with their licences. */
export const PLUGINS = [
  { name: 'ponytail', repo: 'DietrichGebert/ponytail', license: 'MIT' },
  { name: 'modern-web-guidance', repo: 'GoogleChrome/modern-web-guidance', license: 'Apache-2.0' }
];

export const AGENTS = {
  claude: {
    label: 'Claude Code',
    install: [
      'curl -fsSL https://claude.ai/install.sh | bash',
      '(claude plugin marketplace add anthropics/claude-plugins-official || true)',
      'claude plugin install code-review@claude-plugins-official',
      'claude plugin marketplace add DietrichGebert/ponytail',
      'claude plugin install ponytail@ponytail',
      'claude plugin marketplace add GoogleChrome/modern-web-guidance',
      'claude plugin install modern-web-guidance@googlechrome'
    ],
    version: 'claude --version',
    // Volume names are kept stable: `claude-config-*` is what existing Dev Containers already use.
    volumes: [['claude-config', '/home/node/.claude']]
  },
  antigravity: {
    label: 'Antigravity CLI',
    install: [
      'curl -fsSL https://antigravity.google/cli/install.sh | bash',
      'agy plugin install https://github.com/DietrichGebert/ponytail',
      'agy plugin install https://github.com/GoogleChrome/modern-web-guidance'
    ],
    version: 'agy --version',
    volumes: [['antigravity-config', '/home/node/.gemini']]
  },
  opencode: {
    label: 'OpenCode',
    install: [
      'curl -fsSL https://opencode.ai/install | OPENCODE_INSTALL_DIR=/home/node/.local/bin bash',
      'opencode plugin add @dietrichgebert/ponytail',
      // modern-web-guidance ships no OpenCode plugin, so its skill is copied into OpenCode's skills folder.
      'git clone --depth 1 https://github.com/GoogleChrome/modern-web-guidance /tmp/mwg',
      'mkdir -p /home/node/.config/opencode/skills',
      'cp -r /tmp/mwg/skills/modern-web-guidance /home/node/.config/opencode/skills/',
      'rm -rf /tmp/mwg'
    ],
    version: 'opencode --version',
    volumes: [
      ['opencode-config', '/home/node/.config/opencode'],
      ['opencode-data', '/home/node/.local/share/opencode']
    ]
  },
  none: { label: 'None', install: [], version: null, volumes: [] }
};

export const AGENT_NAMES = Object.keys(AGENTS);

/** Throws on an unknown agent name so a typo fails the scaffold instead of silently installing nothing. */
export function resolveAgent(name = DEFAULT_AGENT) {
  const key = String(name).trim().toLowerCase();
  if (!AGENTS[key]) {
    throw new Error(`Unknown agent "${name}". Choose one of: ${AGENT_NAMES.join(', ')}.`);
  }
  return key;
}

/** The Dockerfile block for one agent: a `case` on the AI_AGENT build arg covering every agent. */
export function agentDockerBlock(defaultAgent) {
  const branches = AGENT_NAMES.filter(name => AGENTS[name].install.length)
    .map(name => `      ${name}) \\\n        ${AGENTS[name].install.join(' \\\n        && ')} ;; \\`)
    .join('\n');
  return `ARG AI_AGENT=${defaultAgent}
RUN case "$AI_AGENT" in \\
${branches}
      none) ;; \\
      *) echo "Unknown AI_AGENT: $AI_AGENT" >&2; exit 1 ;; \\
    esac`;
}

/** Named volumes that keep the agent's sign-in and settings across container rebuilds. */
export function agentMounts(agent) {
  return AGENTS[agent].volumes.map(
    ([prefix, target]) => `source=${prefix}-\${localWorkspaceFolderBasename},target=${target},type=volume`
  );
}
