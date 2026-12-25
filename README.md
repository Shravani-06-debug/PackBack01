# PackBack

Reuse first. Recycle second. Prove everything.

## Local setup

Use Node 24 LTS with npm. From this directory run

    npm install
    npm run setup
    npm run dev

Open http://127.0.0.1:3000. Setup creates missing environment files, generates Prisma Client, migrates packback.db and seeds an empty database. Repeat setup safely. Keep the SQLite URL at its default so the migration and app paths agree.

## Demo accounts

Use the demo role buttons or sign in with OTP 123456.

| Role | Phone |
| --- | --- |
| Resident | 9000000001 through 9000000030 |
| Attendant | 9000000031 through 9000000033 |
| Driver | 9000000034 |
| Sorter | 9000000035 |
| Buyer | 9000000036 through 9000000038 |
| Admin | 9000000039 |

## Demo walkthrough

See [DEMO.md](DEMO.md) for exact clicks and [DECISIONS.md](DECISIONS.md) for calculation assumptions. English, Hindi and Marathi are available on sign-in and resident screens. Demo data and the role controls remain accessible locally. Use sample addresses and phone numbers only.

The client and server example files mirror the supplied settings list. Only server/.env is read at runtime. The local application uses DATABASE_URL, JWT_SECRET, DEMO_MODE and APP_URL. OTP is fixed in the demo. MongoDB, email, AI, standalone ports and other compatibility fields are unused. Local proof QR links work on the host machine.

## Additional workflows

- Use **Demo account** to select a specific resident, buyer or staff member. Admin can add points and accounts under **Manage points and users**. Demo OTP is shared by all accounts.
- For doorstep pickup, request over 10,000 g as a resident. In Admin expand **Doorstep pickup requests** and assign a driver and drop-off point. Driver selects **Collect from household** then **Deliver to point**. At that point the attendant clicks **Start weighing**. Confirm as the requesting resident. Estimates never create wallet credit.
- For a bag label, use the sorter’s QR image field or enter the printed code. Reweigh and enter rejects. Fully rejected bags close without a sale lot.
- A buyer can reserve some or all reusable pieces, or release a reservation before dispatch. Remaining pieces are listed separately. **Sales & receipts** shows acceptance details to the admin and relevant buyer. Public proof omits private receipt text.
- Admin sets sponsored intake to zero by setting the sponsor fee to zero. The rates page shows effective and scheduled prices. Rates use Indian calendar dates.

## Architecture and limits

Next App Router renders role-specific pages. Forms post to a same-origin endpoint. The server validates inputs with Zod and resolves the actor from a signed HTTP-only cookie. Prisma uses local SQLite. Event hashes link each record to the preceding one. This detects changes against retained history but does not protect against a full rewrite by someone with database access.

Everything is simulated. Keep this on your own machine. Anyone with access can switch roles when DEMO_MODE=true in server/.env. Set it false and restart to disable demo access. There is no production authentication. Before online deployment replace demo access, use a persistent hosted database such as Postgres and review security. Never commit secrets. The PDF's client/.env is included for compatibility. Next uses /api directly, without a separate Vite process.

Run npm run check for strict types, Vitest and a production build. Run npm run e2e after building with port 3127 free and Microsoft Edge installed.


