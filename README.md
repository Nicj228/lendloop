# LendLoop

A tool-lending board for neighbors. *Borrow what you need. Lend what you don't.*

People list tools, ask to borrow them for a few days, and answer requests. n8n sends the emails: one when a request is made or answered, and a daily reminder for anything overdue.

**Stack:** Next.js 16 (App Router), Clerk, Convex, n8n, TypeScript.

![The tool board](docs/screens/tool-board.png)

| Ask for a tool | Answer requests | Follow a loan |
| --- | --- | --- |
| ![Date picker with booked days crossed out](docs/screens/tool-request.png) | ![Incoming requests grouped by urgency](docs/screens/incoming.png) | ![A loan with its activity and emails](docs/screens/loan-detail.png) |

More in [docs/screens](docs/screens): the public page, listings, admin, phone and dark mode.

## Run it locally

You need Node 22.12 or later, and Docker for n8n. You do **not** need a Clerk or Convex account.

```sh
npm install
npm run setup      # Convex deployment, temporary Clerk app, signing secrets
npm run dev        # Convex and Next.js, on http://localhost:3000
```

In a second terminal:

```sh
docker compose --env-file n8n/.env up
```

This imports the workflows and credentials, publishes them, and starts:

| | |
| --- | --- |
| http://localhost:5678 | n8n. It asks you to create a local owner on the first visit. |
| http://localhost:8025 | Mailpit. Every email the workflows send lands here. |

If Convex asks, choose to run locally without an account. In a non-interactive shell, set `CONVEX_AGENT_MODE=anonymous` before both npm commands.

### Try it

1. Sign in. Any address like `you+clerk_test@example.com` works with the code `424242`.
2. Load demo data. The app refuses past dates, so this is also how you get an overdue loan:
   ```sh
   npx convex run seed:demo '{"email":"you+clerk_test@example.com"}'
   ```
3. In n8n, open **LendLoop: overdue reminders** and press **Execute**. The email shows up in Mailpit, and the reminder shows on the loan in **My requests**. Run it again: nothing is sent, because today's reminder is already recorded.
4. To see the lender's side, sign in as someone else in a private window, list a tool, and request it from the first account.
5. Make yourself an admin:
   ```sh
   npx convex run admin:setRole '{"email":"you+clerk_test@example.com","role":"admin"}'
   ```

### Without Docker

n8n 2.50 needs Node 24. Load the variables, import, start:

```sh
npm install --global n8n@2.50.20
set -a; source n8n/.env; set +a
export CONVEX_SITE_URL=http://127.0.0.1:3211 GENERIC_TIMEZONE=UTC   # port from .env.local
node n8n/import.mjs
n8n start
```

