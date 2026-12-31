# Connect QuantiFi to ChatGPT with Secure MCP Tunnel

ChatGPT's browser interface does not launch a local STDIO process directly. OpenAI Secure MCP Tunnel lets ChatGPT reach a local QuantiFi MCP process through an outbound connection, without exposing a local port or publishing a public MCP endpoint.

This repository includes scripts for the local Windows workflow. After configuring the tunnel once, start it with:

~~~powershell
npm run tunnel:start
~~~

## 1. Prerequisites

- Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`
- Git and npm
- The full Windows `tunnel-client` ZIP archive from OpenAI Platform or the official releases page. The runtime-only ZIP archives are not used by this workflow.
- An existing OpenAI Platform tunnel ID.
- A runtime API key with Tunnels Read + Use permissions. Do not use an admin key for the long-running runtime.
- ChatGPT custom MCP server access in a supported plan/workspace.

OpenAI setup pages:

- [Platform Tunnels](https://platform.openai.com/settings/organization/tunnels)
- [Runtime API keys](https://platform.openai.com/settings/organization/api-keys)
- [ChatGPT custom MCP server guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers)
- [Secure MCP Tunnel documentation](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)

The tunnel and the ChatGPT connector must use the same tunnel ID. The runtime key needs Tunnels Read + Use. Tunnel creation or management requires the separate Tunnels Read + Manage permission.

## 2. Extract the full client

Extract `tunnel-client-v0.0.23-windows-amd64.zip` to a stable folder, for example:

~~~text
C:\Tools\tunnel-client-v0.0.23\tunnel-client.exe
~~~

Use the full client archive because it contains the CLI commands used by this workflow. You do not need to extract the runtime-only or runtime-cloudflared archives for this local STDIO setup.

## 3. Prepare QuantiFi MCP

From the repository root:

~~~powershell
npm ci
npm run check
npm run tunnel:configure
~~~

The last command copies `.env.tunnel.example` to `.env.tunnel` without overwriting an existing local configuration.

Open `.env.tunnel` and set these values:

~~~dotenv
TUNNEL_CLIENT_PATH="C:/Tools/tunnel-client-v0.0.23/tunnel-client.exe"
CONTROL_PLANE_TUNNEL_ID="tunnel_your_existing_id"
CONTROL_PLANE_ORGANIZATION_ID="org_your_platform_organization_id"
CONTROL_PLANE_API_KEY="your_runtime_api_key"
TUNNEL_CLIENT_PROFILE="quanti-fi"
TUNNEL_CLIENT_SAMPLE="sample_mcp_stdio_local"
TUNNEL_CLIENT_PROFILE_DIR=""
QUANTIFI_MCP_COMMAND="node dist/main.js"
~~~

Use your real tunnel ID, Platform organization ID, and runtime API key. The organization ID must identify the OpenAI Platform organization associated with the tunnel; do not use a ChatGPT workspace ID or project ID. Organization-backed tunnels require explicit active organization context, supplied by `CONTROL_PLANE_ORGANIZATION_ID` (the client sends it as the `OpenAI-Organization` header). The path must point to the extracted `tunnel-client.exe`. Forward slashes are supported in Windows paths and avoid dotenv escaping problems.

The root `.env.tunnel` file is ignored by Git. Keep it local and do not paste the API key into chat, commit it, or add it to a command-line argument. The scripts pass the API key and organization context to the tunnel client through the child process environment, rather than writing the API key to the generated profile.

Environment variables already set in your PowerShell session take precedence over values in `.env.tunnel`.

## 4. Validate and start

Optional validation:

~~~powershell
npm run tunnel:doctor
~~~

Start the tunnel:

~~~powershell
npm run tunnel:start
~~~

The start script performs these steps:

1. Runs the QuantiFi MCP build.
2. Regenerates the named `tunnel-client` profile from `.env.tunnel`.
3. Uses `sample_mcp_stdio_local` and binds the QuantiFi command `node dist/main.js`.
4. Runs `tunnel-client doctor --explain`.
5. Starts `tunnel-client run --profile quanti-fi` in the foreground.

The profile is regenerated with the configured values each time you start, so updates to the tunnel ID, profile, client path, or MCP command take effect. Manually edited profile values are overwritten; make changes in `.env.tunnel` instead.

Keep the terminal open while using QuantiFi. Press Ctrl+C in that terminal to stop the tunnel. Run only one active STDIO tunnel-client instance per tunnel ID; do not start a second copy while the first one is running.

## 5. Add the tunnel to ChatGPT

After `npm run tunnel:start` is running:

1. Open ChatGPT settings and go to the custom MCP server / Plugins flow available in your workspace.
2. Choose **Add custom MCP server**.
3. Give it a name such as `QuantiFi`.
4. Choose **Tunnel** as the connection type.
5. Select the same tunnel ID configured in `.env.tunnel`.
6. Complete the connector setup and install it as a plugin.
7. Start a new conversation and select QuantiFi using `@`.

Availability of custom MCP server connections is controlled by ChatGPT plan and workspace permissions. Follow the current [OpenAI connection guide](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers) for the interface and eligibility applicable to your account.

## 6. Try QuantiFi

Start with:

~~~text
Use QuantiFi to list all available domains and summarize what each domain covers.
~~~

Then try:

~~~text
Search QuantiFi for the CAGR formula. Describe the required inputs and validation status before calculating CAGR for an initial value of 100, final value of 150, and 3 periods.
~~~

Or test the basic ratio operation:

~~~text
Use QuantiFi to calculate the ratio of 12 to 4. Show the formula ID, inputs, and result.
~~~

## Troubleshooting

**The script cannot find tunnel-client**

Check `TUNNEL_CLIENT_PATH` in `.env.tunnel`. It must reference the extracted full-client `tunnel-client.exe`, or be a command available on PATH.

**The profile or tunnel ID is wrong**

Edit `CONTROL_PLANE_TUNNEL_ID` and `TUNNEL_CLIENT_PROFILE` in `.env.tunnel`, then rerun `npm run tunnel:doctor`. The script regenerates the profile before validation.

**ChatGPT reports that the tunnel requires an active organization context (401)**

Set `CONTROL_PLANE_ORGANIZATION_ID` in `.env.tunnel` to the OpenAI Platform organization ID associated with the tunnel, then stop and restart `npm run tunnel:start`. This is the Platform organization ID, not a ChatGPT workspace ID or project ID. The automation passes it to `tunnel-client` as the active organization context. If the error persists, confirm the runtime API key has Tunnels Read + Use access to that organization and that the tunnel is associated with the intended organization and ChatGPT workspace.

**The runtime key is rejected**

Create or use a runtime API key with Tunnels Read + Use in the same OpenAI Platform organization that owns or shares the tunnel. Do not use an admin API key.

**The local MCP process fails to start**

Run `npm run build` and confirm `dist/main.js` exists. Check that `QUANTIFI_MCP_COMMAND` points to the local QuantiFi MCP entry point. The default command is `node dist/main.js`.

**ChatGPT cannot see or call the tunnel**

Confirm the tunnel client is still running, the ChatGPT connector selects the same tunnel ID, and the tunnel is associated with the correct organization/workspace and permissions.

## Important deployment distinction

Secure MCP Tunnel is for private MCP connections and testing. It is not a public plugin distribution endpoint. Public plugin submission requires a stable, publicly reachable HTTPS MCP endpoint. See [Plugin release preparation](PLUGIN_RELEASE.md) and [OpenAI Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels).
