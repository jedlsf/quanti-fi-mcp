# Connect QuantiFi to ChatGPT Desktop locally

This guide runs QuantiFi MCP as a local **stdio** process. ChatGPT Desktop starts the process on your computer when it needs the server. No Majikah-hosted endpoint or public MCP URL is needed.

## 1. Build QuantiFi MCP locally

Install Node.js \`^22.12.0 || ^24.0.0 || >=26.0.0\`, then use PowerShell:

~~~powershell
git clone https://github.com/jedlsf/quanti-fi-mcp.git
cd quanti-fi-mcp
npm ci
npm run check
npm run build
~~~

The executable entry point is \`dist/main.js\`. With no transport variable set, it now starts in stdio mode.

## 2. Add it in ChatGPT Desktop

In ChatGPT Desktop:

1. Open **Settings**.
2. Open **MCP servers**.
3. Choose **Add server**.
4. Give the server a name such as \`QuantiFi\`.
5. Choose **STDIO** as the transport.
6. Set the command to the absolute path of your Node.js executable (or \`node\` when it is on PATH).
7. Add \`dist/main.js\` as the argument and set the working directory to the cloned \`quanti-fi-mcp\` folder.
8. Save the server and restart/reload ChatGPT Desktop when prompted.

The fields in the application are the same process settings shown in the configuration example below. Use absolute paths if the application does not inherit the same PATH as your terminal.

## 3. Configuration-file alternative

ChatGPT Desktop, Codex CLI, and supported IDE integrations can use the Codex MCP configuration file. The usual paths are:

- Windows: \`%USERPROFILE%\\.codex\\config.toml\`
- macOS/Linux: \`~/.codex/config.toml\`

Add the following entry and replace the working directory with the folder where you cloned the repository:

~~~toml
[mcp_servers.quanti_fi]
command = "node"
args = ["dist/main.js"]
cwd = "C:/path/to/quanti-fi-mcp"
env = { MCP_TRANSPORT = "stdio" }
startup_timeout_sec = 20
tool_timeout_sec = 60
~~~

For example, if the repository is at \`C:\\PROJECT FILES\\QuantiFi\\quanti-fi-mcp\`, use:

~~~toml
cwd = "C:/PROJECT FILES/QuantiFi/quanti-fi-mcp"
~~~

The explicit \`MCP_TRANSPORT = "stdio"\` makes the intended transport unambiguous, although stdio is also the server default.

Restart or reload the ChatGPT Desktop app after editing the configuration. Open a conversation and use \`/mcp\` where supported to inspect the connected server and its tools.

## 4. Try QuantiFi

A good discovery-first prompt is:

> Use QuantiFi to find the formula for compound annual growth rate. Inspect its required inputs and validation status before calculating CAGR for a beginning value of 100, ending value of 150, and 3 periods. Preserve the SDK's decimal precision.

For formula groups that contain more than one operation, inspect \`quanti_fi_describe_formula\` and pass the exact \`operationId\` to \`quanti_fi_calculate\`.

## 5. Troubleshooting

**The server does not start**

- Confirm \`npm run build\` completed successfully.
- Confirm \`cwd\` points to the cloned repository, not its parent folder.
- Confirm \`dist/main.js\` exists.
- Run \`node dist/main.js\` from the repository folder in a terminal to check that Node can load the built entry point. In stdio mode the process waits for MCP protocol input; it is not intended to print a web URL.

**The tools do not appear**

- Restart ChatGPT Desktop after changing MCP configuration.
- Re-check the command, argument, and working-directory values.
- Inspect the app's MCP server diagnostics if available.

**I use ChatGPT in a browser**

ChatGPT's browser interface does not directly launch local stdio processes. For browser-based ChatGPT custom MCP connections, use a developer-owned HTTPS Streamable HTTP endpoint or OpenAI's Secure MCP Tunnel approach. See [Remote HTTP deployment](REMOTE_HTTP.md) and OpenAI's [custom MCP server connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers).

## References

- [OpenAI MCP integration guide](https://learn.chatgpt.com/docs/extend/mcp?surface=app)
- [OpenAI: Connecting custom MCP servers](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
