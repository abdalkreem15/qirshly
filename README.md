# 💸 qirshly — Personal Finance Tracker

**qirshly** is a personal finance and budget tracking web application built with SvelteKit, TypeScript, and PostgreSQL. It helps users take control of their finances by tracking income and expenses, attaching receipt images, visualizing spending habits, managing savings goals, and configuring monthly income and payday settings. The interface is responsive from small phones through desktop screens.

## 📌 Project Status

qirshly is in maintenance mode for now. New features are paused; only bug fixes, accessibility and visual polish, and dependency updates are being made.

## ✨ Features

### 🔐 Authentication & Security

- User registration and sign-in with secure password hashing using `scrypt`.
- Database-backed opaque session cookies with `HttpOnly`, rotation, and expiry protection.
- Server-side session validation.
- Strict per-user data isolation to ensure users can only access their own financial data.
- Account deletion with password confirmation that immediately invalidates every session and removes all owned records.

### 💰 Income & Expense Tracking

- Record and categorize income and expenses.
- Reuse categories from your transactions or add a new custom category inline.
- Edit and delete existing transactions.
- Attach an optional receipt photo to a transaction; replace or remove it later from the edit dialog.
- View total income, expenses, and net balance.
- Review transaction history.

### 💵 Monthly Base Income

- Save a monthly base income and payday (1–31) in your profile.
- Choose the timezone that defines your calendar day, so paydays and reports stay correct wherever the server runs.
- qirshly records that month's income automatically on the chosen payday, dated that day.
- The daily scheduled job posts income for everyone, even if you never sign in that day.
- If a run is missed (for example, the app was offline around the payday), the next visit or job run adds it, still dated on the payday.
- Short months clamp to their last day, so a payday of 31 posts on 28 February (29 in leap years) or 30 April.
- Each month is posted at most once. Deleting the generated transaction does not make it reappear.
- At sign-up you can optionally enter your current balance. It is recorded as a one-time **Starting balance** income transaction. If you sign up after this month's payday, that balance is the only first-month income recorded and automatic posting starts with the next payday; existing accounts can add the same thing manually as a transaction.

### 🧾 Receipt Attachments

- Attach a JPEG, PNG, WebP, or GIF receipt to any transaction from the dashboard.
- Large phone photos are resized and compressed in the browser before upload, so most camera images fit the 1 MiB limit.
- Open a receipt from the transaction list; the image is streamed only to its owner and never cached by shared caches.
- Receipts are stored in PostgreSQL alongside the transaction metadata, with no third-party object store required.
- Each account can store up to 50 MiB of receipts; remove a receipt from the edit dialog to free space.

### 📊 Budget Visualization

- Interactive charts powered by Chart.js.
- Visual breakdown of expenses by category.
- Compare income and expenses to understand spending patterns.
- View weekly, monthly, and yearly reports with cash-flow trends and expense summaries.

### 🎯 Savings Goals

- Create personalized savings goals with target amounts.
- Make incremental contributions toward savings goals.
- Track saved amounts and completion progress, with a clear green state when a goal is reached.
- Withdraw from saved money at any time when an emergency comes up (never more than the amount saved).
- Remove a fully completed goal after confirming the action.

### 📅 Budgets & Spending Alerts

- Set monthly spending limits for individual categories.
- Track current-month spending against each limit.
- See in-app alerts when spending reaches 80% of a limit or reaches/exceeds the limit.
- Review each budget as a card with spent/limit totals, progress percentage, and on-track, approaching, reached, or over-budget status colors.

### 🔁 Recurring Transactions & Reports

- Schedule weekly, monthly, or yearly transactions with optional end dates.
- Review due occurrences and confirm each one before it is added to transaction history.
- Pause, resume, or delete recurring schedules; monthly dates stay anchored to the original day when possible.
- Forecast upcoming cash flow for the next 30, 90, or 365 days from active recurring income and bills, with expected income, bills, net totals, and a monthly occurrence timeline.
- Search and filter transaction history by title, category, and type within weekly, monthly, and yearly reports.
- Export all of your transaction history to UTF-8 CSV from Reports.
- Import transactions from a CSV file with duplicate detection, a dry-run preview, and row-level error reporting.

### 📥 CSV Import

