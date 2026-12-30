locals {
  service_host = lower(var.domain)
  public_name  = "quanti-fi-mcp-public"
}

resource "google_project_service" "required" {
  for_each = toset([
    "compute.googleapis.com",
    "run.googleapis.com",
  ])

  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

data "google_cloud_run_v2_service" "public" {
  name     = var.service_name
  location = var.region

  depends_on = [google_project_service.required]
}

resource "google_compute_global_address" "public" {
  name    = "${local.public_name}-ip"
  project = var.project_id
}

resource "google_compute_managed_ssl_certificate" "public" {
  name    = "${local.public_name}-certificate"
  project = var.project_id

  managed {
    domains = [local.service_host]
  }
}

resource "google_compute_security_policy" "public" {
  name        = "${local.public_name}-armor"
  project     = var.project_id
  type        = "CLOUD_ARMOR"
  description = "Per-source-IP throttle for the anonymous QuantiFi MCP endpoint."

  rule {
    action      = "throttle"
    priority    = 1000
    description = "Throttle requests by source IP before they reach the public MCP service."

    match {
      versioned_expr = "SRC_IPS_V1"

      config {
        src_ip_ranges = ["*"]
      }
    }

    rate_limit_options {
      conform_action = "allow"
      exceed_action  = "deny(429)"
      enforce_on_key = "IP"

      rate_limit_threshold {
        count        = var.cloud_armor_requests_per_ip
        interval_sec = var.cloud_armor_interval_seconds
      }
    }
  }

  rule {
    action      = "allow"
    priority    = 2147483647
    description = "Default allow after the explicit rate-limit rule."

    match {
      versioned_expr = "SRC_IPS_V1"

      config {
        src_ip_ranges = ["*"]
      }
    }
  }
}

resource "google_compute_region_network_endpoint_group" "public" {
  name                  = "${local.public_name}-neg"
  project               = var.project_id
  region                = var.region
  network_endpoint_type = "SERVERLESS"

  cloud_run {
    service = data.google_cloud_run_v2_service.public.name
  }
}

resource "google_compute_backend_service" "public" {
  name                  = "${local.public_name}-backend"
  project               = var.project_id
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  timeout_sec           = 60
  security_policy       = google_compute_security_policy.public.id
  enable_cdn             = false

  # Cloud Load Balancing replaces a client-supplied header of the same name
  # with the IP address observed by the load balancer.
  custom_request_headers = [
    "X-QuantiFi-Client-IP:{client_ip_address}",
  ]

  log_config {
    enable      = true
    sample_rate = 1.0
  }

  backend {
    group = google_compute_region_network_endpoint_group.public.id
  }
}

resource "google_compute_url_map" "https" {
  name            = "${local.public_name}-https-map"
  project         = var.project_id
  default_service = google_compute_backend_service.public.id
}

resource "google_compute_target_https_proxy" "public" {
  name             = "${local.public_name}-https-proxy"
  project          = var.project_id
  url_map          = google_compute_url_map.https.id
  ssl_certificates = [google_compute_managed_ssl_certificate.public.id]
}

resource "google_compute_global_forwarding_rule" "https" {
  name                  = "${local.public_name}-https-forwarding-rule"
  project               = var.project_id
  ip_address            = google_compute_global_address.public.address
  target                = google_compute_target_https_proxy.public.id
  port_range            = "443"
  load_balancing_scheme = "EXTERNAL_MANAGED"
}

resource "google_compute_url_map" "http_redirect" {
  name    = "${local.public_name}-http-redirect-map"
  project = var.project_id

  default_url_redirect {
    https_redirect         = true
    strip_query            = false
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
  }
}

resource "google_compute_target_http_proxy" "http_redirect" {
  name    = "${local.public_name}-http-proxy"
  project = var.project_id
  url_map = google_compute_url_map.http_redirect.id
}

resource "google_compute_global_forwarding_rule" "http_redirect" {
  name                  = "${local.public_name}-http-forwarding-rule"
  project               = var.project_id
  ip_address            = google_compute_global_address.public.address
  target                = google_compute_target_http_proxy.http_redirect.id
  port_range            = "80"
  load_balancing_scheme = "EXTERNAL_MANAGED"
}
