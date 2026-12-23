# Taleem documentation

| Document | What it covers |
|---|---|
| [project-brief.md](project-brief.md) | Product brief: problem, users, v1 scope, success criteria, open questions |
| [initiative-taleem-v1/](initiative-taleem-v1/prd-taleem-v1/prd-taleem-v1.md) | **Taleem v1 PRD**: OKRs, rules, epics and build order ([epics PDF](initiative-taleem-v1/prd-taleem-v1/taleem-v1-epics.pdf)) |
| [dev-log.md](dev-log.md) | Every step taken on the project, in order, with the commands used |
| [decisions/](decisions/) | Architecture Decision Records (ADRs): one file per decision and why |
| [architecture/api-conventions.md](architecture/api-conventions.md) | URL, versioning, auth and contract rules for the API (web and mobile clients) |
| [architecture/accounts-and-security.md](architecture/accounts-and-security.md) | Sign-up, verification, passwords, sessions, admin accounts, email |
| [architecture/media-and-performance.md](architecture/media-and-performance.md) | Uploading, converting and streaming lessons; photo and ID storage; speed targets, load and cost |
| [branding/taleem-brand-guide.pdf](branding/taleem-brand-guide.pdf) | **Brand and design guide** for people: logo, colours, type, forms, do and don’t |
| [branding/DESIGN.md](branding/DESIGN.md) | The same rules as exact values, for developers and AI agents |
| [guides/docker.md](guides/docker.md) | Running, building and troubleshooting the Docker setup |
| [guides/bmad.md](guides/bmad.md) | Using the BMAD Method agents to plan and build features |

BMAD planning outputs (PRD, architecture, epics, stories) will also be saved under `docs/` as they are produced.

## How to keep the docs current

1. Every change adds an entry at the top of [dev-log.md](dev-log.md).
2. A choice between real alternatives gets a new ADR in [decisions/](decisions/) (copy the format of an existing one, next number).
3. If a change affects how to run, build or call something, update the matching guide or convention page in the same commit.
