/* The owners' declared ops registered before the harness reads the op tables (control-plane R113; the page's table is op-declarations'): a test that boots the real plane imports this first, so the page's op table is the plane's. */
import { fileURLToPath } from "node:url";
import { registerDeclared } from "../../declared-ops.mjs";
import { registerDeclaredOps } from "../../../src/op-declarations/index.mjs";

/* op-declarations' registration, handed as it is: it states a map of owners where test-support's `registerDeclared` hands a list of
   pairs, so it is left unstated until the two agree (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

await registerDeclared(fileURLToPath(new URL("../../../../", import.meta.url)), unstated(registerDeclaredOps));
