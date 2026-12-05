import { DEFAULT_AGENT, agentDockerBlock, agentMounts, resolveAgent } from './agents.mjs';

/**
 * Generates optional `--docker` production Nginx SPA Dockerfile and VS Code Dev Container files.
 * `agent` picks the AI coding agent (and its plugins) pre-installed in the Dev Container.
 */
export function createDockerFiles({ appSlug, appTitle, agent = DEFAULT_AGENT }) {
  agent = resolveAgent(agent);
  const mounts = agentMounts(agent);
  return [
    [
      '.dockerignore',
      `node_modules
dist
.git
.angular
`
    ],
    [
      'nginx.conf',
      `server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  gzip on;
  gzip_types text/plain text/css application/javascript application/json image/svg+xml;

  location / {
    try_files $uri $uri/ /index.html;
  }

  location ~* \\.(js|css|svg|png|jpg|woff2|bin|gz)$ {
    expires 7d;
    add_header Cache-Control "public, immutable";
  }
}
`
    ],
    [
      'Dockerfile',
      `# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NG_CLI_ANALYTICS=false

COPY package*.json .npmrc ./
RUN if [ -f package-lock.json ]; then npm ci --legacy-peer-deps; else npm install --legacy-peer-deps; fi

COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/${appSlug}/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
`
    ],
    [
      '.devcontainer/Dockerfile',
      `# syntax=docker/dockerfile:1
FROM node:22-bookworm

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \\
    git curl ca-certificates build-essential jq procps sudo chromium \\
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p -m 755 /etc/apt/keyrings \\
    && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \\
       -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \\
    && chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg \\
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \\
       > /etc/apt/sources.list.d/github-cli.list \\
    && apt-get update \\
    && apt-get install -y --no-install-recommends gh \\
    && rm -rf /var/lib/apt/lists/*

ENV CHROME_BIN=/usr/bin/chromium

RUN echo "node ALL=(ALL) NOPASSWD:ALL" >> /etc/sudoers.d/node \\
    && chmod 0440 /etc/sudoers.d/node

RUN npm install -g @angular/cli

USER node
ENV PATH="/home/node/.local/bin:\${PATH}"

${agentDockerBlock(agent)}

WORKDIR /workspace
EXPOSE 4200 9876
CMD ["/bin/bash"]
`
    ],
    [
      '.devcontainer/devcontainer.json',
      JSON.stringify(
        {
          name: `${appTitle} (Dev Container)`,
          build: {
            dockerfile: 'Dockerfile',
            context: '..',
            args: {
              AI_AGENT: agent
            }
          },
          // Fixed container name matching the repo, so it is easy to find and prune.
          runArgs: ['--name', appSlug],
          workspaceFolder: '/workspace',
          workspaceMount:
            'source=${localWorkspaceFolder},target=/workspace,type=bind,consistency=delegated',
          ...(mounts.length ? { mounts } : {}),
          forwardPorts: [4200, 9876],
          remoteUser: 'node',
          postCreateCommand:
            'git submodule update --init --recursive 2>/dev/null || true; [ -f package.json ] && npm install --legacy-peer-deps || true'
        },
        null,
        2
      ) + '\n'
    ]
  ];
}