- Open **Import CSV** from the Reports page.
- Supported columns are `date`, `title`, `amount`, and optional `type` and `category`; English and Arabic headers are recognized.
- Use auto-detected ISO dates (`YYYY-MM-DD`), or pick `DD/MM/YYYY`, `MM/DD/YYYY`, or `YYYY/MM/DD` for other files.
- Duplicate detection compares date, type, normalized title, amount, and category. Re-importing the same file is safe; enable **Import duplicates too** when identical rows are intentional.
- **Preview only** returns the same imported, duplicate, and invalid summary without saving anything.
- Imports are capped at 2 MiB and 5,000 rows, and respect the account's 10,000-transaction limit.
- No database migration is required: imported rows use the existing `transactions` table.

### ⚙️ Profile & Payday Settings

- Update display name and email address.
- Save a monthly base income and payday (1–31); qirshly posts that income automatically on the chosen day.
- Delete your account and all associated data with password confirmation.
- Manage personal financial preferences.

### 💬 Contact Developer

- Open **Contact Developer** from the sidebar or the anonymous header at `/contact`.
- Send bug reports, feature requests, general inquiries, feedback, or a friendly hello without creating an account.
- Signed-in users get their account email prefilled as the reply address and can replace or clear it before sending.
- A reply email is optional. When one is entered, the sender must check the **This is my email address** box to confirm it before the message can be sent. Leaving the field empty requires no confirmation and does not depend on Resend.
- Attach one optional private image (JPEG, PNG, WebP, or GIF, up to 5 MiB). The field label follows the selected subject, previews the chosen file with its original name and localized size, and lets the sender replace, remove, or retry the upload.
- The server checks the image's real structure, byte size, and MIME consistency when the form is submitted and generates the stored filename from the message UUID and detected format. Stored images have no public URL or retrieval route; they are kept with the message in PostgreSQL so notification failures and account deletion do not remove them.
- Browser uploads are split into bounded chunks staged through the app under a single-use expiring token, keeping each Vercel Hobby request under its request-body cap. Upload starts have a separate per-IP rate limit and never consume the message allowance. The form also supports normal multipart submission without JavaScript where the platform request-body limit permits.
- Messages are stored in the database as the authoritative inbox and can be reviewed with `npm run db:studio` or SQL.
- Rate limits allow 25 successful submissions per IP per hour and five per signed-in account per day. Inactive fields, oversized bodies, malformed input, invalid or expired uploads, and honeypot submissions never reach the inbox or consume message allowance.
- Optional Resend email notifications include the stored image as an attachment using its generated filename and detected MIME type. Notifications use a retry-safe outbox: a failed provider response is recorded as `failed` and never turns an already-stored message or image into a failed submission. The message is marked `sent` only after Resend accepts it with a provider message ID; failed delivery remains retryable.

### 📱 Responsive Design

- Mobile-first layout with stacked headers, full-width controls, compact quick actions, and overflow-safe transaction rows.
- Budget, savings, report, recurring, and profile pages remain readable without horizontal scrolling on small screens.
- Desktop sidebar can collapse to an icon rail and remembers the choice; the mobile drawer supports Escape, focus trapping, and RTL animation.

### 🌐 Localization & Currency

- Switch between English and Arabic, with right-to-left layout for Arabic.
- Full Arabic coverage for navigation, forms, charts, dates, validation and error messages, CSV exports, and common categories.
- Remember the chosen language in a cookie so the first server render uses the right language and direction; the preference is also mirrored to `localStorage`.
- Localize dates and display financial amounts in Egyptian pounds (EGP).

## 🛠️ Tech Stack

