# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are seven management-office employees at a Korean apartment complex: one manager, two cleaners, two alternating-shift maintenance staff, and two alternating-shift security guards. The manager also reviews and administers attendance. Staff use personal phones at a shared wall-mounted NFC tag. The manager uses a Windows office PC.

## Product Purpose

Record employee clock-in and clock-out events through a shared NFC entry point and a mobile web app, then let the manager review attendance from a desktop browser. Staff identify themselves and record a shift with minimal steps; the manager checks coverage and keeps reliable, traceable records.

## Positioning

A shared NFC URL opens the same mobile attendance page for everyone; each employee selects their own name and authenticates with an individual PIN. The tag is an entry point, not proof of identity or physical presence.

## Operating Context

The local timezone is Asia/Seoul. The existing facility portal uses Node.js and SQLite; this attendance module stays under the /attendance route and retains its own database.

## Capabilities and Constraints

- Initial roster: manager, cleaner 1, cleaner 2, maintenance 1, maintenance 2, security 1, security 2.
- Day shifts: manager 09:00–18:00; cleaners 08:00–15:30.
- Maintenance and security staff work 24-hour alternating shifts. Maintenance 1 and security 1 are the first-shift employees; the actual anchor date must be confirmed against the real roster before alternating schedules are shown.
- Staff authenticate with a personal numeric PIN. The manager sets PINs.
- Staff can record clock-in and clock-out; the server stores UTC ISO timestamps and presents times in Asia/Seoul.
- The administrator dashboard shows today's scheduled, working, late, and absent states. Late appears after the scheduled start time; absent appears after the scheduled end time if no clock-in exists.
- The manager can review a seven-day shift schedule, set the alternating-shift anchor date, review records, and export CSV.
- The manager can correct a record's clock-in or clock-out only with a reason; before and after values and the reason are stored in the audit log.
- Existing implementation uses Node.js 24, built-in node:sqlite, and static HTML/CSS/JavaScript. The attendance app is served below /attendance and is intended to use HTTPS.
- The current release does not calculate wages, breaks, overtime, or legal working hours. It does not provide PDF reports, automated backup scheduling, or a separate manager approval workflow for corrections.
- The UI must remain usable on common iPhone and Android browsers and desktop office screens.
- NFC tag URL access alone does not establish that a person physically tapped the tag.

## Brand Commitments

The module is named FORENA ATTENDANCE. Preserve the established navy shell and green primary-action color, with Korean-first operational copy.

## Evidence on Hand

The current source is in attendance/server.js and attendance/public/. The initial roster and shift times are supplied in the project conversation. No real attendance history, confirmed anchor date, or approved staff PINs are available; do not fabricate them.

## Product Principles

- Make the staff check-in action obvious and quick on a phone.
- Show actual status and timestamps, not decorative metrics.
- Keep manager tools structured for desktop scanning and usable on touch screens.
- Never invent attendance events or imply NFC proves identity.
- Preserve records and make administrative changes traceable.