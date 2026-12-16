# FORENA ATTENDANCE UI

The attendance surface uses the Operate mode: staff must record a shift quickly at a shared NFC entry point, and the manager must scan attendance and scheduling data from an office PC.

## Visual system

- **Primary navy:** \`#142B49\` for the FORENA header, desktop navigation context, and secondary clock-out action.
- **Action green:** \`#14794E\` for the employee verification and clock-in actions, current work states, and selected navigation.
- **Work surface:** \`#F1F4F7\` behind white task panels; borders use \`#DBE3EA\`.
- **State colors:** green for working, amber for late, red for absence or missing clock-out, and cool neutral for off, upcoming, and unset schedules.
- **Typography:** Noto Sans KR with native Korean sans-serif fallbacks. Compact fixed sizes keep tables legible without shrinking phone form controls.
- **Icons:** small inline stroke SVGs; no icon font or image dependency.

## Layout and behavior

The staff route is phone-first: date and live KST clock, employee selector, numeric PIN, and a full-width verification action lead the first screen. After authentication, the same panel becomes the shift status, clock action, and recent record list. Instructions and shift hours follow beneath it on narrow screens.

The administrator workspace uses a fixed-width navigation rail and four factual status totals on desktop. It provides the daily status table, a seven-day schedule matrix, record correction forms, an audit history, CSV export, and employee PIN setup. On narrow screens the rail becomes a horizontally scrollable touch menu, summary values wrap to two columns, and the weekly schedule becomes a selected-day list.

## Interaction and accessibility

Controls use visible keyboard focus, semantic labels, status announcements, minimum 40–50 px touch heights, and disabled states during requests. Record corrections are inline and require a reason. All displayed timestamps are formatted for Asia/Seoul. Schedule status is withheld for alternating-shift roles until the manager enters a confirmed anchor date.

## Product boundaries

NFC opens the route but does not prove a physical tap. Attendance states derive from stored records and configured start/end times; they do not calculate wages, breaks, overtime, or legal working hours.