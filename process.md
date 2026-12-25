# PackBack: Build Process

> **Tagline:** Reuse first. Recycle second. Prove everything.
> **Goal:** A working hackathon demo, built in a few days. Software only, with simulated data.

## 0. Instructions for the coding agent

1. Read this whole file before writing code.
2. Build the modules **in order**. Do not start a module until the previous one passes its "Done when" checks.
3. After each module: run type check, tests and build, fix failures, commit (`module N: name`), and tick it in the progress list.
4. Continue without asking unless you are truly blocked. Record assumptions in `DECISIONS.md`.
5. Modules 1–7 are the **core**. Modules 8–10 are optional. Never break the core to add an optional feature.
6. Do not add features that are not listed here.
7. Use current stable versions of libraries and commit the lockfile.
8. If `PROGRESS` below already has ticks, inspect the code and resume from the first unticked module.

### PROGRESS
- [x] 1. Foundation, data and login
- [x] 2. Materials and pricing
- [x] 3. Deposit, weighing and confirmation
- [x] 4. Wallet and payouts
- [x] 5. Bags, pickup and sorting centre
- [x] 6. Buyer sales and Proof of Recovery
- [x] 7. Admin dashboard, fraud flags and unit economics
- [ ] 8. Reuse marketplace
- [ ] 9. Doorstep pickup requests and society leaderboard
- [ ] 10. Hindi and Marathi for resident screens

## 1. Product

**Problem:** Recyclable waste gets mixed with garbage. People lack convenient, trustworthy places to hand it over, and buyers struggle to get enough clean material.

**Solution:** Neighbourhood collection points at partner shops and societies. Residents deposit sorted dry waste and are paid. PackBack collects, sorts, sends good items for reuse and the rest for recycling, and shows proof at batch level.

**What makes it different**
- **Reuse first:** graded cartons, bottles and containers can be resold when a buyer exists and it earns more than scrap.
- **Partners, not rivals:** kabadiwalas and shopkeepers operate collection points.
- **Proof of Recovery:** an auditable trail from deposit to buyer receipt.
- **Honest economics:** the dashboard shows margin and break-even, including losses.
- **Sponsored hard-to-recycle plastic:** accepted only where a sponsor covers handling.

**Claims the app must never make**
- That an individual item can be traced after mixing. Proof is batch level.
- That PackBack issues EPR certificates. Only registered processors do.
- That demo data, payments or partners are real. Show a "Demo data" badge on every screen.
- Any CO2 or "trees saved" figure.

## 2. Tech choices

- Next.js (App Router) + TypeScript (strict)
- Tailwind CSS, mobile first (design at 360 px wide)
- Prisma + SQLite
- Zod for validating every server input
- Vitest for business logic, Playwright for one end-to-end test
- A QR code library for bag labels, with manual code entry as the fallback
- Runs locally with `npm install && npm run setup && npm run dev`. SQLite files do not persist on most serverless hosts, so switch to hosted Postgres before deploying online.

**Rules**
- Store money as integer **paise** and weight as integer **grams**.
- `amountPaise = Math.round(grams * ratePaisePerKg / 1000)`
- Per-piece reuse items use an integer quantity and a per-piece rate.
- All calculations and permission checks happen on the server.
- Keep business logic in `src/lib/`, separate from UI.
- Store statuses as strings validated by TypeScript unions.

## 3. Roles

| Role | Can do |
|---|---|
| Resident | View rates, confirm deposits, see wallet and proof |
| Attendant | Record deposits and seal bags at their own point |
| Driver | See assigned pickups and collect bags |
| Sorter | Receive, reweigh, sort and create lots |
| Buyer | Confirm receipt of sales sent to them |
| Admin | Manage prices, points, users, sales and flags |

## 4. Data model

