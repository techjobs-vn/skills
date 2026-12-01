# Install TechJobs.vn in Cline

TechJobs.vn is a hosted remote MCP server (Streamable HTTP). There is nothing to clone, build or run locally and no API key to set. Searching jobs and companies works without an account.

## Steps

1. Open the MCP Servers panel in Cline, choose the Remote Servers tab, and add a server. Or edit `cline_mcp_settings.json` and add:

```json
{
  "mcpServers": {
    "techjobs": {
      "url": "https://techjobs.vn/mcp",
      "type": "streamableHttp",
      "disabled": false
    }
  }
}
```

2. Save. Cline connects to `https://techjobs.vn/mcp` and lists the tools.
3. Check it works: ask Cline for "tech jobs in Ho Chi Minh City" and confirm it calls `search_jobs` and returns jobs with techjobs.vn links.

## Sign-in

Public tools (`search_jobs`, `get_job`, `search_companies`, `get_company`, `search_remote_jobs`, `search_programs`) need no sign-in. Tools that touch your own CV or application tracker ask you to sign in through OAuth in the browser the first time you use them. The server never applies to a job or sends anything for you.

## Troubleshooting

- If the server shows as failed, confirm that `https://techjobs.vn/mcp` is reachable from your network and that the `type` is `streamableHttp`, not `sse`.
- Setup help and support: https://techjobs.vn/mcp/setup#mcp-support
- Full tool list: https://techjobs.vn/SKILL.md
