# Glossary

| Term | Meaning |
|------|---------|
| ADR | Architecture Decision Record |
| Access token | The FamilySearch token the user provides to sign in. The app keeps it in memory and sends it as `Authorization: Bearer` to the two endpoints (FR-02). The whole session of the user's account: never stored or logged |
| Ahnen number | Ahnentafel number: position of an ancestor in a pedigree (1 = root; father = 2n, mother = 2n+1); returned by the ancestry query |
| Ancestry / Descendancy query | Documented FamilySearch endpoints returning a pedigree up or down for a number of generations (ADR-10, not adopted) |
| ARK | FamilySearch persistent URL form for resources; not to be used as permanent id |
| Binary tree (here) | Layout where each person has at most two parents (left/right); not a search tree |
| Bearer | The `Authorization` scheme used for the access token (`Authorization: Bearer <token>`) |
| Couple | Two persons linked as parents of children and/or as spouses; also holds the marriage event |
| Cartão indisponível (unavailable card) | The card shown in place of a parent or spouse with no data (restricted or not found), FR-38 |
| d'Aboville number | Position of a descendant in a descendancy (spouses get a `-S#` suffix) |
| Direct line | The user's ancestors: parents, grandparents, etc. (view V1) |
| Families button | The button with two crossed arrows on a card of a person with several spouse families; each press shows the next family (FR-19, OQ-25) |
| Force graph | The second page: people and relations drawn as a 2D network with the `force-graph` library (FR-40 to FR-45) |
| Full person | Person loaded from their own details endpoint (dates, places, relatives) |
| GEDCOM X | Genealogical data model/format family used by FamilySearch; `formalText` dates follow its date notation |
| Light person / PersonRef | Id, name and gender of a relative as embedded in another person's response |
| Pause | Stops the loading and keeps what is loaded; "load next generation" resumes it (FR-12) |
| Pedigree collapse | Same ancestor appears more than once in a tree (e.g. cousins marrying); the second occurrence is marked with the 🔄 symbol (TC-22) |
| PersonId | FamilySearch person identifier, e.g. `GJ8L-919` |
| Relay (removed) | The earlier way to read the tree through a FamilySearch tab marked with a bookmarklet (FR-34). Removed by decision (ADR-12); kept here only so that old notes make sense |
| Retry-After | HTTP header telling how many seconds to wait after 429/503 |
| SPA | Single-page application |
| Throttling | FamilySearch per-user rate limiting based on processing time; signaled by 429 |
| Unexpected response | The card shown when a person's data comes back in a shape the app does not expect (FR-36, TC-15) |
| V1 / V2 / V3 | The three tree views defined in the objective |
