# 💸 qirshly — Personal Finance Tracker

**qirshly** is a personal finance and budget tracking web application built with SvelteKit, TypeScript, and PostgreSQL. It helps users take control of their finances by tracking income and expenses, visualizing spending habits, managing savings goals, and configuring monthly income and payday settings.

## ✨ Features

### 🔐 Authentication & Security

- User registration and sign-in with secure password hashing using `scrypt`.
- HMAC-signed, `HttpOnly` session cookies.
- Server-side session validation.
- Strict per-user data isolation to ensure users can only access their own financial data.

### 💰 Income & Expense Tracking

- Record and categorize income and expenses.
- View total income, expenses, and net balance.
- Review transaction history.
- Delete existing transactions.

### 📊 Budget Visualization

- Interactive charts powered by Chart.js.
- Visual breakdown of expenses by category.
- Compare income and expenses to understand spending patterns.

### 🎯 Savings Goals

- Create personalized savings goals with target amounts.
- Make incremental contributions toward savings goals.
- Track saved amounts and completion progress.

### ⚙️ Profile & Payday Settings

- Update display name and email address.
- Set a recurring monthly base income.
- Configure a monthly payday (1–31).
- Manage personal financial preferences.

### 🌐 Localization & Currency

- Switch between English and Arabic, with right-to-left layout for Arabic.
- Display financial amounts in Egyptian pounds (EGP).

## 🛠️ Tech Stack

| Technology                                                | Purpose                                          |
| --------------------------------------------------------- | ------------------------------------------------ |
| [SvelteKit](https://svelte.dev/docs/kit)                  | Full-stack application framework                 |
| [Svelte 5](https://svelte.dev/)                           | Reactive user interface                          |
| [TypeScript](https://www.typescriptlang.org/)             | Type safety                                      |
| [Tailwind CSS](https://tailwindcss.com/)                  | Styling and responsive design                    |
| [PostgreSQL](https://www.postgresql.org/)                 | Relational database                              |
| [Neon](https://neon.com/)                                 | Serverless PostgreSQL hosting                    |
| [Drizzle ORM](https://orm.drizzle.team/)                  | Type-safe database queries and schema management |
| [Drizzle Kit](https://orm.drizzle.team/docs/kit-overview) | Database migrations                              |
| [Chart.js](https://www.chartjs.org/)                      | Interactive financial charts                     |

## 📁 Project Structure

```text
src/
├── hooks.server.ts
│
├── lib/
│   ├── components/
│   │   ├── BudgetCharts.svelte
│   │   ├── SavingsGoals.svelte
│   │   ├── SummaryCards.svelte
│   │   └── TransactionForm.svelte
│   │
│   └── server/
│       └── db/
│           ├── auth.ts
│           ├── index.ts
│           └── schema.ts
│
└── routes/
    ├── +page.server.ts
    ├── +page.svelte
    ├── profile/
    ├── sign-in/
    ├── sign-up/
    └── sign-out/
```

### Key Files

| File              | Description                                                             |
| ----------------- | ----------------------------------------------------------------------- |
| `hooks.server.ts` | Validates sessions and attaches authenticated users to `locals`.        |
| `db/auth.ts`      | Handles password hashing and session cookie signing and verification.   |
| `db/index.ts`     | Initializes the Neon PostgreSQL connection and Drizzle client.          |
| `db/schema.ts`    | Defines the database schema for users, transactions, and savings goals. |
| `+page.server.ts` | Loads dashboard data and handles transaction and savings goal actions.  |
| `+page.svelte`    | Renders the main financial dashboard.                                   |

## 🚀 Getting Started

### Use the Hosted App

Visit [qirshly.vercel.app](https://qirshly.vercel.app/) to use qirshly online.

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/)
- npm
- A PostgreSQL database (or a [Neon](https://neon.com/) database)

### 1. Clone the Repository

```bash
git clone <repository-url>
cd qirshly
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root and configure the required environment variables.

```env
DATABASE_URL=your_database_connection_string
```

Add any other environment variables required by your authentication implementation.

**Important:** Never commit your `.env` file or expose database credentials and session secrets in your repository.

### 4. Set Up the Database

Generate and apply database migrations using Drizzle Kit:

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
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

| Command           | Description                            |
| ----------------- | -------------------------------------- |
| `npm run dev`     | Starts the development server.         |
| `npm run build`   | Builds the application for production. |
| `npm run preview` | Previews the production build locally. |
| `npm run check`   | Runs Svelte and TypeScript checks.     |

_Make sure these scripts are defined in your `package.json`._

## 🔒 Security & Data Privacy

qirshly is designed with user data privacy and isolation in mind:

- Passwords are hashed using `scrypt` rather than stored in plain text.
- Authentication sessions are protected using HMAC signatures.
- Session cookies use the `HttpOnly` attribute.
- Financial records are scoped to their respective authenticated users.
- Database operations are performed server-side.

## 🗺️ Future Improvements

Potential features for future development:

- [x] Monthly and yearly financial reports.
- [x] Transaction editing.
- [ ] Custom transaction categories.
- [ ] Budget limits and spending alerts.
- [ ] Export financial data to CSV.
- [ ] Improved recurring transaction management.

## 📄 License

This project is open-source.
