## Cybership Carrier Integration Service

This repo is a small, focused backend module that talks to the UPS Rating API and hides all of the UPS‑specific details behind a clean TypeScript interface. The idea is that the rest of your system should think in terms of “rate requests” and “quotes”, not in terms of UPS’s JSON structure or auth flow.

### High‑level design

- **Domain first**: Everything is built around a few simple types like `Address`, `Package`, `RateRequest`, and `RateQuote`. The rest of the code works with those shapes instead of raw carrier payloads.
- **Pluggable carriers**: `CarrierClient` is tiny on purpose (`getRates` for now). UPS is just one implementation. Dropping in FedEx/USPS/DHL later should feel like adding another plugin, not rewriting the service.
- **Thin service layer**: Callers go through `RatingService`. It validates input, chooses a carrier client, and hands back normalized quotes.
- **Auth as a separate concern**: `UPSAuthClient` owns OAuth: it fetches, caches, and refreshes tokens. The rating client just asks for a token when it needs one.
- **Validation at the edges**: `zod` schemas describe both our own domain and the pieces of the UPS responses we rely on. That keeps strange or partial responses from leaking into the core logic.
- **HTTP abstraction**: The rest of the code sees a small `HttpClient` interface. Axios sits behind that, and tests swap in an in‑memory version instead.

### Project layout

- `src/domain`: shared domain definitions
  - `types.ts`: core types like `Address`, `Package`, `RateRequest`, `RateQuote`, and `CarrierName`.
  - `schemas.ts`: `zod` schemas plus `validateRateRequest`.
  - `errors.ts`: structured error types such as `AuthError`, `RateLimitError`, and `BadResponseError`.
- `src/carriers`
  - `CarrierClient.ts`: interface each carrier implementation must satisfy.
  - `index.ts`: factory for creating carrier clients (UPS today, others later).
  - `ups/UPSAuthClient.ts`: OAuth client‑credentials flow and token caching for UPS.
  - `ups/UPSRatesClient.ts`: builds UPS rating requests, calls the API, and maps results into `RateQuote[]`.
- `src/config/index.ts`: loads and validates configuration from the environment.
- `src/http`: HTTP abstraction and Axios‑based implementation.
- `src/logging/Logger.ts`: tiny logger interface with a console implementation.
- `src/service/RatingService.ts`: main entry point for rate shopping.
- `src/examples/upsRateShop.ts`: simple example script that calls the rating service.
- `tests`: integration‑style tests wired against an in‑memory HTTP client.

### How the rate shopping flow works

1. Caller builds a `RateRequest` shape (or the close cousin accepted by `RatingService.shopRates`).
2. `RatingService` fills in the carrier (or uses the default), validates with `validateRateRequest`, and forwards the request to the right `CarrierClient`.
3. `UPSRatesClient` asks `UPSAuthClient` for a bearer token.
4. `UPSAuthClient` either hands back a cached token or hits the UPS OAuth endpoint using `client_credentials`, then caches the token with a small safety buffer before expiry.
5. `UPSRatesClient` builds a UPS rating JSON payload from the domain model, sends it via `HttpClient`, and validates the response with a UPS‑specific `zod` schema.
6. The client maps the UPS response into a list of `RateQuote` objects that callers can treat the same way regardless of carrier.

### Adding another carrier or operation

To add a second carrier (for example, FedEx):

1. Extend `CarrierName` in `src/domain/types.ts` to include `'FEDEX'`.
2. Implement a `FedExRatesClient` class that satisfies `CarrierClient`.
3. Hang that class off the factory in `src/carriers/index.ts`.

The rest of the system does not need to change; `RatingService` already works with any `CarrierClient`.

To add a new UPS operation (like label purchase), you would:

1. Define a new domain request/response pair (and schemas) in `src/domain`.
2. Add a new method to `CarrierClient` (for example, `purchaseLabel`).
3. Implement the UPS‑specific payload building and mapping in a new client or in a separate helper.

### Auth token lifecycle (OAuth2 client credentials)

`UPSAuthClient` handles the client‑credentials flow end‑to‑end:

- Builds a basic auth header from `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET`.
- Calls the UPS OAuth URL with `grant_type=client_credentials`.
- Validates the response using a schema.
- Caches the access token and calculates an expiry timestamp with a small buffer so it refreshes slightly before UPS says it will expire.
- Subsequent calls to `getAccessToken` reuse the cached token until it is considered stale, then fetch a new one.

From the point of view of the rating client, `getAccessToken` is just a Promise that returns a string; it never has to worry about when to refresh.

### Error handling

Errors are surfaced as structured `CarrierError` types so callers can branch on `code` and still get enough detail for debugging.

- Network timeouts from Axios are converted into `TemporaryUnavailableError`.
- HTTP error status codes and other failure shapes are passed through `mapHttpError`, which turns them into one of:
  - `AuthError`
  - `RateLimitError`
  - `TemporaryUnavailableError`
  - `BadResponseError`
- If UPS responds with JSON that does not match the expected rating schema, the client throws a `BadResponseError` with the raw payload attached as metadata.

In practice that means you can `catch (err)` and, if it's a `CarrierError`, decide whether to retry, refresh credentials, or show a user‑facing message.

### Tests

Tests are written as lightweight integration tests using Jest:

- `tests/support/InMemoryHttpClient.ts` stands in for the real HTTP layer. Tests register matchers and canned responses or errors.
- `tests/fixtures/ups/*` contains sample UPS‑style payloads based on the docs.
- `tests/integration/RatingService.ups.success.test.ts`
  - Verifies that a domain `RateRequest` turns into the expected UPS rating request.
  - Asserts that the successful response is normalized into the right `RateQuote` shape.
- `tests/integration/UPSAuthClient.lifecycle.test.ts`
  - Proves that the auth client fetches a token once and reuses it until it expires.
- `tests/integration/RatingService.ups.errors.test.ts`
  - Exercises error mapping for HTTP 4xx and malformed responses.

These tests do not talk to real UPS endpoints; only the HTTP abstraction is exercised.

### Running the project

1. Install dependencies:

```bash
npm install
```

2. Copy the environment template and fill in your values:

```bash
cp .env.example .env
```

3. Run the test suite:

```bash
npm test
```

4. Try the example script (this will attempt to call the real UPS endpoints with your credentials):

```bash
npm run start:example
```

If you do not have real credentials, you can still run the tests, since they stub out the HTTP layer.

### What I would polish with more time

- Expand the UPS request/response mapping to cover a wider slice of the Rating API options and edge cases.
- Break out more reusable helpers so adding a second carrier is mostly wiring.
- Add retry and backoff around transient carrier failures, with some basic instrumentation hooks.
- Tighten up the logging story (structured logs, correlation IDs, and so on) for easier production debugging.

