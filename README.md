# PDC9 FestForge (ArtForgeStudio)

Event management, public QR ticketing, sponsor CRM, budget emulator, and gate-verification workspace built for multi-user campus fests and live stages.

## Problem Statement
College fests and live concerts often suffer from fragmented spreadsheets, browser-only (`localStorage`) ticket states that fail across devices and incognito tabs, weak organizer access control, and manual gate checks that allow duplicate or wrong-event pass entries. Organizers also need flexible budget revisions, category-level expense tracking, and structured sponsor tracking (monetary vs. in-kind, deliverables, MoU, loop, and arrival status).

## Solution
PDC9 FestForge replaces browser-only state with a Node.js + Express + Prisma ORM + SQLite backend backed by `HttpOnly` signed session cookies and `.env`-driven admin credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET`). It provides:
- Public event browsing, optional-payment ticket booking, unique pass codes, QR rendering, and PNG ticket downloads.
- Protected admin dashboard with event creation and deletion.
- Per-event workspace featuring Sponsor CRM cards (create, update, toggle arrival, delete), Budget & Sheet (auto-allocation emulator, category usage summary, add/delete allocations and expenses, CSV export), Admin Ops notes, and QR gate verification with approve/reject controls.

## Vercel Deployed Link
- **Live URL:** `https://pdc9-artforgestudio.vercel.app` *(update with your live Vercel URL after deployment)*

## Folder Structure
```text
PDC9_FestForge./
├── server.js                 # Express server, auth cookies, Prisma API routes, seed logic
├── vercel.json               # Vercel static + serverless routing config
├── prisma/
│   ├── schema.prisma         # Event, BudgetAllocation, Ticket, Sponsor, Expense models
│   └── dev.db                # Local SQLite database (gitignored)
├── css/
│   └── styles.css            # Dark-studio UI, sponsor cards, scanner sizing, modals
├── js/
│   ├── app.js                # API sync cache, ticket booking, QR & PNG export helpers
│   └── admin.js              # Session checks & authenticated admin API wrappers
├── index.html                # Public landing & active events showcase
├── tickets.html              # Public ticket booking & QR pass generator
├── adminlogin.html           # Environment-backed admin login page
├── admin.html                # Event cards dashboard (create / delete / stats)
├── eventpanel.html           # Event workspace (Tickets, Sponsors CRM, Budget & Sheet, Ops, QR Scanner)
├── eg.env                    # Example environment configuration
├── .env                      # Local secrets (gitignored)
└── .gitignore

## Working

1. **Public Ticketing (`index.html`, `tickets.html`):** Browse live events, book `VIP` or `NON_VIP` passes without a mandatory payment gateway, get a unique QR pass code (`qrcodejs`), and download it as a PNG.
2. **Admin Auth (`adminlogin.html`):** Sign in with `.env` credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) to get a signed `HttpOnly` session cookie protecting all admin APIs.
3. **Admin Dashboard (`admin.html`):** View live ticket/event stats and create or delete events (cascades related tickets, sponsors, budgets, and expenses).
4. **Event Workspace (`eventpanel.html`):**
   - **Tickets:** Track bookings, zones, scan counts, and entry status.
   - **Sponsors CRM:** Add, update, toggle arrival, and delete sponsor cards (monetary/in-kind, deliverables, loop, approval, arrival, MoU).
   - **Budget & Sheet:** Auto-allocate budget from text via the **Budget Emulator**, revise/delete allocations with live **% used** alerts, log expenses by category, and export CSV.
   - **Admin Ops & QR Scanner:** Edit base budget/stage notes, and verify passes via camera (`html5-qrcode`) or Pass ID to approve/reject entries.

## Tech Stack Used
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **QR & Scanning:** `qrcodejs` (QR generation + PNG ticket download), `html5-qrcode` (live camera scanner)
- **Backend:** Node.js (`--env-file=.env`), Express, CORS
- **Auth & Security:** Node `crypto` (`HttpOnly` HMAC-SHA256 signed session cookies) + `.env` credentials
- **ORM & Database:** Prisma ORM (`@prisma/client`, `prisma`), SQLite (`dev.db`)
- **Deployment & Tooling:** Git, GitHub, Vercel (`vercel.json`)