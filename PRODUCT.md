# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are seven management-office employees at a Korean apartment complex: one manager, two cleaners, two alternating-shift maintenance staff, and two alternating-shift security guards. The manager also reviews and administers attendance. Staff use personal phones at a shared wall-mounted NFC tag.

## Product Purpose

Record employee clock-in and clock-out events through a shared NFC entry point and a mobile web app, then let the manager review attendance from a desktop browser. Success means staff can identify themselves and record a shift with minimal steps, while the manager can see who is on duty and export reliable records.

## Positioning

A shared NFC URL opens the same mobile attendance page for everyone; each employee selects their own name and authenticates with an individual PIN. The tag itself is an entry point, not proof of identity or physical presence.

## Operating Context

Staff tap one NFC tag mounted on a wall using their phones. The manager uses a Windows office PC. Local timezone is Asia/Seoul. The existing facility portal uses Node.js and SQLite; this attendance module is maintained as a separate route and database.

## Capabilities and Constraints

- Initial roster: manager, cleaner 1, cleaner 2, maintenance 1, maintenance 2, security 1, security 2.
- Day shifts: manager 09:00–18:00; cleaners 08:00–15:30.
- Maintenance and security staff work 24-hour alternating shifts. Maintenance 1 and security 1 are the first-shift employees; the actual anchor date must be confirmed against the real roster.
- Staff authenticate with a personal numeric PIN. The manager sets PINs.
- Current MVP supports clock-in/out, staff status, an administrator dashboard, a configurable alternating-shift anchor date, record listing, and CSV export.
- Current backend stores timestamps as UTC ISO values and presents local dates/times in Asia/Seoul.
- Existing implementation uses Node.js 24, built-in node:sqlite, and static HTML/CSS/JavaScript. The attendance app is served below /attendance and is intended to use HTTPS.
- The current release does not calculate wages, breaks, overtime, or legal working hours. It does not yet provide PDF reports, automated backup scheduling, or manager-approved record corrections.
- The UI must remain usable on common iPhone and Android browsers and desktop office screens.
- NFC tag URL access alone does not establish that a person physically tapped the tag.

## Brand Commitments

The existing attendance module is named FORENA ATTENDANCE. Preserve the established navy-blue shell and green primary-action color, with Korean-first operational copy.

## Evidence on Hand

The current source is in attendance/server.js and attendance/public/. Initial roster and shift times are supplied in the project conversation. No real attendance history, confirmed anchor date, or approved staff PINs are available; do not fabricate them.

## Product Principles

- Make the staff check-in action obvious and quick on a phone.
- Show actual status and timestamps, not decorative metrics.
- Keep manager tools structured for scanning and record review.
- Never invent attendance events or imply NFC proves identity.
- Preserve records and make administrative changes traceable.
