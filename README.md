# Bling

A personal finance and budget tracking web application built with SvelteKit, TypeScript, Drizzle ORM, and PostgreSQL. Bling helps users track income and expenses, visualize spending habits, set a recurring monthly base income, and monitor progress toward savings goals.

## Features

- **User Authentication:** Sign up and sign in with password hashing (`scrypt`) and HMAC-signed `HttpOnly` session cookies.
- **Per-User Data Isolation:** All transactions, savings goals, and profile settings are scoped strictly to the signed-in user.
- **Income & Expense Tracking:** Record categorized income and expense transactions, view net balance summaries, and delete entries.
- **Interactive Budget Charts:** Visualize expense distribution by category and compare total income against expenses using Chart.js.
- **Savings Goals:** Create savings targets, contribute funds incrementally, and track completion progress.
- **Profile & Payday Settings:** Configure and update display name, email, monthly base income, and monthly payday (`1–31`).

## Tech Stack

- **Framework:** SvelteKit (Svelte 5) & TypeScript
- **Database:** PostgreSQL (Neon)
- **ORM:** Drizzle ORM (`drizzle-kit` for schema migrations)
- **Styling:** Tailwind CSS
- **Charts:** Chart.js

## Project Structure

```text
src/
├── hooks.server.ts                 # Session validation and user attachment to locals
├── lib/
│   ├── components/
│   │   ├── BudgetCharts.svelte     # Category breakdown & income vs. expense charts
│   │   ├── SavingsGoals.svelte     # Savings goal creation and progress tracking
│   │   ├── SummaryCards.svelte     # Total income, expenses, balance, and savings cards
│   │   └── TransactionForm.svelte  # Form for adding income/expense transactions
│   └── server/
│       └── db/
│           ├── auth.ts             # Password hashing & signed cookie helpers
│           ├── index.ts            # Neon Drizzle client initialization
│           └── schema.ts           # PostgreSQL tables (users, transactions, savings_goals)
└── routes/
    ├── +page.server.ts             # Dashboard data loading & transaction/goal actions
    ├── +page.svelte                # Main budget dashboard UI
    ├── profile/                    # User profile, base income, and payday settings
    ├── sign-in/                    # User sign-in page and action
    ├── sign-up/                    # Account registration page and action
    └── sign-out/                   # Session logout action