- `User` (name, phone, role, societyId?, pointId?)
- `Society`, `CollectionPoint` (partner name, capacityGrams)
- `Material` (name, unit: kg or piece, stream: recycle / reuse / sponsored, acceptanceRules)
- `Price` (materialId, buyRate, expectedSellRate, validFrom). Never overwrite; add a new row.
- `Deposit` (residentId, pointId, attendantId, status, createdAt)
- `DepositLine` (materialId, grams or quantity, grade, rateSnapshot, amountPaise)
- `LedgerEntry` (userId, type, amountPaise signed, referenceId)
- `Bag` (code, pointId, materialId, grams, status)
- `DepositBag` (link between deposit lines and bags)
- `Pickup` (driverId, pointId, status, bags)
- `Intake` (bagId, receivedGrams)
- `Lot` (materialId, grams or quantity, route: recycle / reuse, status)
- `LotSource` (lotId, bagId, grams)
- `Sale` (lotId, buyerId, sentGrams, acceptedGrams, ratePaise, status)
- `Flag` (type, severity, referenceId, status, note)
- `Event` (entityType, entityId, action, actorId, data, createdAt, prevHash, hash)

**Status flows** (reject any other transition)
- Deposit: `DRAFT → AWAITING_OTP → CONFIRMED`, or `CANCELLED`
- Bag: `OPEN → SEALED → PICKED_UP → RECEIVED → SORTED`
- Lot: `OPEN → LISTED → SOLD`
- Sale: `DISPATCHED → ACCEPTED / PARTLY_ACCEPTED / REJECTED`

## 5. Modules

### Module 1: Foundation, data and login
- Project setup, schema, migrations, seed script, role-based layouts.
- Demo login: phone number + fixed OTP `123456`, plus a role switcher for judges. Label it as demo only and disable it unless `DEMO_MODE=true`.
- `Event` log helper with a SHA-256 hash chain and a verify function.
- **Seed:** 2 societies, 3 collection points, 30 residents, 1 or more users per other role, 3 buyers, and 60 days of history that obeys all rules below.

**Done when:** one command sets everything up; each role sees only its own screens; a test proves that editing an old event breaks verification.

### Module 2: Materials and pricing
- Public rate card and "what we accept" guide with simple do and don't examples.
- Admin can add new prices with a start date.
- Seed these **illustrative** rates:

| Material | Unit | Pay resident (₹) | Expected sale (₹) |
|---|---|---|---|
| Cardboard | kg | 8 | 13 |
| Newspaper | kg | 10 | 15 |
| PET bottles | kg | 14 | 24 |
| Hard plastic | kg | 6 | 12 |
| Iron and steel | kg | 22 | 30 |
| Aluminium | kg | 80 | 110 |
| Glass | kg | 1 | 3 |
| Reusable carton | piece | 4 | 9 |
| Reusable glass bottle | piece | 1 | 3 |
| Multilayer packets (sponsored) | kg | 0 | 0, plus sponsor fee of 15 |

**Done when:** a price change affects new deposits only.

### Module 3: Deposit, weighing and confirmation
- Attendant flow: find or register resident → add lines (material, grade A / B / reject, weight or count) → see total → send OTP → resident confirms.
- Grade A pays 100%, grade B pays 70%, reject pays 0 and records a reason.
- Manual weight entry, plus a "Simulate scale" button.
- Large buttons, at most 4 taps for a single-material deposit after finding the resident.
- A repeated submit must not create a second deposit.

**Done when:** tests cover amounts, grades, invalid weights, duplicate submits and unauthorised access.

### Module 4: Wallet and payouts
- Balance is the sum of ledger entries. Never store an editable balance.
- Credit exactly once when a deposit is confirmed.
- Resident sees history, total weight and earnings.
- Mock UPI withdrawal with a ₹50 minimum, shown as "Simulated".

**Done when:** tests prove no double credit and no negative balance, including two withdrawals at once.

