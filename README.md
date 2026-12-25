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

## Architecture and limits

Next App Router renders role-specific pages. Forms post to a same-origin endpoint. The server validates inputs with Zod and resolves the actor from a signed HTTP-only cookie. Prisma uses local SQLite. Event hashes link each record to the preceding one. This detects changes against retained history but does not protect against a full rewrite by someone with database access.

Everything is simulated. Keep this on your own machine. Anyone with access can switch roles when DEMO_MODE=true in server/.env. Set it false and restart to disable demo access. There is no production authentication. Before online deployment replace demo access, use a persistent hosted database such as Postgres and review security. Never commit secrets. The PDF's client/.env is included for compatibility. Next uses /api directly, without a separate Vite process.

Run npm run check for strict types, Vitest and a production build. Run npm run e2e after building with port 3127 free and Microsoft Edge installed.

