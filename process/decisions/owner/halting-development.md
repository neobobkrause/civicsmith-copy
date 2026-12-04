### Subject: Halting development
Rule now: the owner has decided to halt development (4 Dec 2026, typed to ARCH and relayed by ARCH #54 to the coordinator). ARCH has interrupted the running job; under the halt, together with the version hold and no slot free beyond running work, no new job starts, so development is paused. The formal system-wide stop record is set only from the owner's own word in the coordinator's session or his authenticated control-panel Halt control — a stop relayed through another session is refused (Process4 design part 1 §4) — so until he gives that word the stop record is unchanged (stopped=false), and ARCH's paused jobs hold development meanwhile. The slot number is 8 (see "Slots") and the stop-after-round-1 note (3 Dec 2026, 18:03 UTC) both still stand.
- 23 Nov 2026: "Instruction: halt civicsmith development"
- 24 Nov 2026: "Decision: left the half" (the coordinator asked what he meant; the next line is his answer)
- 24 Nov 2026: "Instruction: lift the halt once ARCH has opened the refactoring tranche with its scope"
- 27 Nov 2026: "Instruction: halt development"
- 2 Dec 2026: "Instruction: move civicsmith to the latest Process4 version, drop tranche t3, make the first purpose converting every module, and resume. Skip the store import." (its "resume" lifts the halt)
- 2 Dec 2026: "Instruction: Halt development after the conversions-only round is done."
- 2 Dec 2026: "Instruction: do not start the net round" (typed about 13:57 UTC, in the coordinator's session; he typed next: "I meant next round", then: "What I mean is to not start the round after the conversion round.")
- 2 Dec 2026: "Instruction: stop development" (typed about 14:39 UTC, in the coordinator's session)
- 2 Dec 2026: "Instruction: move civicsmith to the latest Process4 version. Lift the stop only for ARCH to make that move, then stop development again." (typed about 15:20 UTC; the stop was lifted 15:20 to 15:26 UTC for the move alone, and stands again)
- 3 Dec 2026: "Instruction: lift the stop on civicsmith development." (his own comment on the control panel, about 17:40 UTC)
- 3 Dec 2026: "Instruction: stop civicsmith development at the end of round 1." (typed about 18:03 UTC, in the coordinator's session)
- 4 Dec 2026: "Instruction: lift the stop on civicsmith development." (typed in the coordinator's session)
- 4 Dec 2026: "Instruction: lift the stop on civicsmith development before restarting development." (typed moments later in the coordinator's session)
- 4 Dec 2026: "Decision: halt development" (typed to ARCH and relayed by ARCH #54 to the coordinator; recorded for the record. The formal stop record is set from the owner's direct word to the coordinator or his panel, not from a relay — design part 1 §4; ARCH has paused the jobs meanwhile and the stop record stays stopped=false until he confirms.)
Shown to the owner: not yet.

