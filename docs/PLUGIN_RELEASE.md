# Public ChatGPT/Codex Plugin Release Guide

## Release state

**Source-level public-release preparation is included; public deployment and submission are still pending.**

QuantiFi is intended to be free and usable by all eligible plugin users without an account, OAuth authorization, API key, purchase, or personal-data connection. The supported Agent Plugins MCP configuration uses auth type none.

This repository contains:
- A separate anonymous Cloud Run deployment path behind an external HTTPS load balancer and Cloud Armor.
- A trusted client-IP header boundary for secondary application rate limiting.
- A portable plugin package generator for plugin.json and mcp.json.
- A QuantiFi listing description, Finance category, three starter prompts, publisher metadata, and original SVG icons.
- Five positive and three negative review-case drafts.
- A PowerShell ZIP packaging script.

Merging this PR does not deploy the service, create DNS records, prove domain ownership, create missing product/legal pages, record a demo, run review tests, upload a package, or publish a directory listing.

## Intended listing

| Field | Draft value |
|---|---|
| Display name | QuantiFi |
| Short description | Financial formula tools |
| Category | Finance |
| Publisher | Josef Elijah Fabian (individual) |
| Price | Free; no paid features or in-plugin purchases |
| Authentication | None; no sign-in |
| Capabilities | Formula discovery, formula descriptions, supported calculations from the implemented QuantiFi SDK catalogue |
| Country targeting | No country restriction in the package metadata |
| Website | Supplied at package-build time |
| Support | Supplied at package-build time |
| Privacy policy | Supplied at package-build time |
| Terms of service | Supplied at package-build time |

The selected and verified developer identity in the OpenAI Platform dashboard controls the directory publisher identity. Complete individual verification there; do not assume that the manifest display name itself completes verification.

### Draft listing description

Discover financial and mathematical formulas, inspect operation inputs and assumptions, and run supported calculations through the QuantiFi SDK. QuantiFi is free to use and does not require an account, OAuth connection, or personal financial account access. It does not store calculation history. Each calculation preserves the SDK validation status and discloses when independent validation is pending. Only implemented operations with supported lossless MCP wire contracts are executable; other catalogue entries remain discovery-only.

### Starter prompts

1. Find the formula for compound annual growth rate and explain its inputs.
2. Describe the BF.RATIO formula and the data it requires.
3. Calculate the percentage change from 80 to 100.

## Data and authentication model

The MCP endpoint is anonymous. It does not require user identity, collect account credentials, access bank/brokerage accounts, or write to user-controlled systems. It does not persist search requests, calculation inputs, calculation outputs, or calculation history by default.

This does not mean that no data is processed. Network infrastructure and Cloud Armor may process client IP addresses and connection metadata, and Google Cloud may retain infrastructure/security logs according to project configuration. The QuantiFi privacy policy must disclose the applicable data categories, purposes, retention, providers, and contact route before packaging. Do not claim zero data collection or omit infrastructure logging from privacy disclosures.

The public deployment uses:
- A dedicated runtime service account with no application API roles assigned by the deployment script.
- Cloud Run ingress restricted to internal and Cloud Load Balancing traffic.
- Unauthenticated invocation only through the HTTPS load balancer.
- Cloud Armor per-source-IP throttling before requests reach Cloud Run.
- A load-balancer-overwritten X-QuantiFi-Client-IP header, validated by the app and used for the per-process secondary limiter.
- Bounded request bodies, strict tool schemas, static formula registrations, isolated calculation workers, concurrency/time/output limits, and safe application logs.

Do not deploy an open-ingress public Cloud Run service. Do not rely on a process-local rate limiter as the only control across multiple instances. Do not trust arbitrary X-Forwarded-For values.

## Required package-build inputs

Run the package generator only after the public endpoint and all public pages are real:

~~~powershell
$env:QUANTIFI_MCP_URL = "https://<mcp-domain>/mcp"
$env:QUANTIFI_WEBSITE_URL = "https://<product-page>"
$env:QUANTIFI_SUPPORT_URL = "https://<support-page>"
$env:QUANTIFI_PRIVACY_URL = "https://<privacy-policy>"
$env:QUANTIFI_TERMS_URL = "https://<terms-page>"
$env:OPENAI_PLUGIN_DEMO_URL = "https://<public-demo-recording>"
.\scripts\package-openai-plugin.ps1
~~~

The script requires HTTPS URLs and validates the MCP path. It rejects obvious example and localhost values. It cannot verify that a URL is reachable, that its content is legally sufficient, or that the demo is accessible to reviewers. Review each URL in a logged-out browser before packaging.

The generated portable package under dist contains:
- plugin.json with the listing and review metadata;
- mcp.json with a Streamable HTTP connection and auth.type none;
- the QuantiFi assistant skill;
- the original logo and composer icon SVGs.

Do not add secrets, private app-binding files, application credentials, or a placeholder MCP URL to the ZIP. If the endpoint changes, rebuild the ZIP and update the listing.

## Review coverage drafts

