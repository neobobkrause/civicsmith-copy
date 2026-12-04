### Subject: Inquiry R31: refusing an opinion case element
Decision: inquiry's R31 (a leg naming an opinion case element is refused by name) waits, out of tranche t1. The opinion case element (MEMBER-KNOWLEDGE section 6, MK-5) has never been designed: no module defines its id or where it is held, and every case module comes after inquiry in the order. ARCH designs the element in a later tranche, deciding its id kind and where the by-name refusal lives; the candidate is an id kind in `record-grammar` and a by-name leg checker in `inquiry-grammar` beside the lead-leg check, which inquiry then uses. Until then inquiry's job for R31 stays recorded blocked.
Why: a refusal by name needs a form to recognise, and that form is an interface across modules; building one only to refuse an element nothing can make would be design ahead of need.
Decided: 23 Nov 2026.

