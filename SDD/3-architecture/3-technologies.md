* Typescript + React

---
## Choices (as implemented)

| Concern | Choice | Notes |
|---------|--------|-------|
| Build / dev server | Vite | Create React App is deprecated |
| Language | TypeScript with `strict` | – |
| Routing | `react-router` with `HashRouter` (ADR-06) | – |
| Server-state, cache, retries | Own request queue and person cache (`src/api/requestQueue.ts`, `src/state/`) | TanStack Query was not used; the queue honours `Retry-After` (ADR-05, FR-09) |
| UI state | React state and small stores (`viewStore`, `tokenStore`, `themeStore`) | Zustand was not used |
| Tree layout | Own layout in `src/tree/familyLayout.ts`; cards are HTML positioned over an SVG layer for the links | `d3-hierarchy` was not used |
| Graph page (2D, in `master`) | `force-graph` (MIT), free layout with a collision force | The 3D version (`3d-force-graph` 1.76.3 with `three-spritetext` 1.10.0) is in `feature/graph-3d` and is not merged yet |
| Sign-in | The user provides a FamilySearch access token; kept in memory (`src/auth/tokenStore.ts`) | No Google sign-in, no relay, no OAuth, no PKCE library (FR-01, FR-02, FR-34, ADR-12) |
| Validation | Zod (runtime schema of API responses) | – |
| Styling | Plain CSS with theme variables (`src/ui/styles.css`) | CSS Modules and Tailwind were not used; the variables carry the contrast and focus tokens |
| i18n | Own JSON catalogs (`en`, `pt-BR`) and `Intl` for numbers (`src/i18n/`) | `react-i18next` and LinguiJS were not used (OQ-08, ADR-11) |
| PDF | Own minimal writer (`src/tree/pdf.ts`), no library | FR-22 |
| Unit / component tests | Vitest + React Testing Library | – |
| API mocking | MSW (Mock Service Worker) | – |
| End-to-end | Playwright with axe | Cypress was not used |
| Quality | ESLint, Prettier, `tsc --noEmit` | – |
| Supply chain | Dependabot, `npm audit` in CI | – |
| CI/CD | GitHub Actions + GitHub Pages (see [deploy](../7-operations/1-deploy.md)) | – |

## Pinned dependencies with a reason
Most versions are not pinned here; the lock file is the source of truth. The exceptions are the graph libraries, pinned exactly because they are loaded as a separate chunk and their APIs are used directly (see [force-graph view](4-design/7-force-graph-view.md), section 7):
- `force-graph` 1.51.4 (2D, `master`);
- `3d-force-graph` 1.76.3 and `three-spritetext` 1.10.0 (3D, `feature/graph-3d`).

The pins are to be confirmed on npm before the lock file is regenerated (checklist, section 2).
