# Attendance surface brief

- Scope: FORENA ATTENDANCE staff check-in and manager dashboard.
- Mode: Operate.
- Audience: Seven apartment-management-office employees and the manager.
- Job: Staff record start/end of shift from a shared NFC URL; manager reviews current staffing, the next seven days, and attendance records.
- Proof: Real server-returned employee roster, shift schedule, open attendance record, and stored timestamps. No sample attendance is presented as live.
- Constraints: Preserve existing API contracts, Node.js/SQLite backend, /attendance base path, Korean language, navy and green identity, responsive mobile/desktop behavior. Do not add wage/legal calculations or imply NFC tap attestation.

## Direction contract

**THESIS:** A working attendance desk that makes the next correct action unmistakable, whether the user is standing at the NFC tag or reviewing a shift from the office PC.

**OWN-WORLD:** Extend the existing FORENA navy shell and green action color. Use a pale blue-grey work surface, crisp white data regions, clear status colors, a compact sans-serif type scale, and consistent line icons. The visual identity comes from the current product, not a new metaphor.

**STORY:** Staff choose their own name, enter a private PIN, see whether they are currently clocked in, and make one deliberate clock action. The manager signs in separately, sees today's staffing at a glance, and moves between live status, a seven-day schedule, records, employee PIN setup, and shift-anchor settings.

**FIRST VIEWPORT:** On phones, show the product header, today's date and live local time, employee selector, PIN field, and one large primary verification action. On desktop admin, use a compact left navigation rail, a clear page title, four factual summary values, and the staff status table.

**FORM:** Existing mobile-first staff check-in surface plus a desktop operations workspace; inherited incumbent structure, no concept-seed run because this is a refinement of an existing UI, not a replacement visual world. Seed reference: none (unavailable).

**FINISH:** Keep the review honest: document the implemented visual system and report that a rendered browser review was unavailable for the remote checkout; do not claim a visual verdict without a rendered view.