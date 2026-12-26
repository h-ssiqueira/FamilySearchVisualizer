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
| ADR-04 | Two node weights: *light* (id, name, gender from a relative's response) and *full* (details response) | Implemented | The types `PersonRef` (light) and `Person` (full). Lets V2 render with no extra calls and bounds V3 cost. |
| ADR-05 | Request pipeline with bounded concurrency, `Retry-After` handling and in-memory cache | Implemented | `src/api/requestQueue.ts` and `src/state/`. FamilySearch throttles per user by processing time. |
| ADR-06 | Hash-based routing (`/#/...`) | Implemented | `HashRouter`; GitHub Pages has no SPA fallback, so deep links and refresh keep working. |
| ADR-07 | The token is kept in memory only; nothing sensitive in `localStorage` or `sessionStorage` | Implemented | `src/auth/tokenStore.ts`. Only the language and the theme choice are stored, and neither is sensitive. |
| ADR-08 | Runtime validation (schema) of every API response | Implemented | Zod schemas in `src/api/mappers`; detects API drift, which matters because one endpoint appears internal (R-01). |
| ADR-09 | Unlimited ancestor depth via incremental, cancellable, generation-by-generation loading | Decided (unlimited); Implemented (mechanics) | Never block the UI; the user controls how far to go; progress and pause are visible (FR-12). |
| ADR-10 | Use the documented FamilySearch endpoints (`ancestry`, `descendancy`) instead of the internal `tree-data/v8` endpoint | **Not adopted** (author's decision, OQ-06) | The app uses the endpoints exactly as in `examples.md`. The documented API remains a fallback if the internal endpoint changes or cannot be called from the browser; its larger multi-generation responses would also cut the request count. |
| ADR-11 | Internationalization: English and Brazilian Portuguese, extensible | Decided (OQ-08) | One JSON catalog per locale (`en`, `pt-BR`), `en` as fallback; adding a language means adding a file. Locale picked from the user's choice, then `preferredLanguage` / browser language. `Accept-Language` sent to FamilySearch follows the UI locale. |
| ADR-12 | Sign in with the access token only: the relay (FR-34) and the Google sign-in (FR-01) are removed | Decided (author) | The relay depended on the FamilySearch session of a tab and on a bookmarklet the user had to run, and it could not be made to work reliably. The token form is the single path. Consequence: the user obtains the token from the browser's developer tools (help on the login screen); an expired token gives a 401 and asks for a new one (F6). |
| ADR-13 | The graph page uses a canvas library, loaded as a separate chunk: `force-graph` (2D) in `master`; `3d-force-graph` with `three-spritetext` (3D) in `feature/graph-3d`, pinned | Decided (OQ-29, OQ-31); 3D pending merge | A free force layout over the same data as the tree (FR-40 to FR-45). The chunk keeps the tree page light. The 3D version is larger (about 1.5 MB, `three.js`); the warning limit is a pending decision (OQ-34). |
| ADR-14 | Flexible card width, 250 to 360 px, estimated from the text | Decided (OQ-22) | The layout and the card use the same estimate, so they agree (FR-24). Text above 360 px is truncated with a tooltip. |
| ADR-15 | The families buttons: the spouse families button (top-right) and the parents button (top-left) show the other families of a person on the same card; the choice is kept per person | Decided (OQ-23, OQ-25, FR-19, D1 to D4 of the plan); implemented for spouse and parent families | One button per kind of family, each showing its position, in every view (D1). The parents of every parent family are loaded in advance, once the tree is ready, one request each (D2, changed by the author from loading on press). Only the family shown is drawn; the message is shown for a family with no parents on record (D4). Plan: `4-design/8-parent-families-button.md`. The extra requests on large trees are accepted and to be measured (P-2). |
| ADR-16 | No placeholders for unknown parents; a missing parent is shown by the unavailable card | Decided (FR-11 removed) | An empty slot looked like a person with no data; the unavailable card says so, and its branch ends there (FR-38). |
| ADR-17 | PNG and PDF exports without an external library; the PDF is written by a small writer in `src/tree/pdf.ts` | Decided (FR-22) | One page, one image, deflate-compressed; the PNG comes from the canvas. No extra dependency for the export. |
| ADR-18 | Copy diagnostics on the error screen: version, error class, language, browser and time; never a message, token, name, id, URL or response | Decided (monitoring, section 2); implemented | A user can report a failure without sending personal data; the console keeps the error class only. |
| ADR-19 | Telemetry: none | Decided (OQ-11) | No analytics, no error reporting service, no third-party scripts. The browser console is the only log, and it stays on the user's machine (NFR-05). |

## 5. Risks
| ID | Risk | Impact | Mitigation |
|----|------|--------|------------|
| R-01 | The endpoints from `examples.md` are the website's internal API (`service/tree/tree-data/v8/...`): they may change or stop working without notice. | High (accepted, OQ-06) | Isolate all endpoints behind the API client; schema validation and contract tests (ADR-08); documented API (ADR-10) kept as fallback. |
| R-02 | The samples are same-origin calls of the website. From `github.io` the calls are cross-origin: the CORS headers of `www.familysearch.org` are unknown, and the website's cookies are not sent. The token the user provides is the only credential, so the question is CORS only. | High | Spike step 1 (section 6). If the browser cannot call the endpoints from `github.io`, the fallbacks are: run on a page that can make the calls, or a small proxy (which reverses ADR-01). |
| R-03 | Throttling (429) and slow loads on large trees, now that depth is unlimited. | Medium | Lazy loading, bounded concurrency, auto-load only a first batch, user-driven continuation, `Retry-After`, cancellation. |
| R-04 | ~~Developer key / registration~~ Dropped: out of scope (author's decision). | – | – |
| R-05 | Personal data of living people exposed via samples in the public repo. | High | Anonymize fixtures (OQ-09). |
| R-06 | Pedigree collapse (same ancestor reached twice) breaks a strict binary tree. | Low | Node identity by person id; the second occurrence is drawn once and marked with the 🔄 symbol (TC-22). |
| R-07 | `examples.md` holds live credentials and personal data in the repository. | High | Action A3: sign out everywhere, remove from the branch and from history, replace with a redacted sample. |
| R-08 | The user must get the token by hand, which is error-prone. | Medium | Help text on the login screen; the token form accepts the value with or without the `Bearer ` prefix; a rejected token is reported at once (401). |
| R-09 | Preloading the parents of every parent family adds requests on large trees (ADR-15). | Medium | One request per parent, cached; measure on a real tree; the preload can be limited to the families shown if the measurement requires it. |

## 6. Suggested spike (before further work on the request path)
1. From a bare page on `github.io` (and on `localhost`), call the two endpoints of `examples.md` with a token the user provides. Check the CORS preflight (`OPTIONS`), status codes and response shape against [API findings](../4-design/6-api-findings.md) (R-02).
2. Measure payload size, latency per person and throttling behaviour (429/503) on a tree with a few generations.

The previous first step (what the login redirect returns to a page on `github.io`) was removed with the Google sign-in (ADR-12).
