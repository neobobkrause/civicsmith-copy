### Subject: Halting development
Rule now: development is RUNNING. The owner lifted his stop in the coordinator's session (9 Dec 2026, about 18:03 UTC), together with setting the slots to 6 (see "Slots"); the stop record is stopped=false, confirmed by read-back. The stop had stood since 14:38 UTC on 9 Dec, when his halt of 7 Dec fired (see "Finishing only the named open jobs"). The stop-after-round-1 note (3 Dec 2026, 18:03 UTC) remains armed, and acquisition and provenance stay first.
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
- 4 Dec 2026: "Instruction: stop civicsmith development. Write the stop record now, and keep it in place through the version move until I lift it." (typed in coordinator #31's own session, the sanctioned path for a stop; the formal stop record was set stopped=true at 18:18Z and is kept through the version move, lifting only on his word)
- 4 Dec 2026: "Instruction: set the slot max to 0, then restart development so that the in-flight jobs are completed and build plan accounting of dependencies and blocked jobs reviewed and cleaned up." (typed in the coordinator's session about 21:08 UTC; the sanctioned lift path — the stop record was set stopped=false, confirmed by read-back, after the slot max was set to 0; development resumes to drain the in-flight work and clean the dependency/blocked accounting, with no new jobs at slots 0)
- 4 Dec 2026: "Instruction: stop all civicsmith development for the account switch" (typed in coordinator #34's own session about 23:39 UTC, the sanctioned path for a stop; the stop record was set stopped=true, confirmed by read-back, naming the current account; ARCH interrupts all development sessions to quiescence and starts nothing; every started job's work is saved on its branch and carries past the switch; the stop stands until the owner lifts it)
- 6 Dec 2026: "Instruction: set civicsmith job slots to 2, the lift the stop on civicsmith development." (typed in coordinator #37's session about 21:39 UTC, the sanctioned lift path; the slot-number note was set to 2 first, then the stop record was set stopped=false, both confirmed by read-back)
- 7 Dec 2026: "Instruction: stop civicsmith development for an account switch" (typed in coordinator #40's session about 14:02 UTC; stop record written and read back)
- 9 Dec 2026: "Instruction: lift the stop on civicsmith development and set civicsmith job slots to 6." (typed in coordinator #48's session about 18:03 UTC, after the uses migration was recorded and while the move to Process4 c977775 was under way; the slot-number note was set to 6 and the stop record to stopped=false, both confirmed by read-back; passed to ARCH #71 exactly as typed)
Shown to the owner: not yet.

