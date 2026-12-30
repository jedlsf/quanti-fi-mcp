# Public Cloud Run Front Door

This Terraform module creates the public HTTPS front door for a separately deployed QuantiFi MCP Cloud Run service.

It does not deploy the container. First run scripts/deploy-cloud-run-public.ps1 from the repository root, supplying a digest-pinned Node base image. The script enables the Artifact Registry and IAM APIs, creates or reuses a dedicated runtime service account without granting it application API roles, builds the image, and deploys the dedicated service. Then initialize and apply this module.

## Important security contract

The Cloud Run service must use a dedicated runtime service account with no application API roles, and must be deployed with:
- --allow-unauthenticated, so the external load balancer can invoke the service;
- --ingress=internal-and-cloud-load-balancing, so external clients cannot bypass the load balancer via the default run.app URL;
- MCP_CLIENT_IP_HEADER=x-quanti-fi-client-ip.

The Terraform backend service attaches Cloud Armor and overwrites X-QuantiFi-Client-IP with the client IP observed by Google Cloud Load Balancing. The MCP application validates the value as a single IP address before using it as the secondary process-local rate-limit identity.

Do not weaken the Cloud Run ingress setting, detach Cloud Armor, or change the trusted header without a security review. This public module must not be applied to the private staging service.

## Apply

Copy terraform.tfvars.example to terraform.tfvars, supply the real project, region, and domain, then run:

~~~powershell
terraform init
terraform validate
terraform plan
terraform apply
~~~

After apply, create the DNS A record for the domain using the load_balancer_ip output. Wait until the Google-managed certificate becomes ACTIVE, then use the mcp_url output.

The allowed Origin list should contain only exact origins that are actually required by supported browser clients. Non-browser MCP clients may omit Origin. Do not use wildcard origins.

## Limits and cost

The default Cloud Armor rule throttles by source IP at 1,200 requests per 60 seconds. The application has a secondary 1,200 requests per 60 seconds per trusted source IP per process. Review observed client egress and shared NAT behavior before changing thresholds; a client-provider egress IP can represent many users.

This module creates globally scoped load-balancing and Cloud Armor resources that may incur charges. Review current Google Cloud pricing and set billing alerts before enabling unrestricted public traffic.

Terraform state may contain infrastructure identifiers and should be stored securely. Never commit terraform.tfvars, state files, credentials, or secrets.
