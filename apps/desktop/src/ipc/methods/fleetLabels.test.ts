import { assert, describe, it } from "@effect/vitest";

import { parseFleetRosterLabels } from "./fleetLabels.ts";

describe("parseFleetRosterLabels", () => {
  it("extracts only normalized hostname -> developer pairs and ignores tokens", () => {
    const raw = JSON.stringify({
      machines: [
        {
          developer: " Rafael Coleto ",
          hostname: "4445OJWI2A.dev.edwin.app",
          tunnelToken: "secret-tunnel-token",
          pushToken: "secret-push-token",
        },
        {
          developer: "Baxter Hall",
          hostname: "321etcq516.dev.edwin.app",
        },
        {
          developer: "",
          hostname: "empty.dev.edwin.app",
        },
      ],
    });

    assert.deepStrictEqual(parseFleetRosterLabels(raw), {
      "4445ojwi2a.dev.edwin.app": "Rafael Coleto",
      "321etcq516.dev.edwin.app": "Baxter Hall",
    });
  });

  it("returns an empty object for invalid or unexpected JSON", () => {
    assert.deepStrictEqual(parseFleetRosterLabels("{not-json"), {});
    assert.deepStrictEqual(parseFleetRosterLabels("{}"), {});
  });
});
