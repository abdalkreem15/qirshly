# Security Policy

## Supported Versions

qirshly is a continuously deployed web application. Security fixes are applied to
the latest `main` branch and to the production deployment at
<https://qirshly.vercel.app/>. Older commits and preview deployments are not
supported.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security problems.

Report vulnerabilities privately through GitHub's private vulnerability
reporting:

1. Open <https://github.com/abdalkreem15/qirshly/security/advisories/new>.
2. Describe the issue and its potential impact.
3. Include reproduction steps, affected URLs or commits, and any proof-of-concept
   code or screenshots.

If you cannot use GitHub, contact the maintainer through the GitHub profile at
<https://github.com/abdalkreem15> and ask for a private channel. Do not include
secrets, personal data, or exploitable details in a public message.

## What to Include

- A clear description of the vulnerability and the affected component.
- Steps to reproduce, including the URL, relevant requests or responses, and any
  required account role.
- The potential impact and any preconditions.
- Whether the issue affects the hosted app, the source code, or both.
- Any suggested fix (optional).

## Response Process

- We aim to acknowledge reports within 7 days.
- We will investigate, keep you updated on remediation, and coordinate
  disclosure.
- Please give us reasonable time to fix the issue before publishing details.
- We will credit reporters in the advisory unless you prefer to stay anonymous.

## Scope

In scope:

- Authentication, session management, authorization, and data isolation.
- Injection, XSS, CSRF, SSRF, and request-validation issues.
- Exposure of secrets, credentials, or personal financial data.
- Rate-limiting, denial-of-service, and business-logic flaws in the hosted app.
- Vulnerabilities in the application code or its deployment configuration.

Out of scope:

- Findings that require physical access to a user's device.
- Social engineering, spam, or phishing.
- Reports against third-party services such as Vercel or Neon; report those to
  the provider.
- Automated scanner output without a demonstrated impact.
- Missing security headers on non-production or preview deployments, unless the
  issue is exploitable.

## Safe Harbor

We support good-faith security research. If you make a reasonable effort to avoid
privacy violations, data destruction, and service disruption, we will not pursue
legal action or report you to GitHub for researching this project. Do not access,
modify, or exfiltrate data that does not belong to you. If you encounter user
data, stop and report it immediately.

## Security Practices

- Passwords are hashed with `scrypt`; sessions use opaque, rotated, hashed
  tokens.
- Account deletion requires the current password, cascades through every owned
  financial and session table, and removes all sessions immediately. Contact
  messages and their private attachments are intentionally retained with their
  account link cleared so the developer's inbox is not erased. Database backups
  use a finite provider recovery window and expire automatically; deleted data is
  never restored for individual accounts.
- Authentication is rate-limited per client IP and per IP/account.
- Contact messages are rate-limited per IP and account. Optional contact image
  uploads are validated server-side for real JPEG/PNG/WebP/GIF structure, format
  limits (5 MiB), and MIME consistency, stored privately in PostgreSQL with
  server-generated filenames, and have no public retrieval route. Chunked upload
  staging uses hashed single-use expiring tokens, same-origin checks, bounded
  chunks, and a separate HMACed upload-start rate limit; expired staging rows are
  cleaned automatically. Notification failures preserve the stored image and
  remain retryable, and deleting an account unlinks but does not delete contact
  messages or their attachments.
- Production responses include a strict Content Security Policy and other
  security headers.
- Authenticated responses use `Cache-Control: private, no-store`.
- Secrets are kept out of the repository; gitleaks and GitHub secret
  scanning/push protection are enabled.
- Dependencies are audited in CI on every push and weekly.

## Dependency Audits

The CI workflow runs a full `npm audit` on every push and on a weekly schedule,
and the repository currently reports no known vulnerabilities. When an upstream
development tool ships a vulnerable transitive build dependency, the patched
version is pinned through `package.json` overrides and the audit is re-run.
