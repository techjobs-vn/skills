# TechJobs.vn plugin

Tech jobs in Vietnam for your agent. The plugin connects your agent to the [techjobs.vn](https://techjobs.vn/mcp) MCP server (open IT jobs, companies, student programs; sign-in only for your own CV and Apply Tracker) and adds four skills.

## Getting started

Add the plugin from the Claude directory, then ask, for example: "Find 5 senior React jobs in Ho Chi Minh City posted in the last 7 days." Searching needs no account.

## Skills

| Skill | What it does |
|-------|--------------|
| `techjobs` | Says which techjobs.vn tool to use when, and the rules for using them. |
| `vn-job-search` | Saves your targets and dealbreakers, triages a shortlist, scores each JD against your CV with evidence and saves the evaluation, then tailors the CV, asks for a referral, tracks the application and drafts follow-ups. |
| `vn-interview` | Prepares each interview round, runs a mock interview with feedback, debriefs into your Apply Tracker and keeps a story bank where every figure keeps its source. |
| `vn-offer-check` | Gross to Net with 2026 Vietnam tax and insurance rules, offer comparison, a plain reading of the contract and the terms to ask about. |

## What the plugin sends and runs

- The MCP server is `https://techjobs.vn/mcp`. Searching needs no account. When a tool needs your CV or tracker, techjobs.vn asks you to sign in (OAuth). If the MCP tools are not available, the agent can search the same public jobs at `https://techjobs.vn/api/v1/jobs`. The plugin sends data only to techjobs.vn.
- No skill runs code on your machine. `vn-offer-check` works the arithmetic from the dated rates in its reference file.
- The skills never apply, submit or send anything on your behalf; they draft and you decide.

## Files on your machine

- Installing the plugin adds the TechJobs MCP server through the plugin's own `.mcp.json`. The skills do not install other plugins, marketplaces or skills, and do not add hooks.
- Optional house rules: the job-search, interview and offer skills read `.techjobs/house-rules.md` in your project and `~/.techjobs/house-rules.md` if they exist. The agent creates or changes that file only when you ask it to, after showing you the exact lines and getting your yes. You can edit or delete it any time.
- The skills never edit `AGENTS.md`, `CLAUDE.md` or any agent's settings, and never run install commands.

## Links

- Documentation: https://techjobs.vn/mcp/setup#claude
- Support: https://techjobs.vn/mcp/setup#mcp-support
- Privacy policy: https://techjobs.vn/privacy
- Source and issues: https://github.com/techjobs-vn/skills

MIT licensed, see `LICENSE`.
