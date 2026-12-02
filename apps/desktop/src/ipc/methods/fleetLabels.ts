import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import * as DesktopIpc from "../DesktopIpc.ts";
import * as IpcChannels from "../channels.ts";

export function parseFleetRosterLabels(raw: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return {};
    }
    const machines = (parsed as { readonly machines?: unknown }).machines;
    if (!Array.isArray(machines)) {
      return {};
    }
    const labels: Record<string, string> = {};
    for (const entry of machines) {
      if (!entry || typeof entry !== "object") {
        continue;
      }
      const hostname = (entry as { readonly hostname?: unknown }).hostname;
      const developer = (entry as { readonly developer?: unknown }).developer;
      if (typeof hostname !== "string" || typeof developer !== "string") {
        continue;
      }
      const normalizedHost = hostname.trim().toLowerCase();
      const normalizedDeveloper = developer.trim();
      if (normalizedHost.length > 0 && normalizedDeveloper.length > 0) {
        labels[normalizedHost] = normalizedDeveloper;
      }
    }
    return labels;
  } catch {
    return {};
  }
}

export const getFleetEnvironmentLabels = DesktopIpc.makeSyncIpcMethod({
  channel: IpcChannels.GET_FLEET_ENVIRONMENT_LABELS_CHANNEL,
  result: Schema.Record(Schema.String, Schema.String),
  handler: Effect.fn("desktop.ipc.fleetLabels.getFleetEnvironmentLabels")(function* () {
    const rosterPath = NodePath.join(NodeOS.homedir(), ".config", "t3-fleet", "roster.json");
    return yield* Effect.sync(() => {
      try {
        return parseFleetRosterLabels(NodeFS.readFileSync(rosterPath, "utf8"));
      } catch {
        return {};
      }
    });
  }),
});