### Module 5: Bags, pickup and sorting centre
- Confirmed lines go into the open bag for that point and material. Attendant seals it and gets a QR label.
- Show each point's fill level; suggest a pickup at 80% of capacity.
- Admin assigns a driver. Show stops as an ordered list; no map API needed.
- Sorter scans or types the code, reweighs, and records any reject weight.
- Flag a mismatch above 3%.
- Create lots from received bags, choosing reuse or recycle.

**Done when:** a lot never holds more weight than its sources, and no bag weight is used twice.

### Module 6: Buyer sales and Proof of Recovery
- Admin creates a sale from a lot. Buyer confirms accepted weight, or rejects with a reason.
- Buyer can attach a receipt reference.
- **Proof page** (from the resident's deposit): timeline of deposit → bag → pickup → intake → lot → sale → buyer confirmation, with a QR link.
- Show the honest status: "Collected", "At sorting centre", "Sent to buyer", "Received by buyer". Show "Processed" only if the buyer separately confirms processing.
- Explain mass balance in one plain sentence on the page.
- The public proof page must hide names and phone numbers.

**Done when:** the Playwright test completes deposit → proof page with the buyer's confirmation and a valid hash chain.

### Module 7: Admin dashboard, fraud flags and unit economics
- Totals: kg collected, amount paid, stock, sales, diversion (accepted ÷ collected), rejects.
- Flags: unusually heavy deposit for that resident, same resident more than 3 times a day, intake mismatch, attendant depositing to their own phone. Flags need human review and never block or punish automatically.
- **Economics simulator** with sliders and these defaults: sale ₹18.4/kg, resident payment ₹10, commission ₹1.5, transport ₹2, sorting ₹2, rejects ₹0.9, fixed cost ₹1,20,000/month.
- Show margin per kg, monthly profit and break-even tonnes. Defaults must give ₹2/kg and 60 tonnes. If margin ≤ 0, show "No break-even".
- Let the user add bulk shop volume and sponsor income to see the effect.
- Label all values as assumptions.

**Done when:** tests check the defaults and the zero-margin case.

### Module 8 (optional): Reuse marketplace
Lots marked reuse appear as listings. Buyers can reserve a quantity. Stock cannot be oversold.

### Module 9 (optional): Doorstep pickup and leaderboard
Residents request pickup above 10 kg. Societies are ranked by accepted kg **per participating household**, so large societies do not win automatically.

### Module 10 (optional): Languages
English, Hindi and Marathi for resident screens, using translation files.

## 6. Design
- Clean, high contrast, green accent, large touch targets.
- Icons with text for every material.
- Every screen has loading, empty and error states.
- Offline support is **not** built. Show a clear "No connection, not saved" message and keep the typed form.

## 7. Final deliverables
- `README.md`: setup, demo logins, architecture, limitations.
- `DEMO.md`: the script below, with exact clicks.
- A "Reset demo data" admin button, available only in demo mode.

## 8. Three-minute demo story
1. The problem, in one sentence.
2. Attendant records a PET and carton deposit; resident confirms; wallet updates.
3. Sorter receives the bag; carton goes to reuse, PET to recycling.
4. Buyer confirms; resident opens Proof of Recovery.
5. Admin shows a mismatch flag.
6. Economics simulator: household scrap alone needs about 60 t a month; show how bulk shops and sponsors change that.

## 9. Questions judges may ask

| Question | Honest answer |
|---|---|
| Why not just use a kabadiwala? | We want them as partners. We add fair records, pooling and proof. |
| Others already do scrap pickup. | Yes. Our test is whether reuse grading and batch proof add enough value. |
| Is it profitable? | Not proven. Under our assumptions, households alone are hard; bulk and sponsor income are needed. |
| Have you tested it? | Not yet. This is a software demo. Next: buyer quotes, then a two-week pilot. |
| Can weights be faked? | We reduce it with resident confirmation, reweighing and flags. We cannot eliminate it. |

## 10. Out of scope
Real payments, real SMS, hardware scales, AI image classification, maps and route optimisation, native apps, real EPR integration.
