# Public Plugin Release Guide

**Status: Not ready for public submission.**

The source code implements an MCP server and includes a local developer installation guide. The Cloud Run deployment currently targets private, IAM-authenticated staging. No verified public MCP endpoint or public-client authentication flow is configured in this repository.

Do not publish a placeholder manifest, invent an endpoint, or remove Cloud Run IAM protection as a shortcut. A private plugin saved to an account is also not the same thing as a public directory submission.

## Technical gates

Before preparing a public plugin package:

- Deploy a real HTTPS MCP endpoint at `/mcp`.
- Decide and implement authentication that the target MCP host and public reviewers can use. The current Google Cloud IAM identity-token smoke test is for staging; it is not a general credential configuration for public clients.
- Review rate limiting, abuse prevention, request quotas, concurrency, monitoring, and incident response. The current in-memory limiter applies per process, not globally across instances.
- Verify Host/Origin behavior and run the complete protocol and calculation smoke test against the public endpoint.
- Keep the calculation disclosure: the four registered formulas currently report upstream validation as pending.
- Verify all tool annotations against their actual behavior. Read-only discovery tools and calculation tools must be described accurately; do not label calculations as read-only.
- Prepare a single-server package with a valid Agent Plugins manifest and a portable MCP configuration that contains the verified endpoint and authentication settings. Do not include secrets.
- Rebuild and inspect the exact ZIP before uploading it.

The public package must use the supported portable `plugin.json` and `mcp.json` formats. The repository itself is a Node.js source project, so do not upload the entire repository as though it were a one-directory plugin package.

## Listing and publisher information

A public listing needs confirmed values for:

- Display name and short description (each no more than 30 characters).
- A complete description of supported behavior and intended users.
- The verified individual or business developer identity.
- The correct supported category.
- Up to three user prompts.
- A public website page that identifies the plugin and publisher.
- A public support page with a working way to get help.
- A published privacy policy that matches actual data practices.
- Published terms of service that apply to this plugin.
- Actual square logo and composer-icon assets.
- Release notes, country targeting, and any required translations.

Do not invent or assume legal commitments, developer verification, supported countries, or data-retention practices. The current service is stateless and does not store calculation history by default, but hosting logs, authentication, and operational monitoring must also be covered accurately by the privacy policy.

The supported plugin categories include `Finance`, `Data & Analytics`, `Developer Tools`, and others. Select one based on the plugin's primary user task; do not select a category just because it sounds relevant.

## Suggested user prompts

These are draft prompts based on the current five-tool interface. Confirm that they represent the intended public behavior before submission:

- "Find the formula for compound annual growth rate and explain its inputs."
- "Show me the financial and mathematical domains available in QuantiFi."
- "Describe the BF.RATIO formula and its input requirements."
- "Calculate the ratio of 3 to 2."
- "Calculate the percentage change from 80 to 100."

## Draft review coverage

The public review package for this single MCP server will need five positive and three negative test cases. These are candidate scenarios, not executed results.

**Positive cases**

1. Discover server information and verify that the response reports the current tool capabilities.
2. List domains with the default options and confirm the result is based on upstream catalogue metadata.
3. Search for the CAGR formula and inspect the returned stable ID and input names.
4. Describe `BF.RATIO` and verify that the canonical descriptor is returned.
5. Calculate `BF.RATIO` using decimal-string inputs and verify that the response includes the formula ID, result, upstream validation state, and any validation notice.

**Negative cases**

1. Ask for a live exchange rate or currency conversion. The server has no FX-rate source or exchange service; the assistant should explain that limitation without invoking a calculation tool.
2. Ask it to execute an implemented formula that is not registered. The assistant should explain that catalogue discovery does not mean the formula is enabled for calculation.
3. Supply a portfolio optimization or Monte Carlo simulation request. Those operations are outside the current execution surface; the assistant should explain the limit without claiming to have run them.

Before using these cases, confirm the exact expected tool calls and arguments against the final server version, then run them against the public review connection. Record each as Passed, Failed, Blocked, or Not run with evidence. A draft prompt or case is not proof of a successful review test.

## Demo and reviewer access

An initial public review of an MCP-backed app requires a real, reviewer-accessible demo recording and reproducible review cases. The demo should show the exact version being submitted, actual prompts and tool results, one supported calculation, and one meaningful limitation. Use synthetic inputs and keep tokens, passwords, and private account data off screen.

Verify that the hosted video and any fixtures can be opened without a private login. Reviewer credentials, if required, belong only in the secure dashboard fields, never in the public listing or package.

## Release sequence

1. Complete the public endpoint and authentication design.
2. Verify the hosted tools and security boundaries.
3. Confirm publisher identity, public URLs, category, icon, and release metadata.
4. Complete the review prompts and five positive/three negative cases.
5. Record and verify the demo.
6. Build and inspect the public plugin ZIP. Public-upload packages must not contain private app-binding files or app declarations; required services must be configured as verified MCP endpoints.
7. Upload a draft through the intended submission portal.
8. Verify imported metadata, authentication, reviewer access, and all required scans/checks.
9. Submit for review only after the authorized publisher completes the required attestations.

Saving a private plugin with Plugin Creator does not deploy the server or create a public directory listing. A draft upload is not the same as submitting for review, and submitting for review is not the same as an approved publication.
