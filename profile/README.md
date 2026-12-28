# jpe-cribl 📦

**Nobody gets Cribl'd.** Packs for Cribl Stream (`cc-stream-*`) and Cribl Edge
(`cc-edge-*`).

[![Documentation](https://img.shields.io/badge/docs-docs.jacobpevans.com-4FB3A9?style=flat-square)](https://docs.jacobpevans.com)
[![Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-2F7E78?style=flat-square)](https://www.apache.org/licenses/LICENSE-2.0)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-E06B4A?style=flat-square)](https://www.conventionalcommits.org)

## What lives here

- Edge packs:
[`Claude Code`](https://github.com/jpe-cribl/cc-edge-claude-code-io),
[`Codex`](https://github.com/jpe-cribl/cc-edge-codex-io), and
[`unified logs`](https://github.com/jpe-cribl/cc-edge-macos-unified-logs-io).

- Stream packs and templates:
  [`MLX metrics`](https://github.com/jpe-cribl/cc-stream-apple-mlx-metrics),
  [`metrics`](https://github.com/jpe-cribl/cc-stream-cribl-edge-host-metrics),
  and [`pack template`](https://github.com/jpe-cribl/cc-stream-pack-template).

The full table below is regenerated every week from each repository's own
description and topics, so it never goes stale. (It also never takes a day
off.)

<!-- org-index:start -->

## Groups

Every repository, state, deployment, secret, dashboard, alert and page belongs to exactly one of these groups.
The list has [one source](https://github.com/jpe-ansible/homelab-contracts/blob/v5/schemas/groups-v1.json).

| Group | What belongs to it | Here |
| --- | --- | --- |
| [Proxmox](https://github.com/topics/group-proxmox) | Proxmox nodes, their hardware, guest images and templates, and remote consoles | 0 |
| [Networking](https://github.com/topics/group-networking) | Switches, access points, routing, name service, web entrances and mail relay | 0 |
| [Security](https://github.com/topics/group-security) | The secret store, sign-in, certificates, and who may read or change what | 0 |
| [Database](https://github.com/topics/group-database) | Shared database clusters, key-value stores and vector stores | 0 |
| [Storage](https://github.com/topics/group-storage) | Pools and drives, object storage, backup servers and archives | 0 |
| [CI/CD](https://github.com/topics/group-cicd) | GitHub settings, shared workflows, runners, deployment tools, registries and caches | 1 |
| [Observability](https://github.com/topics/group-observability) | Logs, metrics, traces, alerts, status pages and dashboards | 17 |
| [Productivity](https://github.com/topics/group-productivity) | Apps that track work, incidents and things, home pages and notifications | 0 |
| [LLM](https://github.com/topics/group-llm) | What runs a language model or leads to one: serving, router, gateways, chat, evals | 0 |
| [Hermes](https://github.com/topics/group-hermes) | Hermes agents, their web page and their memory | 0 |
| [Agents](https://github.com/topics/group-agents) | Coding agents, their sandboxes, instructions, skills and plugins | 1 |
| [Automation](https://github.com/topics/group-automation) | Workflow builders such as n8n, and what reads documents and web pages for them | 0 |
| [Media](https://github.com/topics/group-media) | Film, music, books and photos | 0 |
| [Smart home](https://github.com/topics/group-smarthome) | Home automation, voice, lights and printing | 0 |
| [Business](https://github.com/topics/group-business) | Apps that run a business, such as customer records and trading | 0 |
| [Workstation](https://github.com/topics/group-workstation) | Macs, Windows desktops and their Nix configuration | 0 |

## Repositories

### CI/CD

- [.github](https://github.com/jpe-cribl/.github): Organization profile and community defaults for Cribl pack development. (topics: ci-cd, cicd,
  community-health-files, cribl, devops, github-actions, organization-defaults)

### Observability

- [cc-edge-ai-transcript-shared-io](https://github.com/jpe-cribl/cc-edge-ai-transcript-shared-io): Cribl Edge pack: processes AI CLI session logs, normalizes
  events, and masks credential patterns. (topics: ai, ai-agents, cribl, cribl-edge, cribl-pack, data-masking, monitoring, observability, telemetry,
  typescript)
- [cc-edge-claude-code-io](https://github.com/jpe-cribl/cc-edge-claude-code-io): Cribl Edge starter pack: collects Claude Code session logs and OpenTelemetry
  data. (topics: claude-code, cribl, cribl-edge, cribl-pack, monitoring, observability, opentelemetry, python)
- [cc-edge-codex-io](https://github.com/jpe-cribl/cc-edge-codex-io): Cribl Edge pack: ingests OpenAI Codex CLI session transcripts. (topics: ai-agents,
  codex-cli, cribl, cribl-edge, cribl-pack, monitoring, observability, telemetry, typescript)
- [cc-edge-mlx-serving-io](https://github.com/jpe-cribl/cc-edge-mlx-serving-io): Cribl Edge pack: local MLX model serving logs and metrics (topics: cribl,
  cribl-edge, cribl-pack, mlx, monitoring, observability)
- [cc-edge-pack-template](https://github.com/jpe-cribl/cc-edge-pack-template): Template with reusable tests, release workflows, and scaffolding for Cribl Edge
  packs. (topics: cribl, cribl-edge, cribl-pack, github-actions, monitoring, observability, template, testing, typescript)
- [cc-stream-apple-mlx-metrics](https://github.com/jpe-cribl/cc-stream-apple-mlx-metrics): Cribl Stream pack: collects Apple MLX host metrics. (topics: cribl,
  cribl-pack, cribl-stream, metrics, mlx, monitoring, observability, typescript)
- [cc-stream-cribl-edge-host-metrics](https://github.com/jpe-cribl/cc-stream-cribl-edge-host-metrics): Cribl Stream pack: collects host metrics from Cribl
  Edge. (topics: cribl, cribl-pack, cribl-stream, metrics, monitoring, observability, typescript)
- [cc-stream-cribl-internal-telemetry](https://github.com/jpe-cribl/cc-stream-cribl-internal-telemetry): Cribl Stream pack: ingests platform telemetry and
  operational metrics. (topics: cribl, cribl-pack, cribl-stream, monitoring, observability, telemetry, typescript)
- [cc-stream-dynatrace-io](https://github.com/jpe-cribl/cc-stream-dynatrace-io): Cribl Stream pack: collects metrics from the Dynatrace Metrics API v2.
  (topics: cribl, cribl-pack, cribl-stream, dynatrace, metrics, monitoring, observability)
- [cc-stream-openrouter-rest-io](https://github.com/jpe-cribl/cc-stream-openrouter-rest-io): Cribl Stream pack: queries the OpenRouter REST API and processes
  its responses. (topics: api, cribl, cribl-pack, cribl-stream, monitoring, observability, openrouter, typescript)
- [cc-stream-pack-template](https://github.com/jpe-cribl/cc-stream-pack-template): Template with real-container end-to-end testing for Cribl Stream packs.
  (topics: cribl, cribl-pack, cribl-stream, github-actions, integration-testing, monitoring, observability, template, typescript)
- [cc-stream-raw-event-archive-io](https://github.com/jpe-cribl/cc-stream-raw-event-archive-io): Cribl Stream pack: archive every original event, unmodified,
  to S3-compatible object storage (topics: archive, cribl, cribl-pack, cribl-stream, monitoring, object-storage, observability)
- [cc-stream-secret-redaction-io](https://github.com/jpe-cribl/cc-stream-secret-redaction-io): Cribl Stream pack that masks credential patterns out of events,
  attached as a destination post-processing pipeline (topics: cribl, cribl-pack, cribl-stream, data-masking, log-management, monitoring, observability,
  redaction, security)
- [cc-stream-ubiquiti-firewall-io](https://github.com/jpe-cribl/cc-stream-ubiquiti-firewall-io): Cribl Stream pack: parses UniFi gateway firewall syslog into
  OCSF Network Activity and can produce CIM output. (topics: cribl, cribl-pack, cribl-stream, monitoring, observability, ocsf, syslog, typescript, unifi)
- [cc-stream-ubiquiti-firewall-splunk-io](https://github.com/jpe-cribl/cc-stream-ubiquiti-firewall-splunk-io): Cribl Stream pack: sends UniFi firewall denies
  to Splunk in full and converts accepted flows into 60-second metrics. (topics: cribl, cribl-pack, cribl-stream, metrics, monitoring, observability, splunk,
  syslog, typescript, unifi)
- [cc-stream-whenaireset-rest-io](https://github.com/jpe-cribl/cc-stream-whenaireset-rest-io): Cribl Stream pack: collects AI usage limit resets from the
  WhenAIReset API. (topics: ai, api, cribl, cribl-pack, cribl-stream, monitoring, observability, typescript)
- [cribl-ubiquiti-syslog](https://github.com/jpe-cribl/cribl-ubiquiti-syslog): Unmodified fork of the Cribl Ubiquiti syslog pack (install upstream releases)
  (topics: cribl, cribl-pack, cribl-stream, monitoring, observability, ubiquiti)

### Agents

- [agent-skills](https://github.com/jpe-cribl/agent-skills): Agent skills for building and reviewing Cribl apps and packs, for Claude Code and Codex. (topics:
  agent-skills, agents, ai-agents, claude-code, codex, cribl, cribl-packs)

### Other

- [cc-edge-macos-diagnostic-reports-io](https://github.com/jpe-cribl/cc-edge-macos-diagnostic-reports-io): Cribl Edge pack: macOS crash, hang and diagnostic
  reports (topics: cribl, cribl-edge, cribl-pack, macos)
- [cc-edge-macos-firewall-io](https://github.com/jpe-cribl/cc-edge-macos-firewall-io): Cribl Edge pack: macOS firewall logs (topics: cribl, cribl-edge,
  cribl-pack, macos)
- [cc-edge-macos-process-telemetry-io](https://github.com/jpe-cribl/cc-edge-macos-process-telemetry-io): Cribl Edge pack: macOS process lifecycle and
  per-process telemetry (topics: cribl, cribl-edge, cribl-pack, macos)
- [cc-edge-macos-unified-logs-io](https://github.com/jpe-cribl/cc-edge-macos-unified-logs-io): Cribl Edge pack: macOS unified log processing (topics: cribl,
  cribl-edge, cribl-pack, macos)
- [cc-edge-macos-ws-monitor-io](https://github.com/jpe-cribl/cc-edge-macos-ws-monitor-io): Cribl Edge pack: macOS window-server stall monitor samples and
  captures (topics: cribl, cribl-edge, cribl-pack, macos)
- [cc-stream-macos-fanout-io](https://github.com/jpe-cribl/cc-stream-macos-fanout-io): Cribl Stream pack: routes macOS telemetry to multiple event
  destinations. (topics: cribl, cribl-pack, cribl-stream, data-routing, macos, observability, typescript)

## Archived repositories (0)

No archived repositories.

<!-- org-index:end -->

## How to use it

Install a pack from the repository’s Releases page using its `.crbl` asset.

Every repository releases with
[release-please](https://github.com/googleapis/release-please). Pin the moving
major tag `v0` to get fixes and features as they land; pin an exact `vX.Y.Z`
tag when you need the same bytes forever.

## Contributing

Issues and pull requests are welcome. Use
[Conventional Commits](https://www.conventionalcommits.org), sign your
commits, and let CI finish before asking for review: every pull request is
linted, tested and reviewed by more than one model before a human signs off.
Found a security problem? Follow
[`SECURITY.md`](https://github.com/JacobPEvans/.github/blob/main/SECURITY.md)
instead of opening an issue.

## The family 👪

| Organization | What it holds |
| --- | --- |
| [JacobPEvans](https://github.com/JacobPEvans) | The front door: shared workflows, org defaults, docs. Commit on in. |
| [JacobPEvans-ai](https://github.com/JacobPEvans-ai) | AI coding-agent tooling, plugins and evals. The robots' workshop. |
| [jpe-ansible](https://github.com/jpe-ansible) | Ansible collections. Playbooks, not play-by-ear. |
| [jpe-opentofu](https://github.com/jpe-opentofu) | OpenTofu and Terraform modules and stacks. Plan twice, apply once. |
| [jpe-nix](https://github.com/jpe-nix) | Composable Nix flakes. Upstream defaults, your choices. |
| [jpe-splunk](https://github.com/jpe-splunk) | Splunk apps and configuration. A well-organized dump. |
| [jpe-cribl](https://github.com/jpe-cribl) | Cribl Stream and Edge packs. Nobody gets Cribl'd. |
| [jpe-siem-observability](https://github.com/jpe-siem-observability) | Dashboards, alert rules and wall displays. We watch the watchers. |
| [jpe-openbao-plugin-secrets](https://github.com/jpe-openbao-plugin-secrets) | OpenBao secrets-engine plugins. Keeping secrets is our Bao-nus. |

Architecture, decisions and how the pieces connect:
[docs.jacobpevans.com](https://docs.jacobpevans.com).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) unless a repository
says otherwise.
