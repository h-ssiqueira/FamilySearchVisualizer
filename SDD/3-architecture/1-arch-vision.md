# Architecture vision

## 1. Style
A **client-only single-page application** (SPA) delivered as static files from GitHub Pages. The browser talks directly to FamilySearch (the API, with the access token the user provides). There is no server we operate.

## 2. Principles
1. **Read-only and stateless**: the source of truth is always FamilySearch.
2. **Lazy by default**: fetch only what the current view needs; hydrate details on demand.
3. **One door to the outside**: every FamilySearch call passes through a single API client (auth header, throttling, retry, validation, mapping).
4. **Pure domain core**: tree building and layout have no React or network dependency, so they are unit-testable.
5. **Privacy by default**: no telemetry, no persistence of family data beyond the tab session.

## 3. Layers
```
UI (React components, views V1/V2/V3, graph page)
   ↓
View models & layout (tree building, positions, graph data)
   ↓
Domain (Person, Couple, Event, Place + rules)
   ↓
Data access (FamilySearch client, cache, throttling)   Auth (access token, in memory)
```
Dependencies point downward only. Details in [module design](../4-design/2-module-design.md).

## 4. Architecture decisions
| ID | Decision | Status | Rationale / consequences |
|----|----------|--------|--------------------------|
| ADR-01 | Pure client-side SPA on GitHub Pages | Decided | Zero hosting cost; but no secret storage, no CORS proxy, no server-side headers. |
| ADR-02 | Authentication: the user provides a FamilySearch access token; the app sends it as `Authorization: Bearer` to the two endpoints (FR-02) | Decided | Replaces the earlier designs: the Google sign-in and the relay (ADR-12) were removed, so no redirect and no bookmarklet are involved. The token is the only credential. Whether `www.familysearch.org` accepts calls from `github.io` (CORS) is still to be checked (R-02). |
| ADR-03 | Google as the sign-in method behind FamilySearch's identity service | **Removed** (with the Google sign-in, FR-01) | A Google credential could not authorize FamilySearch API calls in any case; only the FamilySearch token can. |
| ADR-04 | Two node weights: *light* (id, name, gender from a relative's response) and *full* (details response) | Proposed | Lets V2 render with no extra calls and bounds V3 cost. |
| ADR-05 | Request pipeline with bounded concurrency, `Retry-After` handling and in-memory cache | Proposed | FamilySearch throttles per user by processing time. |
| ADR-06 | Hash-based routing (`/#/...`) | Proposed | GitHub Pages has no SPA fallback; deep links/refresh keep working. |
| ADR-07 | The token is kept in memory only; nothing sensitive in `localStorage` or `sessionStorage` | Proposed | The token is the account's whole session: limits exposure on XSS; the user enters it again after closing the tab. |
| ADR-08 | Runtime validation (schema) of every API response | Proposed | Detects API drift; important because one endpoint appears internal (R-01). |
| ADR-09 | Unlimited ancestor depth via incremental, cancellable, generation-by-generation loading | Decided (unlimited) / Proposed (mechanics) | Never block the UI; user controls how far to go; needs virtualized rendering and a visible progress/pause control. |
| ADR-10 | Use the documented FamilySearch endpoints (`ancestry`, `descendancy`) instead of the internal `tree-data/v8` endpoint | **Not adopted** (author's decision, OQ-06) | The app uses the endpoints exactly as in `examples.md`. The documented API remains a fallback if the internal endpoint changes or cannot be called from the browser; its larger multi-generation responses would also cut the request count. |
| ADR-11 | Internationalization: English and Brazilian Portuguese, extensible | Decided (OQ-08) | One JSON catalog per locale (`en`, `pt-BR`), `en` as fallback; adding a language means adding a file. Locale picked from the user's choice, then `preferredLanguage` / browser language. `Accept-Language` sent to FamilySearch follows the UI locale. |
| ADR-12 | Sign in with the access token only: the relay (FR-34) and the Google sign-in (FR-01) are removed | Decided (author) | The relay depended on the FamilySearch session of a tab and on a bookmarklet the user had to run, and it could not be made to work reliably. The token form is the single path. Consequence: the user obtains the token from the browser's developer tools (help on the login screen); an expired token gives a 401 and asks for a new one (F6). |

## 5. Risks
| ID | Risk | Impact | Mitigation |
|----|------|--------|------------|
| R-01 | The endpoints from `examples.md` are the website's internal API (`service/tree/tree-data/v8/...`): they may change or stop working without notice. | High (accepted, OQ-06) | Isolate all endpoints behind the API client; schema validation and contract tests (ADR-08); documented API (ADR-10) kept as fallback. |
| R-02 | The samples are same-origin calls of the website. From `github.io` the calls are cross-origin: the CORS headers of `www.familysearch.org` are unknown, and the website's cookies are not sent. The token the user provides is the only credential, so the question is CORS only. | High | Spike step 2 (section 6). If the browser cannot call the endpoints from `github.io`, the fallbacks are: run on a page that can make the calls, or a small proxy (which reverses ADR-01). |
| R-03 | Throttling (429) and slow loads on large trees, now that depth is unlimited. | Medium | Lazy loading, bounded concurrency, auto-load only a first batch, user-driven continuation, `Retry-After`, cancellation. |
| R-04 | ~~Developer key / registration~~ Dropped: out of scope (author's decision). | – | – |
| R-05 | Personal data of living people exposed via samples in the public repo. | High | Anonymize fixtures (OQ-09). |
| R-06 | Pedigree collapse (same ancestor reached twice) breaks a strict binary tree. | Low | Node identity by person id; the second occurrence is drawn once and marked with the 🔄 symbol (TC-22). |
| R-07 | `examples.md` holds live credentials and personal data in the repository. | High | Action A3: sign out everywhere, remove from the branch and from history, replace with a redacted sample. |
| R-08 | The user must get the token by hand, which is error-prone. | Medium | Help text on the login screen; the token form accepts the value with or without the `Bearer ` prefix; a rejected token is reported at once (401). |

## 6. Suggested spike (before further work on the request path)
1. From a bare page on `github.io` (and on `localhost`), call the two endpoints of `examples.md` with a token the user provides. Check the CORS preflight (`OPTIONS`), status codes and response shape against [API findings](../4-design/6-api-findings.md) (R-02).
2. Measure payload size, latency per person and throttling behaviour (429/503) on a tree with a few generations.

The previous first step (what the login redirect returns to a page on `github.io`) was removed with the Google sign-in (ADR-12).
