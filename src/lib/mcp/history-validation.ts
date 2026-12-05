import { z } from "zod";

// Require an explicit offset: agents translate São Paulo wall-clock requests.
export const historyTimestamp = z.iso.datetime({ offset: true }).describe("Instante ISO 8601 com fuso explícito. Ex.: 2050-02-20T10:20:00-03:00 para 10:20 em São Paulo.");

export const restorePreview = z.object({
  history_started_at: z.string(),
  target_at: z.string(),
  latest_change_id: z.string().uuid().nullable(),
  change_count: z.number().int().nonnegative(),
  counts: z.record(z.string(), z.number()),
  can_restore: z.boolean(),
});

export const restoreResult = z.object({
  restoration_id: z.string().uuid(),
  target_at: z.string(),
  reversed_changes: z.number().int().nonnegative(),
  scope: z.array(z.string()),
});

export const historyRows = z.array(z.object({
  id: z.string().uuid(),
  changed_at: z.string(),
  table_name: z.string(),
  record_id: z.string().uuid(),
  operation: z.enum(["INSERT", "UPDATE", "DELETE"]),
  before_data: z.record(z.string(), z.json()).nullable(),
  after_data: z.record(z.string(), z.json()).nullable(),
  actor: z.enum(["user", "agent", "system"]),
  oauth_client_id: z.string().nullable(),
  restoration_id: z.string().uuid().nullable(),
}));