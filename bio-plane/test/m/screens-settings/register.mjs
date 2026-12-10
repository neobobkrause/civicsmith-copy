/* The owners' declarations, registered once before any table is read (op-declarations R80, R81; K4168), as the plane registers them at
   start-up: an op an owner declares and the hand tables do not hold (`expertisewithdraw`, member-roster's) is served by its declaration,
   so the screens' acts that name it pass `interfacePage`'s check. The collection is test-support's `registerDeclared` (R17), which reads
   every owner's `DECLARED_OPS` from `build/modules.json`; no list of owners or ops is kept here (K3268). */
import { fileURLToPath } from "node:url";
import { registerDeclaredOps } from "../../../src/op-declarations/index.mjs";
import { registerDeclared } from "../../declared-ops.mjs";

/* test-support's `Registration` hands its rows as `OpDeclaration`, which op-declarations' `DeclaredOwners` does not take (it needs
   `classes` and `mutating`): the two providers' stated kinds disagree, so the function is handed through a binding left unstated, with
   no change at run time, until test-support states the rows it hands (ARCH, screens-settings #3; "A conversion leaves unstated what a
   provider cannot yet take"). */
/** @type {any} */
const registration = registerDeclaredOps;
await registerDeclared(fileURLToPath(new URL("../../../../", import.meta.url)), registration);