| Technology                                                | Purpose                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------ |
| [SvelteKit](https://svelte.dev/docs/kit)                  | Full-stack application framework                             |
| [Svelte 5](https://svelte.dev/)                           | Reactive user interface                                      |
| [TypeScript](https://www.typescriptlang.org/)             | Type safety                                                  |
| [Tailwind CSS](https://tailwindcss.com/)                  | Styling and responsive design                                |
| [PostgreSQL](https://www.postgresql.org/)                 | Relational database, receipt, and contact attachment storage |
| [Neon](https://neon.com/)                                 | Serverless PostgreSQL hosting                                |
| [Drizzle ORM](https://orm.drizzle.team/)                  | Type-safe database queries and schema management             |
| [Drizzle Kit](https://orm.drizzle.team/docs/kit-overview) | Database migrations                                          |
| [Chart.js](https://www.chartjs.org/)                      | Interactive financial charts                                 |
| [csv-parse](https://csv.js.org/parse/)                    | RFC 4180-compliant CSV parsing                               |
| [Vitest](https://vitest.dev/)                             | Unit tests for CSV and deduplication logic                   |

## 📁 Project Structure

```text
src/
├── app.d.ts
├── app.html
├── env.ts
├── hooks.server.ts
│
├── lib/
│   ├── assets/
│   │   └── favicon.svg
│   ├── base-income.ts
│   ├── components/
│   │   ├── BudgetCharts.svelte
│   │   ├── BudgetLimits.svelte
│   │   ├── CashFlowForecast.svelte
│   │   ├── CategoryField.svelte
│   │   ├── MobileNav.svelte
│   │   ├── NavIcon.svelte
│   │   ├── ReceiptField.svelte
│   │   ├── SavingsGoals.svelte
│   │   ├── SidebarNav.svelte
│   │   ├── SummaryCards.svelte
│   │   └── TransactionForm.svelte
│   ├── i18n.ts
│   ├── index.ts
│   ├── navigation.ts
│   ├── receipts.ts
│   ├── recurring.ts
│   └── server/
│       ├── auth-rate-limit.ts
│       ├── base-income.ts
│       ├── csv.ts
│       ├── import-dedupe.ts
│       ├── input-validation.ts
│       ├── receipts.ts
│       └── db/
│           ├── auth.ts
│           ├── index.ts
│           └── schema.ts
│
└── routes/
    ├── +error.svelte
    ├── +layout.server.ts
    ├── +layout.svelte
    ├── +page.server.ts
    ├── +page.svelte
    ├── layout.css
    ├── api/
    │   └── cron/
    │       └── base-income/
    │           └── +server.ts
    ├── import/
    │   ├── +page.server.ts
    │   └── +page.svelte
    ├── profile/
    │   ├── +page.server.ts
    │   └── +page.svelte
    ├── recurring/
    │   ├── +page.server.ts
    │   └── +page.svelte
    ├── reports/
    │   ├── +page.server.ts
    │   ├── +page.svelte
    │   └── export.csv/
    │       └── +server.ts
    ├── sign-in/
    │   ├── +page.server.ts
    │   └── +page.svelte
    ├── sign-up/
    │   ├── +page.server.ts
    │   └── +page.svelte
    ├── sign-out/
    │   └── +page.server.ts
    └── transactions/
        └── [id]/
            └── receipt/
                └── +server.ts
```

### Key Files

| File                                      | Description                                                                                                                                              |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks.server.ts`                     | Validates sessions, attaches authenticated users to `locals`, and applies the saved language/direction to server-rendered HTML.                          |
| `src/lib/server/db/auth.ts`               | Handles password hashing, session creation, validation, and rotation.                                                                                    |
| `src/lib/server/db/index.ts`              | Initializes the Neon PostgreSQL connection and Drizzle client.                                                                                           |
| `src/lib/server/db/schema.ts`             | Defines users, transactions, transaction receipts, base income postings, budgets, savings goals, recurring transactions, sessions, and auth rate limits. |
| `src/lib/server/auth-rate-limit.ts`       | Provides database-backed per-IP and per-IP/account authentication rate limits.                                                                           |
| `src/lib/server/input-validation.ts`      | Centralizes request-size limits, field length limits, and date/UUID validation.                                                                          |
| `src/lib/server/csv.ts`                   | Parses and normalizes imported CSV rows, including English/Arabic headers, date formats, and amount formats.                                             |
| `src/lib/server/import-dedupe.ts`         | Computes transaction fingerprints and splits imported rows into new and duplicate batches.                                                               |
| `src/routes/import/`                      | Provides the CSV upload page, dry-run preview, duplicate detection, and import result summary.                                                           |
| `src/routes/+page.server.ts`              | Loads dashboard data and handles transaction, receipt, budget, and savings goal actions.                                                                 |
| `src/routes/+page.svelte`                 | Renders the main financial dashboard.                                                                                                                    |
| `src/routes/recurring/`                   | Creates and manages recurring schedules, due confirmations, pause/resume, and deletion.                                                                  |
| `src/routes/reports/`                     | Loads and renders weekly, monthly, and yearly reports, plus UTF-8 CSV export.                                                                            |
| `src/lib/components/CategoryField.svelte` | Provides reusable and custom transaction category choices.                                                                                               |
| `src/lib/components/ReceiptField.svelte`  | Renders the receipt picker, browser-side preview, and remove control used by the add and edit forms.                                                     |
| `src/lib/receipts.ts`                     | Defines receipt limits and compresses large receipt images in the browser before upload.                                                                 |
| `src/lib/server/receipts.ts`              | Validates receipt signatures, sanitizes filenames, and encodes verified image bytes for storage.                                                         |
| `src/routes/transactions/[id]/receipt/`   | Streams a receipt image to its authenticated owner with private, no-store headers.                                                                       |
| `src/lib/contact-attachment.ts`           | Defines contact image limits, accepted MIME types, category-specific labels, chunk sizing, and generated filenames.                                      |
| `src/lib/server/image-content.ts`         | Validates contact image structure and signatures without trusting browser-declared MIME types.                                                           |
| `src/lib/server/contact-upload.ts`        | Stages chunked contact image uploads, loads sealed uploads, validates reassembled bytes, and cleans expired sessions.                                    |
| `src/routes/api/contact-upload/`          | Same-origin upload-start and chunk endpoints with bounded bodies and separate upload-start rate limiting.                                                |
| `src/lib/server/contact-validation.ts`    | Validates the contact form allowlist, honeypot, reply-email confirmation, and one optional direct or staged attachment.                                  |
| `src/lib/recurring.ts`                    | Computes recurring occurrence dates and projects upcoming cash flow from active schedules.                                                               |
| `src/lib/base-income.ts`                  | Computes the monthly base income posting date, including last-day clamping for short months.                                                             |
| `src/lib/server/base-income.ts`           | Posts base income once its payday has arrived, once per user and month, both for a single signed-in user and for every user from the daily job.          |
| `src/routes/api/cron/base-income/`        | Daily scheduled endpoint that posts base income for all users whose payday is today.                                                                     |
| `src/lib/i18n.ts`                         | Provides English/Arabic translations, locale-cookie helpers, and EGP currency formatting.                                                                |

## 🚀 Getting Started

### Use the Hosted App

Visit [qirshly.vercel.app](https://qirshly.vercel.app/) to use qirshly online.

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/)
- npm
- A [Neon](https://neon.com/) database or a Neon-compatible PostgreSQL HTTP endpoint (the app connects with `@neondatabase/serverless` over HTTP, not a direct TCP connection)

### 1. Clone the Repository

```bash
git clone https://github.com/abdalkreem15/qirshly.git
cd qirshly
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in the project root, set your database URL, and set `AUTH_SECRET` to a strong random value of at least 32 bytes. Generate one with `openssl rand -base64 32`. Set `CRON_SECRET` to another strong random value so only your scheduler can trigger the base-income and contact-notification endpoints.

```env
DATABASE_URL="postgresql://username:password@host/database"
AUTH_SECRET="paste-a-generated-secret-here"
CRON_SECRET="paste-another-generated-secret-here"
```

On Vercel, the included `vercel.json` schedules `GET /api/cron/base-income` once a day and `GET /api/cron/contact-notifications` once a day at 02:15 UTC, which works on the Hobby plan. Vercel sends your `CRON_SECRET` automatically as a bearer token. On other hosts, call the same endpoints from your own scheduler with an `Authorization: Bearer $CRON_SECRET` header, or schedule the contact notification endpoint hourly if your scheduler supports it. Leaving `CRON_SECRET` empty disables the endpoints outside development; the dashboard and reports still post base income when opened on or after the payday.

Contact email notifications are optional. The database inbox works without them. To enable notifications through [Resend](https://resend.com/), set all three values (never commit real credentials):

```env
RESEND_API_KEY="re_..."
CONTACT_EMAIL_FROM="qirshly <contact@your-verified-domain.example>"
CONTACT_EMAIL_TO="you@example.com"
```

`CONTACT_EMAIL_TO` accepts a comma-separated list of recipients. `CONTACT_EMAIL_FROM` must use a sender address/domain verified in Resend. If only some of the three variables are set, notifications stay disabled and the server logs a configuration warning; contact submissions continue to work. Notifications are attempted immediately when a message is submitted; a failure is recorded on the message and retried by the daily job or manually. When a message has a stored image, the email includes it as a Resend attachment with a generated filename; the provider request timeout is 30 seconds to accommodate larger uploads.

Signed-in operators whose account email matches `CONTACT_ADMIN_EMAILS` (or matches a `CONTACT_EMAIL_TO` recipient when `CONTACT_ADMIN_EMAILS` is unset) also see a **Retry notifications now** button on `/contact`. It retries up to 10 pending or failed notifications immediately without exposing the cron secret. Set `CONTACT_ADMIN_EMAILS` to a comma-separated allowlist if the operator's qirshly account email differs from the notification recipients.

Contact messages and their stored images are deleted automatically by the daily contact-notification cron after `CONTACT_MESSAGE_RETENTION_DAYS` days. The default is 7 days; set it to a whole number from 1 to 365 to keep messages longer, or leave it unset. Missing or invalid values fall back to 7 days. Pending or failed notifications for messages past the window are removed along with the message; messages with an active notification claim are skipped until the claim expires.

The developer CLI reuses `CRON_SECRET` to call the protected retry endpoint:

```bash
APP_URL="https://your-qirshly-deployment.example" npm run contact:notify -- --help
APP_URL="https://your-qirshly-deployment.example" npm run contact:notify -- --limit 20
APP_URL="https://your-qirshly-deployment.example" npm run contact:notify -- --message 00000000-0000-0000-0000-000000000000
```

`--limit` accepts 1–50 (default 10), and `--message` restricts the retry to one contact message UUID. In Resend, the sender domain must be verified before live email delivery can succeed. Notification emails include the message, subject category, and optional reply address; no IP address, account name, or password is included.

**Important:** Never commit your `.env` file or expose database credentials and session secrets in your repository.
If an earlier deployment ever used a built-in or otherwise exposed session secret, replace it immediately; doing so invalidates existing sessions.

### 4. Set Up the Database

For a new database, apply the current schema:

```bash
npm run db:push
```

For an existing database upgraded from integer IDs, back it up and run the data-preserving UUID migration before deploying this version:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0001_random_uuid_ids.sql
```

Export `DATABASE_URL` in your shell before running that command.

The migration replaces numeric IDs for users, transactions, savings goals, and budgets with random UUIDs while preserving their records and relationships. Session tokens and rate-limit keys are already opaque strings.

For an existing UUID-based database, apply the recurring-transactions schema migration before deploying:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0002_recurring_transactions.sql
```

Apply the security-hardening migration (money columns to `numeric(12,2)`, check constraints, lower-cased unique emails, and report indexes):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0003_security_hardening.sql
```

Back up the database before applying migrations. Do not rerun the UUID migration on a database that has already been upgraded. If the unique lower-case email index fails, resolve case-duplicate emails first.

Apply the case-insensitive uniqueness migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0004_case_insensitive_uniqueness.sql
```

This also repairs the lower-case email index from migration `0003` if a later `db:push` removed it. If either unique lower-case index fails, resolve names or emails that differ only by case first.

Apply the transaction-receipts migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0005_transaction_receipts.sql
```

This adds the `transaction_receipts` table, which stores optional receipt images separately from transaction rows so list and report queries stay lightweight.

Apply the base-income postings migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0006_base_income_postings.sql
```

This adds the `base_income_postings` ledger, which makes automatic monthly income idempotent so the scheduled job and an in-app visit can never post the same month twice.

Apply the per-user timezone migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0007_user_timezone.sql
```

This adds `users.timezone` (default `Africa/Cairo`). Each account's "today", base-income posting date, recurring due dates, and report periods follow its own timezone instead of the server's clock. Existing accounts default to `Africa/Cairo` until they choose another zone in their profile.

Apply the contact-messages migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0008_contact_messages.sql
```

This adds `contact_messages` and three database functions: an atomic submission function that enforces the IP and account rate limits before inserting, an atomic notification-claim function that leases work to one worker at a time, and a token-checked completion function. Apply this migration before deploying the contact page or the notification cron.

If your database already has the contact messages table, also lower the minimum message length to 5 characters:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0009_contact_message_min_length.sql
```

If your database previously applied the experimental reply-email verification migration, remove its table, column, and functions and restore the original submission and notification-claim functions:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0010_remove_contact_email_verification.sql
```

Apply the contact attachment and staged upload migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0011_contact_message_attachments.sql
```

This adds `contact_message_attachments` for private message images and temporary upload session/chunk tables, installs a separate per-IP upload-start rate limit, and replaces `submit_contact_message` with an atomic submission function that consumes a sealed staged upload, enforces both message rate limits, stores the message and optional image, and removes staged chunks in one transaction. Apply it before deploying the contact attachment UI and `/api/contact-upload` endpoint.

For a migration-based workflow, generate and apply migrations instead:

```bash
npm run db:generate
npm run db:migrate
```

### 5. Start the Development Server

```bash
npm run dev
```

To access the application, open:

```text
http://localhost:5173
```

## 📜 Available Scripts

| Command                  | Description                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`            | Starts the development server.                                                                                                 |
| `npm run build`          | Builds the application for production.                                                                                         |
| `npm run preview`        | Previews the production build locally.                                                                                         |
| `npm run prepare`        | Syncs SvelteKit-generated types and files.                                                                                     |
| `npm run check`          | Runs Svelte and TypeScript checks.                                                                                             |
| `npm run check:watch`    | Runs Svelte and TypeScript checks in watch mode.                                                                               |
| `npm run lint`           | Checks formatting and lint rules.                                                                                              |
| `npm run test`           | Runs unit tests for CSV, duplicates, dates, recurring forecasts, receipts, and base income dates.                              |
| `npm run format`         | Formats project files.                                                                                                         |
| `npm run db:push`        | Applies the schema directly to the database.                                                                                   |
| `npm run db:generate`    | Generates database migration files.                                                                                            |
| `npm run db:migrate`     | Applies generated database migrations.                                                                                         |
| `npm run db:studio`      | Opens Drizzle Studio.                                                                                                          |
| `npm run contact:notify` | Calls the protected contact-notification retry endpoint using `APP_URL` and `CRON_SECRET`; supports `--limit` and `--message`. |

## 🔒 Security & Data Privacy

qirshly is designed with user data privacy and isolation in mind:

- Passwords are hashed using `scrypt` rather than stored in plain text.
- Authentication sessions use random opaque tokens stored as hashes in PostgreSQL. Tokens rotate silently on the first request after five days and expire seven days after creation or rotation; signing out immediately revokes the current session.
- Deleting an account requires the current password and removes the `users` row in one statement. Every user-owned table declares `ON DELETE CASCADE`, so transactions, receipts, budgets, savings goals, recurring schedules, base-income postings, and sessions are removed with it; `hooks.server.ts` revalidates the session and user on every request, so all existing sessions stop working immediately.
- Database backups and point-in-time recovery copies use the database provider's finite recovery window and are expired automatically at the end of it. Deleted account data may remain in those copies until the window passes, but backups are used only for disaster recovery and are never used to restore an individual deleted account. Manual dumps must be destroyed after the same window; set the provider window to the shortest value your plan supports.
- The server requires a strong `AUTH_SECRET` and does not use a built-in fallback.
- Session cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- Sign-in and sign-up are limited to 10 valid-form attempts per client IP per 15-minute window. Failed sign-in attempts are additionally throttled per account **and** client IP, so a single source cannot lock a legitimate account out for everyone. Shared counters are stored in PostgreSQL.
- Contact submissions are limited to 25 successful messages per client IP per hour and five per signed-in account per day. The generous IP limit supports multiple users sharing a router or carrier NAT. Rate-limit keys are HMACed, concurrent submissions are serialized with PostgreSQL advisory locks, and invalid or rate-limited requests consume no allowance. Raw IP addresses are not stored with contact messages.
- Reply email addresses are optional and only used as the reply-to target when the sender checks the **This is my email address** confirmation box. They are not verified against the address owner, and they are never used for marketing, authentication, or password recovery; the existing registration email flow remains unchanged.
- Contact forms accept only an explicit field allowlist, trim and validate input server-side, reject oversized bodies, duplicate or unknown fields, multiple attachments, and client-supplied user IDs, and derive the account link exclusively from the server session. A concealed honeypot is submitted normally but hidden from keyboard and assistive-technology users. One optional image is accepted only under the attachment field.
- Contact images are limited to 5 MiB and JPEG, PNG, WebP, or GIF. The server validates the real file structure and MIME consistency rather than trusting the browser filename, content type, or declared size, generates the stored filename from the message UUID and detected format, and stores the base64 bytes privately in `contact_message_attachments`. There is no public URL or HTTP retrieval route; images are loaded only for the stored notification after its claim.
- Chunked contact uploads use short-lived staging sessions (30-minute expiry) with SHA-256-hashed random tokens, same-origin and custom-header checks, sequential non-duplicated chunks of at most 768 KiB, and a separate HMACed per-IP start limit. Expired or abandoned staging rows are cleaned opportunistically and by the notification cron. Submission atomically consumes a sealed upload, enforces the message rate limits, inserts the message and attachment, and deletes staged chunks; invalid or expired uploads consume no message allowance.
- Contact messages and their attachments are retained if notification delivery fails and remain associated if the submitting account is later deleted: deleting the account clears `contact_messages.user_id` rather than deleting the message or image. The daily notification cron deletes messages and their images after `CONTACT_MESSAGE_RETENTION_DAYS` days (default 7, configurable from 1 to 365), skipping only rows with an active notification claim; pending or failed notifications older than the window are removed too. Notifications are attempted only for messages with a matching claim, load any stored image after claiming, and use atomic leases, completion tokens, and Resend idempotency keys. Only a successful provider response with a message ID marks a notification `sent`; a failure stays `failed` and retryable, and provider acceptance does not guarantee inbox delivery.
- Apply the schema with `npm run db:push` before deploying session storage changes; existing stateless session cookies will require users to sign in again.
- Rate limiting relies on the production adapter providing a trustworthy client IP address.
- Form submissions are limited to 64 KiB. Contact forms allow one optional image up to 5 MiB within a bounded multipart request; JavaScript uploads split the file into requests below 768 KiB, while direct non-JavaScript uploads remain subject to the hosting platform's request-body limit (about 4 MB on Vercel Hobby). CSV imports are capped at 2 MiB and 5,000 rows. Server-side validation caps names, email addresses, passwords, transaction/category/goal names, and financial amounts; passwords must be 8–1024 characters and include at least one letter and one number.
- Responses set `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS in production, and a SvelteKit nonce-based Content Security Policy.
- Authenticated responses are sent with `Cache-Control: private, no-store` so financial data is not retained by shared caches or browser history.
- Per-user quotas cap transactions (10,000), savings goals (200), budgets (200), and recurring schedules (200). CSV export is capped at 50,000 rows.
- Receipt images are limited to 1 MiB each and 50 MiB per account, validated by their file signature rather than the uploaded MIME type, stored in PostgreSQL, and served only through an authenticated owner-scoped route with `Cache-Control: private, no-store`.
- Contact attachment, staged upload, and chunk tables are added by `drizzle/0011_contact_message_attachments.sql`; the migration also replaces the atomic contact-submission database function so message storage, attachment storage, staged-upload consumption, and message rate-limit updates commit or roll back together.
- Security-hardening migration `drizzle/0003_security_hardening.sql` stores money as `numeric(12,2)`, adds check constraints and report indexes, and lower-cases emails with a unique index. Migration `drizzle/0004_case_insensitive_uniqueness.sql` enforces case-insensitive name and email uniqueness (and restores the lower-case email index if it was dropped).
- A gitleaks pre-commit hook (`.pre-commit-config.yaml`) and CI workflow (`.github/workflows/security.yml`) scan for committed secrets. Enable **Secret scanning** and **Push protection** in the GitHub repository settings as well.
- The same CI workflow runs a full `npm audit` on every push and weekly; dependency advisories are patched or pinned before release. Security reports are handled according to [`SECURITY.md`](./SECURITY.md).

If a secret was ever committed, rotate it first: history rewriting is cleanup, not remediation. `scripts/rewrite-history.sh` prepares a local mirror with `git-filter-repo --replace-text`; it never pushes. Review the rewritten mirror before force-pushing, and only do so with explicit confirmation and a backup.

- Savings goals cannot start above their target, contributions cannot exceed the remaining target, and withdrawals cannot exceed the amount already saved. Only fully completed goals can be removed from the dashboard, and both withdrawing and removing require confirmation.
- Financial records are scoped to their respective authenticated users.
- Entity IDs use random UUIDs instead of sequential numbers; authorization still relies on server-side user scoping.
- Database operations are performed server-side.

## 📄 License

This project is licensed under the GNU General Public License v3.0 only. See [LICENSE](./LICENSE) for the full terms.
