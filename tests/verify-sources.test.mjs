import { test } from "node:test";
import { audit } from "../scripts/audit-gallery.mjs";
test("V4 live coverage", async () => { await audit(true); });
