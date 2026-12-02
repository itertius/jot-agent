# Security Policy

Please report vulnerabilities privately via GitHub's **Report a vulnerability** (Security → Advisories)
on this repository. Do not open public issues for security problems.

## Design notes

- No passwords: sign-in is GitHub/Google OAuth or passkeys (Better Auth).
- API keys are hashed at rest, scoped to one user, rate limited (120 req/min), and revocable.
- Every query is filtered by the authenticated user id.
- Slip images are stored in a **private** Vercel Blob store and served only to their owner.
- Remote image fetches are limited to an allowlist of HTTPS hosts (`SLIP_IMAGE_HOSTS`) to prevent SSRF.
- Cookie-authenticated mutating API calls must be same-origin.
- No secrets live in this repository; configuration is environment-only (see `.env.example`).
  CI runs gitleaks on every push.
