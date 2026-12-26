## 1. System overview (original, kept as history)
* Sequence diagram of system overview and integrations, as first drafted. It is kept for the record; the current flow is in section 2.
```
@startuml
Actor User
box Current project
participant FamilySearchViewer
end box

User -> FamilySearchViewer ++ : Access

FamilySearchViewer -> Google ++ : Oauth2 login
return Login successful

FamilySearchViewer -> Family_Search ++ : GET https://www.familysearch.org/platform/users/current
return 200 OK

return Information loaded

User -> FamilySearchViewer ++ : Choose a view option

loop Retrieve people data
    FamilySearchViewer -> Family_Search ++ : GET https://www.familysearch.org/service/tree/tree-data/v8/person/{personId}/details
    return 200 OK
end
FamilySearchViewer -> FamilySearchViewer : Process

return Display tree results
@enduml
```
> Note: this draft has the Google sign-in and no step where the app obtains a FamilySearch access token. Both were changed: the Google sign-in and the relay were removed (FR-01, FR-34, ADR-12), and the user provides the access token (section 2).

## 2. Authentication sequence (current: access token only, FR-02)
The user provides a FamilySearch access token. The app keeps it in memory and never talks to Google.
```
@startuml
actor User
participant "SPA (GitHub Pages)" as SPA
participant "FamilySearch API" as FSA

User -> SPA : open app; paste the access token (token form)
SPA -> SPA : keep the token in memory; clear the field
SPA -> FSA : GET platform/users/current (Authorization: Bearer token)
FSA --> SPA : 200 personId, displayName, preferredLanguage
SPA -> SPA : root = personId; open V1
note over SPA, FSA : CORS from github.io to www.familysearch.org not verified yet (R-02)
FSA --> SPA : 401 (token expired or rejected)
SPA --> User : login screen: session ended, paste a new token (F6)
@enduml
```

## 3. Progressive loading of a view (proposed)
```
@startuml
actor User
participant UI
participant TreeBuilder
participant Cache
participant "Request queue" as Q
participant "FamilySearch API" as FSA

User -> UI : choose view (V1/V2/V3); next generation / load all
UI -> TreeBuilder : build(rootId, view, options)
loop each generation / expansion step
  TreeBuilder -> Cache : get(personId)
  alt cache miss
    TreeBuilder -> Q : enqueue details(personId)
    Q -> FSA : GET person details (max N in flight)
    alt 429 / 503
      FSA --> Q : Retry-After
      Q -> Q : wait, retry
    end
    FSA --> Q : details
    Q -> Cache : put(person)
  end
  TreeBuilder --> UI : partial tree (render progressively)
end
@enduml
```

## 4. Component diagram (current)
```
@startuml
package "Browser SPA" {
  [UI / Views] --> [View models & layout]
  [View models & layout] --> [Domain]
  [View models & layout] --> [FamilySearch client]
  [FamilySearch client] --> [Request queue + cache]
  [FamilySearch client] --> [Mappers + validation]
  [Mappers + validation] --> [Domain]
  [UI / Views] --> [Auth]
  [FamilySearch client] --> [Auth] : access token
}
cloud "FamilySearch API" as FS
[Auth] --> FS
[Request queue + cache] --> FS
@enduml
```
