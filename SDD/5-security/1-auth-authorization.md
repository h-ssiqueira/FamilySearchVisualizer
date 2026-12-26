# Authentication and authorization

## 1. Overview
The user signs in with a FamilySearch **access token** that they provide (FR-02). The app has no Google client, no sign-in button and no OAuth flow. The sign-in with Google (FR-01) and the relay (a FamilySearch tab marked with a bookmarklet, FR-34) were removed by decision; the token is the only way in.

## 2. Login flow
1. The login screen shows the token form, with a short explanation and a help section on where to find the token.
2. The user pastes the token. A `Bearer ` prefix is accepted and removed.
3. The token is kept in memory. The app calls `users/current` and the person endpoints with `Authorization: Bearer`.
4. A `401` from FamilySearch ends the session: the app shows the login screen with the message that the session ended, and keeps the view the user had open (FR-04).

## 3. What was established
- Logging in on familysearch.org creates a session on that site, and the app cannot read that session. This was the reason the relay was built, and the removal of the relay follows from it.
- Whether `www.familysearch.org` accepts calls from `github.io` directly (CORS) is **not yet verified**. This is the spike A2 in the [SDD index](../README.md).

## 4. Token handling
| Item | Storage | Lifetime |
|------|---------|----------|
| Pasted access token | JS memory only (ADR-07) | Tab session |
| Family data cache | JS memory | Tab session; wiped on sign-out |
| UI language and theme choice | `localStorage` (not sensitive) | Persistent |

- The token is the whole session of the user's account: never put it in a URL, a log, an error message or browser storage, and send it only to `www.familysearch.org`.
- The field is cleared once the token is accepted.
- URL scrubbing (`scrubUrl`) removes any token-like parameter that arrives in the address before the router starts (TC-08).

## 5. Authorization model
- Single role: the signed-in FamilySearch user. The app is read-only; FamilySearch decides which persons are visible (restricted persons return 403 or 404 and are shown as "no data").
- Only `GET` requests, only to the endpoints of the allow-list (NFR-11, TC-60).
- Sign-out clears memory and the cache. It does not end the FamilySearch session; that is done on familysearch.org.

## 6. Open points
- Token lifetime: a token that has expired gives a `401`, which asks the user for a new token (FR-04).
- CORS from `github.io` to `www.familysearch.org`: spike A2, to be run before any change to the request path.

## 7. Removed (decision)
- **FR-01** (sign-in with Google) and **FR-34** (relay): see `SDD/2-requirements/1-functional.md`.
- **Test cases:** TC-01, TC-02, TC-05 and TC-48 to TC-52b, recorded in `SDD/6-tests/6-login-token-only.md`. The token cases TC-03, TC-04, TC-06, TC-07, TC-08 and TC-106 remain.
- **Code:** `relay/fsv-relay.js` and `src/relay/` were deleted; the login screen no longer has the Google button or the bookmarklet.
