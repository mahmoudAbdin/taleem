# Working with the BMAD Method

BMAD Method 7.2.1 is installed for Claude Code as skills in `.claude/skills/`. Each skill is an AI agent with a role. Talk to them in Claude Code by name or role.

## Agents

| Agent | Role | Ask them for |
|---|---|---|
| `bmad` | Guide | "bmad, what should I do next?", help, install/update |
| Mary | Business analyst | Refining the brief, market and competitor research |
| John | Product manager | The PRD (product requirements) |
| Sally | UX designer | User flows, screens, design system |
| Winston | Architect | Architecture, technology choices, ADRs |
| Sofia | Product owner | Epics and stories (tickets), backlog |
| Amelia | Developer | Building stories: plan, code, review, verify |

## Planned order for Taleem

1. **Mary**: refine [project-brief.md](../project-brief.md) and answer its open questions.
2. **John**: write the PRD.
3. **Sally**: the logo and [design guide](../branding/DESIGN.md) (done). Screens are not designed in advance; they are built in code from the guide.
4. **Winston**: architecture (database, media storage and streaming, payments, auth), following [API conventions](../architecture/api-conventions.md).
5. **Sofia**: break the PRD into epics and stories.
6. **Amelia**: build the stories one by one, following the design guide for every screen.

Save every planning document under `docs/` and record each step in [dev-log.md](../dev-log.md).

## Updating BMAD

```powershell
npx bmad-method update
```
