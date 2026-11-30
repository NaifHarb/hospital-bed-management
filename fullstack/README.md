# Hospital Bed & Capacity Management — V2
Development branch; the published static demo remains unchanged.

## Scope
Flask and SQLite server-side application. The schema is the initial foundation, not yet a complete migration of the existing demo.

## Architecture
Browser → Flask routes → domain services → SQLite.
Passwords must be hashed; authorization and department scope must be enforced on the server. Reservation and arrival must run in transactions. The partial unique index prevents two active requests sharing a bed.

## Migration checklist
- [ ] Authentication, CSRF and session handling
- [ ] Import fictional demo beds, requests and equipment
- [ ] Bed lifecycle and Red Crescent acceptance
- [ ] Cleaning, maintenance, transfers and alerts
- [ ] Medical Navy responsive UI, Arabic/English and dark mode
- [ ] Automated and browser tests
- [ ] Windows launcher and engineering documentation

Do not use real patient data. This branch is not production-ready.
