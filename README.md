# Elite Swim Club

The website parents use to enroll their children in swim lessons: pick a season, the days, a time and a group; add each child; see the family reward (2 children 10% off, 3 or more 15% off); pay; get a booking number. Staff see bookings and spots left at `/admin`.

Built with Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, shadcn/ui (Base UI), zod and Three.js.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The staff dashboard is at http://localhost:3000/admin. In development the passcode is `elite-staff` unless you set `ADMIN_PASSCODE` (see `.env.example`).

```bash
npm test          # unit tests: pricing, validation, spots, holds, payments
npm run lint
npm run build     # production build
```

## Pages

| Route | What it does |
|---|---|
| `/` | 3D pool hero, seasons, groups, how enrolling works, family reward, parent questions |
| `/enroll` | The 5-step enrolment: Season → Class → Children → Review → Pay. `/enroll?season=winter27` skips step 1 |
| `/enroll/confirmation/[id]` | Booking number, first lesson, each child's time, what to bring |
| `/admin` | Staff sign-in, totals, spots by group for each season, recent bookings with health notes |

## API

| Method | Route | |
|---|---|---|
| GET | `/api/classes?season=&period=&shift=` | Groups at that time with live spots |
| GET | `/api/classes?season=` | Every day and time of a season (for "other times" suggestions) |
| POST | `/api/enrollments` | Checks everything again with zod, checks spots, sets the price, holds spots for 10 minutes |
| DELETE | `/api/enrollments/[id]` | Gives held spots back |
| POST | `/api/enrollments/[id]/pay` | Demo payment |

The browser never decides the price: the server works it out from the season and the number of children.

## States you can show

| State | How to see it |
|---|---|
| Groups loading | Pick days and a time: skeleton cards while spots load |
| Group full | Winter → Mon & Wed → Evening → Sharks. A sheet offers other times or the waitlist |
| Almost full | Winter → Sun & Tue → Afternoon (Dolphins: 2 left) |
| No lessons | Summer → Saturday |
| Season closed | Autumn 2026 is in progress |
| Payment declined | Card `4000 0000 0000 0002` |
| Payment works | Card `4242 4242 4242 4242` (prefilled) |
| Spot taken while filling in | Two parents booking the last spot: the second is sent back to the children step |

## Where things live

- `src/lib/catalog.ts`: seasons, days, times, groups, prices. **Edit this for the club's real timetable.**
- `src/lib/pricing.ts`: the family reward.
- `src/lib/validation.ts`: zod rules shared by the form and the API.
- `src/lib/server/store.ts`: a small JSON-file database in `./data` (one queue, so the last spot can only go once).
- `src/lib/server/enrollments.ts`: spots, holds, bookings and the demo payment.
- `src/app/globals.css`: the design system (shadcn tokens: night-pool navy, cyan actions, yellow family reward).

## Before going live

- **Payments are a demo.** Replace `payEnrollment` with a real provider (Stripe, Tap or KNET) and its webhook.
- **The JSON file database** suits one server. On Vercel or any serverless host, swap `store.ts` for Postgres, Supabase or similar (the rest of the app does not change).
- **Staff sign-in** is one shared passcode. Set a strong `ADMIN_PASSCODE`; move to real staff accounts before many families use it.
- **Sample content**: prices, dates, the timetable, spots already taken and the parent answers are placeholders. Replace them with the club's real details.
- **Text messages** are promised on the confirmation page but not sent yet: connect an SMS provider.
