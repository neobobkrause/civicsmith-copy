### Subject: Slots
Rule now: the slot number is 0 — no new job is handed out; any in-flight job finishes and merges. Development is running again (the owner lifted the stop 4 Dec 2026, 21:08Z — see "Halting development"); with slots at 0 it drains the in-flight work and the dependency/blocked accounting is reviewed and cleaned up, without starting new work. The stop at the end of round 1 still stands (at slots 0, round 1 will not complete).
- 22 Nov 2026: "Instruction: set the slot number to zero until PROCESS reports back"
- 22 Nov 2026: "Instruction: set the slot number to 8"
- 27 Nov 2026: "Instruction: reduce job slots to 4 for now"
- 27 Nov 2026: "Instruction: change the slot maximum to 8"
- 3 Dec 2026: "Instruction: set civicsmith job slots to 0." (his own comment on the control panel, about 22:13 UTC, in the same minutes as his instruction in the coordinator's session; the slot number was already 0 from that instruction)
- 4 Dec 2026: "Instruction: set civicsmith job slots to 8." (typed in the coordinator's session about 02:40 UTC, shortly after he merged PR 1938; the standing note was set to 8 (confirmed by read-back) and development resumes conversions, up to eight at once; the stop-after-round-1 note still stands)
- 4 Dec 2026: "Instruction: set the slot count back to 0" (typed in the coordinator's session about 02:58 UTC, reversing the 02:40 instruction after a brief window at 8; the standing note was set back to 0 (confirmed by read-back); no new job starts and any job started at 8 finishes and merges)
- 4 Dec 2026: "Instruction: chang ethe slot count back to 8" (typed in the coordinator's session about 03:34 UTC, after the tool-fix and the 5da96ea version move were verified; the standing note was set to 8, confirmed by read-back)
- 4 Dec 2026: "Instruction: change the slot count to 8" (his corrected restatement of the 03:34 line, typed moments later in the coordinator's session; his latest, the operative instruction; development resumes conversions up to eight at once, into the armed end-of-round-1 stop; the twelve conversion jobs blocked on Decision A stay blocked until that lands)
- 4 Dec 2026: "Instruction: set the slot max to 0, then restart development so that the in-flight jobs are completed and build plan accounting of dependencies and blocked jobs reviewed and cleaned up." (typed in the coordinator's session about 21:08 UTC; the slot-number note was set to 0, confirmed by read-back, and the stop was lifted the same minute — development resumes in a drain posture: in-flight jobs finish and the dependency/blocked accounting is reviewed and cleaned up, with no new job handed out at slots 0)
Shown to the owner: not yet.

