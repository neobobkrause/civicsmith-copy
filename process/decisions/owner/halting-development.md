### Subject: Halting development
Rule now: development is running again — the owner lifted the stop in the coordinator's session (4 Dec 2026, 21:08Z), so the stop record is stopped=false. He set the slot max to 0 first (see "Slots"), so development resumes in a drain posture: the in-flight jobs complete and ARCH reviews and cleans up the dependency and blocked-job accounting, while no new job is handed out at slots 0. The stop-after-round-1 note (3 Dec 2026, 18:03 UTC) remains armed (at slots 0, round 1 will not complete).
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
Shown to the owner: not yet.