Emails go to `127.0.0.1:1025`, so run [Mailpit](https://mailpit.axllent.org/) or set the `SMTP_*` variables before importing.

### Checks

```sh
npm test           # access control, signatures, idempotency, overdue detection
npm run typecheck
npm run lint
```

## Environment variables

| Where | Variable | Purpose |
| --- | --- | --- |
| `.env.local` | `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CONVEX_SITE_URL` | Written by Convex |
| `.env.local` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk app |
| Convex | `CLERK_JWT_ISSUER_DOMAIN` | Whose tokens Convex accepts |
| Convex | `N8N_WEBHOOK_URL` | Where loan events are sent |
| Convex and `n8n/.env` | `CONVEX_TO_N8N_SECRET` | Signs calls from Convex to n8n |
| Convex and `n8n/.env` | `N8N_TO_CONVEX_SECRET` | Signs calls from n8n to Convex |
| `n8n/.env` | `N8N_ENCRYPTION_KEY` | Encrypts n8n's stored credentials |
| `n8n/.env` | `CONVEX_SITE_URL` | Convex HTTP address, as seen from n8n |
| `n8n/.env` | `SMTP_*` | Optional. The bundled Mailpit by default |

`npm run setup` fills in all of them. Convex checks its own at deploy time, so a missing secret fails the deploy rather than a user's request. To use your own Clerk app, put its keys in `.env.local` before running setup.

A Convex deployment in the cloud cannot reach n8n on `localhost`. In that case give n8n a public URL and set `N8N_WEBHOOK_URL` and `CONVEX_SITE_URL` to match.

## Architecture

```mermaid
flowchart LR
  B[Browser] -- Clerk sign-in --> K[Clerk]
  B -- queries and mutations + JWT --> C[(Convex)]
  C -- signed webhook: loan event --> N[n8n]
  N -- signed: receipt, reminder, error --> C
  N -- signed: get overdue loans --> C
  N --> M[Email]
```

```
app/                 Routes. app/(app) is the signed-in area.
components/          UI. ui.tsx holds the shared pieces, StatusBadge.tsx every status
convex/
  tools.ts loans.ts users.ts admin.ts    Public functions
  lib/access.ts                          Every authorization rule
  lib/period.ts                          Date rules, shared by the form and the mutation
  lib/signature.ts                       HMAC signing and verification
  automation/outbox.ts, delivery.ts      Convex -> n8n, with retries
  automation/http.ts, receipts.ts        n8n -> Convex, idempotent writes
n8n/workflows/       Exported workflows
n8n/import.mjs       Loads workflows and credentials into n8n
tests/               Vitest and convex-test
```

**Loans** go from `pending` to `approved`, `declined` or `cancelled`, and from `approved` to `returned`. "Overdue" is not a stored status. It is an approved loan whose return date has passed, so it can never be out of date.

**Notifications** use a transactional outbox. The mutation that changes a loan also writes an `automationEvents` row and schedules its delivery, in one transaction. A status change cannot lose its notification, and a rolled-back change cannot send one. The same table is the activity log shown on each loan.

### Workflows

| Workflow | Trigger | What it does |
| --- | --- | --- |
| Loan notifications | Signed webhook | Verifies, answers 202, skips repeats, emails the right person, sends a receipt to Convex |
| Overdue reminders | Daily, 09:00 UTC | Gets overdue loans, emails each borrower, records each result in Convex |
| Automation errors | Either one crashing | Reports the crash to the LendLoop admin page |

![The overdue reminders workflow after a run](docs/n8n-overdue-reminders.png)

## Security

**Access control lives in Convex.** Each public function calls one helper from `lib/access.ts` before it reads or writes. The UI hides what you cannot do, but nothing depends on that. Three choices to point out:

- Admins remove listings, see all loans and mark Trusted Lenders. They cannot edit listings or answer requests for other people.
- Only the lender can mark a loan returned. A borrower who could do it could also switch off their own reminders.
- The admin role is granted from the command line by an internal function. No client can reach it.

**The integration is signed in both directions**, with HMAC-SHA256 over `v1:{timestamp}:{scope}:{body}`:

- The timestamp limits replays to five minutes. Within that window, idempotency makes a replay harmless.
- The scope is the endpoint, so a signature for one cannot be used on another.
- Each direction has its own secret.
- Both sides verify the raw bytes before parsing them, and compare in constant time.

Secrets are in environment variables on the Convex side and in encrypted credentials on the n8n side. The exported workflows contain only credential names.

## Data minimization

- **Public page:** name and category. The query returns no ids, and its return validator enforces that.
- **Signed-in neighbors:** a first name and an initial, never an email.
- **Borrower and lender:** each other's email, only while a loan is approved, because that is when they have to meet.
- **n8n:** recipient's name and email, tool name and dates. Not the other person's identity, nor the message they wrote. Execution logs are pruned after a week.
- **Admins:** all loans, but no emails and no private messages.

## When things fail

| Failure | What happens |
| --- | --- |
| n8n is down or slow | Convex tries 5 times over about 70 minutes, then marks the event failed |
| n8n refuses the signature | Marked failed at once, since trying again cannot help |
| Convex resends something n8n already has | n8n skips it by delivery id |
| The email fails | 3 tries, then a `failed` receipt with the reason |
| The write-back fails | 5 tries, then the error workflow. A repeated write answers `duplicate` and changes nothing |
| n8n dies halfway | A Convex cron flags events with no receipt after 15 minutes |
| A reminder fails | The next run picks the loan up again |

Failures appear under **Automation** on the admin page, with a **Send again** button for notifications.

Known limit: if a reminder email goes out and all five write-backs then fail, running the workflow again that day sends a second email. I chose a rare duplicate over a reminder that is recorded but never sent.

## What I would change for production

See [docs/production.md](docs/production.md).
