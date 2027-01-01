# Flows

## F1 – First visit and login
1. User opens the app → login screen with a short privacy notice and the access token form (with help on where to find the token).
2. The user pastes the access token. A `Bearer ` prefix is accepted and removed. The token is kept in memory only, and the field is cleared once it is accepted (FR-02).
3. App calls `users/current`, stores the `personId` as root, picks the UI language from `preferredLanguage` unless the user chose one, and opens V1.

Failure paths: an empty value shows "Please enter an access token."; a token that FamilySearch rejects (401) goes to F6; a network failure shows the error and keeps the user on the login screen.

## F2 – Build and show V1
1. The first batch of generations loads automatically (proposed: 4).
2. `treeBuilder.build(root, "V1", { generations })` → generation-by-generation fetches (see algorithm in module design).
3. UI renders every emitted `ViewTree`; pending nodes show skeleton cards. The toolbar shows the progress ("Loading: N generations, M people", FR-12) and a **Pause** control.
4. The user can choose "next generation" or "load all remaining" (unlimited depth); loading ends by itself when no more parents are known.

## F3 – Switch to V2 / V3, and choose a family
1. User selects V2 → builder reuses cached V1 data, adds children of every couple from already-loaded responses (no calls for names).
2. User selects V3 → builder queues details for each child (C requests), adds partners and their children as they arrive.
3. Switching back to V1 does not discard cache.
4. **Spouse families (OQ-25):** a person with several spouse families shows the crossed-arrows button on the top-right of the card; each press shows the next family, from the data already loaded.
5. **Parent families (FR-19):** a person with several parent families shows the parents button on the top-left of the card, in every view. Once the tree is ready, the parents of every parent family are loaded in advance, one request each, from the cache when known (D2). The requests go out in **chunks of 50** (R-09): the next chunk starts when the previous one is done, so a large tree does not overload FamilySearch. Each press shows the next parent family, drawn from what is loaded; the other families stay in the cache, and their cards are removed when the choice goes back. A parent that fails keeps its light card (FR-33). While the parents load, the button is disabled. A family with no parents on record is shown with the message "No parents are recorded for this family." (D4).

## F4 – Expand a card
Light node → request full details if not cached → show dates, places, marriages, link to familysearch.org.

## F5 – Throttling
Queue receives 429/503 → read `Retry-After` → pause **all** queued requests for that period (throttling is per user, not per request) → resume. Show "FamilySearch asked us to wait N s".

## F6 – Token expiry / logout
- 401 → mark session expired → login screen with the token form and the message that the session ended; keep `rootId`, `view` and loaded generations in memory → after a new token is accepted, resume.
- Logout → clear the token, cache and view state from memory; return to the login screen.

## F7 – Cancel
Changing view/root, or pressing **Pause**, aborts in-flight requests (`AbortController`) and drops queued tasks; results of cancelled tasks are discarded. What is already loaded stays visible, and "load next generation" resumes.

## Removed flows
- **Relay connection** (the FamilySearch tab marked with a bookmarklet, FR-34) was removed with the relay. The sign-in with Google (FR-01) was removed with it, so there is no redirect flow.

## Open points
- Token lifetime: observe in use how long an accepted token lasts before the 401 of F6.
- The parents button in V2 and V3, and the long-name check, are open in the browser (TC-110, TC-111).
- The size of the chunks (50) is a first value: check the request count and the time on a real tree before changing it.
