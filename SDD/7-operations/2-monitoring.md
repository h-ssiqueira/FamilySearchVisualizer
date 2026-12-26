# Monitoring

There is no server, so there are no server logs or metrics. Monitoring focuses on **build health, site availability, dependencies and the external APIs**.

## 1. What to watch
| Area | Signal | How |
|------|--------|-----|
| Delivery | CI/CD success | GitHub Actions status, failure notifications by email/Slack |
| Availability | Site reachable, bundle loads | Scheduled GitHub Actions canary (HTTP 200 on the site, expected asset present) |
| Dependencies | Known vulnerabilities, outdated actions | Dependabot alerts, `npm audit` |
| FamilySearch API drift | Response shape changes, 4xx/5xx rise | Contract tests on fixtures (CI); periodic manual smoke test with a test account, since automated checks would need user credentials |
| Login | A FamilySearch access token is accepted and the tree loads (FR-02) | Manual smoke test with a real account after any change: paste a token on the login screen, check that the tree and the graph page open |
| Client errors | Unhandled exceptions, people that cannot be loaded | React error boundary with a friendly message and a copy of the diagnostics; the browser console lists each person that could not be loaded (FR-39); optional reporting only if OQ-11 allows (decided: zero telemetry) |

## 2. Client-side diagnostics (privacy-safe)
- Each person that cannot be loaded is written to the browser console: the person's **id**, the **name** when the parent entry gave it, and the **reason** (error class and message, for example `HttpError: Unexpected HTTP status 500`). This is the only place where ids and names are logged (FR-39). The console belongs to the user's own browser; nothing is sent anywhere.
- Never log tokens, response payloads, or place names. Log the error class, HTTP status and endpoint *pattern* (not the id) for anything else.
- Debug logs only in development.
- **Copy diagnostics (built):** the error screen has a "Copy diagnostics" button. It copies the app version, the error class, the language, the browser and the time (`src/ui/diagnostics.ts`). It never copies a message, a token, a name, an id, a URL or a response. The user can paste it into an issue.

## 3. Alerting and response
| Event | Response |
|-------|----------|
| Canary fails | Check Pages status; re-run deployment |
| Schema validation errors reported | Compare with the latest API response; update schemas/mappers; contract-test fixture added |
| Sustained 429 | Review concurrency/depth defaults |
| Security advisory | Dependabot PR, fast-track merge |
| Token rejected for many users (401) | Check whether FamilySearch changed the endpoints or the token format; the login screen already asks for a new token |

## 4. Service levels
Best effort. The app depends on GitHub Pages and FamilySearch availability; none is under our control.
