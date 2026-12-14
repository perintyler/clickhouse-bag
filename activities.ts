import { z } from "zod";
import { Activity, ActivityFailure } from "@barry-rocks/sdk/workflows";

export const ProbeOutcomeSchema = z.object({
  ok: z.boolean(),
  data: z.unknown().optional(),
  error: z.string().optional(),
});

export const ClickHouseStateSnapshotSchema = z.object({
  service: z.string().optional(),
  status: ProbeOutcomeSchema,
  local_servers: ProbeOutcomeSchema,
  cloud_services: ProbeOutcomeSchema,
  service_detail: ProbeOutcomeSchema.optional(),
  org_usage: ProbeOutcomeSchema,
});

export const AuditClickHouseOutputSchema = z.object({
  findings: z.array(
    z.object({
      severity: z.enum(["critical", "high", "medium", "low"]),
      area: z.string(),
      issue: z.string(),
      evidence: z.string(),
    }),
  ),
  recommendations: z.array(z.string()),
  summary: z.string(),
});

async function runProbe(fn: () => Promise<unknown>): Promise<z.output<typeof ProbeOutcomeSchema>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export const gatherClickHouseState = Activity({
  name: "gather-clickhouse-state",
  description:
    "Deterministically gather read-only ClickHouse CLI, local server, cloud service, and org usage state via clickhousectl tools.",
  input: z.object({
    service: z.string().optional().describe("Optional ClickHouse Cloud service ID or name to inspect in detail"),
  }),
  output: ClickHouseStateSnapshotSchema,
  effect: "repeatable",
  timeout: "2m",
  requires: {
    tools: [
      "clickhousectl:clickhousectl_status",
      "clickhousectl:clickhousectl_local_server_list",
      "clickhousectl:clickhousectl_cloud_service_list",
      "clickhousectl:clickhousectl_cloud_service_get",
      "clickhousectl:clickhousectl_cloud_org_usage",
    ],
  },
  run: async ({ service }, context) => {
    const ch = context.tools.clickhousectl;
    if (!ch || typeof ch.clickhousectl_status !== "function") {
      throw new ActivityFailure("Tool clickhousectl:clickhousectl_status is not permitted", "ToolNotPermitted");
    }

    const [status, local_servers, cloud_services, org_usage] = await Promise.all([
      runProbe(() => ch.clickhousectl_status({})),
      runProbe(() => ch.clickhousectl_local_server_list({})),
      runProbe(() => ch.clickhousectl_cloud_service_list({})),
      runProbe(() => ch.clickhousectl_cloud_org_usage({})),
    ]);

    const service_detail =
      service !== undefined
        ? await runProbe(() => ch.clickhousectl_cloud_service_get({ service }))
        : undefined;

    return {
      ...(service !== undefined ? { service } : {}),
      status,
      local_servers,
      cloud_services,
      ...(service_detail !== undefined ? { service_detail } : {}),
      org_usage,
    };
  },
});

export const analyzeClickHouse = Activity({
  name: "analyze-clickhouse",
  description:
    "Analyze gathered ClickHouse environment state and produce structured findings, recommendations, and an audit summary.",
  input: z.object({
    focus: z.string().optional().describe("Optional audit focus area (e.g. cost, local dev, cloud health)"),
    state: ClickHouseStateSnapshotSchema,
  }),
  output: AuditClickHouseOutputSchema,
  effect: "repeatable",
  timeout: "10m",
  requires: {
    tools: [
      "clickhousectl:clickhousectl_status",
      "clickhousectl:clickhousectl_local_server_list",
      "clickhousectl:clickhousectl_cloud_service_list",
      "clickhousectl:clickhousectl_cloud_service_get",
      "clickhousectl:clickhousectl_cloud_org_usage",
    ],
  },
  agent: {
    instructions: "./briefs/audit-clickhouse.md",
    context: [
      "./skills/clickhouse-best-practices/SKILL.md",
      "./skills/infra-clickhouse/SKILL.md",
    ],
  },
});
