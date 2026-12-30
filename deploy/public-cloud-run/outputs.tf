output "load_balancer_ip" {
  description = "Create a DNS A record for the configured domain pointing to this global address."
  value       = google_compute_global_address.public.address
}

output "mcp_url" {
  description = "Public Streamable HTTP MCP endpoint; use after DNS and managed TLS certificate provisioning complete."
  value       = "https://${var.domain}/mcp"
}

output "health_url" {
  description = "Public liveness endpoint."
  value       = "https://${var.domain}/healthz"
}

output "cloud_armor_policy" {
  description = "Cloud Armor policy attached to the public backend service."
  value       = google_compute_security_policy.public.name
}

output "cloud_run_service" {
  description = "Dedicated public Cloud Run service. Its ingress must remain internal-and-cloud-load-balancing."
  value       = data.google_cloud_run_v2_service.public.name
}
