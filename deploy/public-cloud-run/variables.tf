variable "project_id" {
  description = "Google Cloud project containing the public Cloud Run service and load balancer."
  type        = string
}

variable "region" {
  description = "Region where the dedicated public Cloud Run service is deployed."
  type        = string
}

variable "domain" {
  description = "Public DNS hostname for the MCP endpoint, without scheme or path."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9][A-Za-z0-9.-]*[A-Za-z0-9]$", var.domain))
    error_message = "domain must be a DNS hostname without scheme, path, port, or trailing dot."
  }
}

variable "service_name" {
  description = "Name of the already-deployed public Cloud Run service."
  type        = string
  default     = "quanti-fi-mcp-public"
}

variable "cloud_armor_requests_per_ip" {
  description = "Maximum requests per source IP in the Cloud Armor interval."
  type        = number
  default     = 1200

  validation {
    condition     = var.cloud_armor_requests_per_ip >= 1 && var.cloud_armor_requests_per_ip <= 100000
    error_message = "cloud_armor_requests_per_ip must be between 1 and 100000."
  }
}

variable "cloud_armor_interval_seconds" {
  description = "Cloud Armor rate-limit interval in seconds."
  type        = number
  default     = 60

  validation {
    condition     = contains([60, 120, 180, 240, 300, 600, 900, 1200, 1800, 2700, 3600], var.cloud_armor_interval_seconds)
    error_message = "Use a Cloud Armor-supported interval."
  }
}
