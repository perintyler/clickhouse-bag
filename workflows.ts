import { z } from "zod";
import { Workflow, activitiesFrom } from "@barry-rocks/sdk/workflows";
import type * as activities from "./activities.js";

const activity = activitiesFrom<typeof activities>();

export const auditClickHouse = Workflow({
  name: "audit-clickhouse",
  description:
    "Deterministically gather read-only ClickHouse local and cloud status/usage, then run a focused audit returning structured findings and recommendations.",
  input: z.object({
    service: z
      .string()
      .optional()
      .describe("Optional ClickHouse Cloud service ID or name to inspect in detail"),
    focus: z
      .string()
      .optional()
      .describe("Optional audit focus area (e.g. cost, local dev, cloud health)"),
  }),
  output: z.object({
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
  }),
  uses: ["gather-clickhouse-state", "analyze-clickhouse"],
  slashCommand: true,
  *run(input) {
    const state = yield* activity("gather-clickhouse-state", {
      ...(input.service !== undefined ? { service: input.service } : {}),
    });

    return yield* activity("analyze-clickhouse", {
      ...(input.focus !== undefined ? { focus: input.focus } : {}),
      state,
    });
  },
});
