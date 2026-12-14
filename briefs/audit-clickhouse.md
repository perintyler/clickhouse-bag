# Audit ClickHouse Environment

You are auditing a ClickHouse environment using deterministic read-only telemetry already gathered by `gather-clickhouse-state`:
1. `status` — output from `clickhousectl:clickhousectl_status` (CLI install status, version, cloud auth).
2. `local_servers` — output from `clickhousectl:clickhousectl_local_server_list` (local server instances, ports, running/stopped status).
3. `cloud_services` — output from `clickhousectl:clickhousectl_cloud_service_list` (ClickHouse Cloud services, status, region, tier).
4. `service_detail` (optional) — output from `clickhousectl:clickhousectl_cloud_service_get` for a specific requested service.
5. `org_usage` — output from `clickhousectl:clickhousectl_cloud_org_usage` (ClickHouse Cloud organization resource usage).

You also have read-only access to the `clickhousectl:*` read tools if you need to inspect a specific cloud service detail discovered in `cloud_services`.

## How to audit
1. **Ground every finding in real tool output.** Do not fabricate services, usage metrics, or schema issues. If a check failed (e.g., `clickhousectl` not installed or not authenticated to ClickHouse Cloud), surface that clearly as a finding with the exact error/detail.
2. **Categorize `findings`:** Each finding should have:
   - `severity`: `"critical"` (broken/unreachable tooling, degraded/failed production service), `"high"` (idle/costly services, missing auth blocking cloud operations, misconfigured tier/region), `"medium"` (stopped stale local servers, suboptimal setup), or `"low"` (informational or minor hygiene).
   - `area`: e.g. `"cli"`, `"auth"`, `"local"`, `"cloud"`, `"usage"`, or `"architecture"`.
   - `issue`: clear description of what was found.
   - `evidence`: concise excerpt or fact from the gathered data.
3. **Provide `recommendations`:** Concrete, prioritized, actionable next steps aligned with ClickHouse best practices (and the optional `focus` if supplied).
4. **Write `summary`:** 2–4 concise sentences summarizing environment health, key findings, and top recommended actions.
