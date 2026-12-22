import test from "node:test";
import { audit } from "../scripts/audit-gallery.mjs";

// One-time live check on the V4 development branch. Keep routine CI offline.
test("V4 live source inventory", { timeout: 900000 }, () => audit(true));
