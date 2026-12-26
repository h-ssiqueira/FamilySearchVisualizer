# Test cases: login with the access token only (relay and Google removed)

The relay (FR-34) and the sign-in with Google (FR-01) were removed by decision. The app signs in with a FamilySearch access token that the user provides (FR-02). This file records what changes in `2-test-cases.md` and in the complementary files.

**Removed:**
- TC-05 (the relay blocked window): the relay is removed.
- TC-48, TC-49, TC-50b, TC-51b, TC-52b (the relay handshake, requests, script allow-list and session cookie): the relay is removed.
- TC-02 (the Google sign-in button and its address): the button is removed. TC-01 keeps its number, with the token form as its meaning.

**Kept, with the new meaning:**
- TC-03 and TC-04: the bearer token is sent only to FamilySearch, and it never appears in the URL, the logs or the browser storage.
- TC-06: sign-out clears the token and the cached data.
- TC-07: a 401 keeps the view; the login screen asks for the token again.
- TC-08: a token that arrives in the address is removed before the router starts (only if the address still carries one).

**New:** TC-106 covers the token form, which is now the only way to sign in.

```gherkin
Feature: Sign in with the access token only

  @TC-01 @FR-01 @FR-02 @component @e2e
  Scenario: Only the access token form is shown without a session
    Given there is no session
    When the app opens
    Then the login screen shows the access token form
    And there is no sign-in button for Google
    # covered by: src/ui/LoginScreen.test.tsx, e2e/smoke.spec.ts

  @TC-02 @FR-01 @removed
  Scenario: The sign-in button goes to the login address
    # Removed by decision: the Google sign-in was removed with the relay (FR-01, ADR-12)

  @TC-05 @FR-02 @component @removed
  Scenario: The browser blocks a FamilySearch window
    # Removed by decision: there is no FamilySearch window; the relay was removed (FR-34, ADR-12)

  @TC-48 @FR-34 @removed
  Scenario: The relay handshake goes only to the relay origin
    # Removed by decision (FR-34)

  @TC-49 @FR-34 @removed
  Scenario: A request is answered through the relay
    # Removed by decision (FR-34)

  @TC-50b @FR-34 @removed
  Scenario: The relay script answers only the allowed requests
    # Removed by decision (FR-34)

  @TC-51b @FR-34 @NFR-11 @removed
  Scenario: The endpoint list of the relay script equals the app's allow-list
    # Removed by decision (FR-34); the API client keeps its own allow-list (TC-60)

  @TC-52b @FR-34 @removed
  Scenario: The session cookie alone authorises the endpoints through the relay
    # Removed by decision (FR-34): the open question no longer applies

  @TC-106 @FR-02 @component
  Scenario: The access token form accepts the value with or without the Bearer prefix
    Given the user pastes a token that starts with "Bearer "
    When the user submits the form
    Then the token is stored without the prefix
    And a blank value shows the message "Please enter an access token."
    # covered by: src/ui/LoginScreen.test.tsx
```