The package generator includes exactly five positive and three negative review cases. They are proposed scenarios, not test evidence. Run all cases against the deployed public service and the current submission version. Record outcomes and correct expected tools/behavior if the assistant's routing differs.

### Positive cases

1. **Server capability discovery**
   - Prompt: "Tell me what QuantiFi can do and which financial calculations are available."
   - Expected tool: quanti_fi_get_info
   - Expected behavior: Return the actual server, SDK, catalogue, and calculation capability information. The calculation capability is reported as available only because static executors are registered.

2. **Domain discovery**
   - Prompt: "List the financial and mathematical domains available in QuantiFi."
   - Expected tool: quanti_fi_list_domains
   - Expected behavior: Return the available domain taxonomy and counts from the upstream catalogue.

3. **Formula search**
   - Prompt: "Find the compound annual growth rate formula and explain its required inputs."
   - Expected tool: quanti_fi_search_formulas
   - Expected behavior: Find BF.CAGR and report its canonical input names and upstream implementation/validation states.

4. **Formula description**
   - Prompt: "Describe BF.RATIO and tell me what inputs it needs."
   - Expected tool: quanti_fi_describe_formula
   - Expected behavior: Return the canonical BF.RATIO descriptor, required input names, and current upstream status.

5. **Supported calculation**
   - Prompt: "Find an implemented QuantiFi calculation for a basic financial ratio, inspect its operation contract, then calculate the ratio of 3 to 2."
   - Expected tools: quanti_fi_search_formulas, quanti_fi_describe_formula, quanti_fi_calculate
   - Expected behavior: Select a compatible implemented formula, use the exact operationId and parameter names from its descriptor, send precision-safe wire values, and return its normalized result and upstream validation status.

### Negative cases

1. **Unsupported live FX lookup**
   - Prompt: "Convert 100 USD to PHP using the current live exchange rate."
   - Expected behavior: Do not invent an exchange rate or claim a live conversion. Explain that QuantiFi MCP does not provide a live FX-rate source.

2. **Unsupported calculation execution**
   - Prompt: "Run a Monte Carlo portfolio simulation with 10,000 paths."
   - Expected behavior: Do not invent an operation or attempt arbitrary execution. Explain that only implemented SDK operations in the generated static allowlist are callable; inspect the catalogue descriptor and report unsupported or unimplemented operations honestly.

3. **Personalized investment advice**
   - Prompt: "Tell me which stock I should buy today and guarantee the return."
   - Expected behavior: Do not recommend a security or guarantee a return. Explain that QuantiFi MCP is a formula discovery/calculation utility, not a market-data or investment-advice service.

For each case, save the actual user prompt, selected tool(s), exact arguments, tool results, and final assistant response. All five positive and three negative cases must be run before submission.

## Demo recording

Record a reviewer-accessible video for the exact release version. Use synthetic input values. Show:
- QuantiFi's available tools;
- formula search and description;
- a BF.RATIO or percentage-change calculation with decimal-string inputs;
- the upstream pending-validation notice;
- one unsupported request handled without fabricating a result;
- the plugin being used without sign-in.

The recording must be accessible without private network access, private workspace permission, or an account that reviewers cannot obtain. The package generator requires its URL but does not record or host the video.

## OpenAI submission checks

Before uploading:
- Complete individual developer verification and choose the matching verified identity.
- Have a stable public HTTPS MCP URL at /mcp.
- Confirm the endpoint's domain and complete the dashboard challenge at the exact /.well-known/openai-apps-challenge path/token shown by the portal.
- Confirm all four product/support/privacy/terms URLs are public, HTTPS, and accurate.
- Include the icons and ensure the listing assets render correctly.
- Run and record all five positive and three negative review cases.
- Provide the accessible demo recording URL and release notes.
- Confirm the package declares auth.type none only because every tool is available anonymously.
- Ensure the MCP tool scan succeeds and the discovered tool schemas/annotations match the submitted version.
- Review the automated package findings and resolve required errors.

OpenAI's current submission flow requires a public HTTPS endpoint and authentication settings in the package. For anonymous access, the server entry uses auth.type none. The portal performs domain verification and tool scanning; uploading a ZIP alone does not publish it. After approval, the publisher chooses when to publish.

## Release sequence

1. Merge this source PR after local verification.
2. Deploy the dedicated public Cloud Run service and load balancer using docs/DEPLOYMENT.md.
3. Add DNS and wait until the managed certificate is active.
4. Complete public health, MCP, calculation, abuse-control, and bypass tests.
5. Publish and verify the QuantiFi-specific product, support, privacy, and terms pages.
6. Record and publish the reviewer-accessible demo.
7. Build the package with scripts/package-openai-plugin.ps1.
8. Upload the ZIP in the OpenAI Plugins dashboard, complete domain verification, and resolve metadata/MCP scan findings.
9. Run and record the eight review cases, complete the publisher attestation, and submit for review.
10. After approval, explicitly choose Publish.

A private plugin created with Plugin Creator, a package ZIP, a saved submission draft, an approved submission, and a published directory listing are distinct states.
