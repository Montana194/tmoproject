# TrafficGuard API examples

These are illustrative example payloads, not claims about real driver records. Use the IDs returned by your requests.

## Cookie authentication

For every request set `Accept: application/json`, `Origin: http://localhost:3000` and `Referer: http://localhost:3000/`. Keep the Postman cookie jar enabled.

1. `GET http://localhost:8000/sanctum/csrf-cookie` returns 204 and cookies.
2. URL-decode the `XSRF-TOKEN` cookie into the `X-XSRF-TOKEN` header.
3. `POST /api/login` with your own account:

```json
{"email":"your-admin@example.com","password":"your-private-password"}
```

Response (200):

```json
{"data":{"id":1,"name":"TrafficGuard Administrator","email":"your-admin@example.com","role":"admin","email_verified_at":null,"created_at":"2026-10-19T00:00:00.000000Z","updated_at":"2026-10-19T00:00:00.000000Z"}}
```

The collection refreshes its CSRF header from each response's `Set-Cookie` headers, including the rotated token after login. Keep the cookie jar enabled. Do not disable CSRF. Login returns the user, not a bearer token. All private endpoints require the authenticated session.

## Register — POST /api/drivers

Request:

```json
{
  "first_name":"Maria",
  "last_name":"Santos",
  "license_number":"N01-23-123456",
  "phone":"09171234567",
  "address":"Bongabong, Oriental Mindoro",
  "date_of_birth":"1995-03-20"
}
```

Response (201):

```json
{"data":{"id":1,"first_name":"Maria","last_name":"Santos","license_number":"N01-23-123456","phone":"09171234567","address":"Bongabong, Oriental Mindoro","date_of_birth":"1995-03-20","created_at":"2026-10-19T00:00:00.000000Z","updated_at":"2026-10-19T00:00:00.000000Z"}}
```

## List — GET /api/drivers?search=Santos&status=active&page=1

Response (200, abbreviated pagination metadata):

```json
{"current_page":1,"data":[{"id":1,"first_name":"Maria","last_name":"Santos","license_number":"N01-23-123456","phone":"09171234567","address":"Bongabong, Oriental Mindoro","date_of_birth":"1995-03-20","deleted_at":null,"tickets_count":0}],"per_page":15,"last_page":1,"total":1}
```

## Details — GET /api/drivers/1

Response (200, timestamps omitted here for readability):

```json
{"data":{"id":1,"first_name":"Maria","last_name":"Santos","license_number":"N01-23-123456","phone":"09171234567","address":"Bongabong, Oriental Mindoro","date_of_birth":"1995-03-20","deleted_at":null,"tickets_count":0},"repeat_offender":false}
```

## Update — PUT /api/drivers/1

Send all required fields, as with POST, changing `first_name` to `Maria Elena`. Response is 200 with the updated driver under `data`. Submitting the same license on the same driver is allowed; reusing another driver's license (including an inactive driver) is rejected.

## Deactivate — DELETE /api/drivers/1

Response: **204 with no body**. The record receives a `deleted_at` timestamp. Use `GET /api/drivers?status=inactive` or `GET /api/drivers/1` to inspect it. Repeated deletion and editing the inactive record return 404. Its ticket history stays accessible.

## History — GET /api/drivers/1/tickets

Response for a driver with no tickets (200, metadata abbreviated):

```json
{"current_page":1,"data":[],"per_page":15,"last_page":1,"total":0}
```

A stored ticket entry has this shape:

```json
{"id":1,"ticket_number":"TG-EXAMPLE-001","driver_id":1,"officer_id":2,"violation":"Illegal parking","location":"Bongabong","fine_amount":"500.00","status":"unpaid","issued_at":"2026-10-19T00:00:00.000000Z","officer":{"id":2,"name":"Example TMO officer"}}
```

No ticket issuance endpoint is included in this driver-management module.

## Errors

- 401: no authenticated session.
- 403: role does not permit the operation.
- 404: driver does not exist, or an inactive driver is being edited/deleted.
- 419: CSRF/session mismatch. Refresh CSRF and sign in again.
- 422: invalid input or duplicate license.
- 429: too many login attempts; wait one minute.

Example validation response:

```json
{"message":"The license number has already been taken.","errors":{"license_number":["The license number has already been taken."]}}
```

## Manual Laravel–React verification

1. Open `http://localhost:3000` while both servers and MySQL run. A guest should see sign-in.
2. Use an incorrect password and check that an error is shown. Sign in with your administrator account.
3. Inspect the browser Network panel: the CSRF request should be 204, login 200, then `/api/user` and `/api/dashboard` 200. Requests go to `localhost:8000` with cookies; there should be no CORS error.
4. Register a test driver. Try blank fields, invalid phone, future birth date, and a duplicate license. Correct input should open the saved details page.
5. Search by last name/license, edit the driver, and check that the changes remain after a refresh.
6. Deactivate the test driver after confirming. Check the inactive filter, retained details, and history.
7. Sign out, reload a private URL, and check that sign-in is required.
8. Open **TMO officers**, create a test officer, and check the searchable list. Sign out, try that officer's credentials on the web login, and confirm access is refused. Use the separate mobile endpoints below to verify the officer can read driver records with a token but receives 403 from administrator routes.
9. At a narrow browser width, check mobile navigation, form labels, buttons, table horizontal scrolling, and keyboard focus.

Example records created manually or through Postman remain in MySQL. The automated `tests/http-smoke.php` uses clearly temporary records and cleans up its own inserts.

## Administrator-created officer accounts

Only an administrator's authenticated session can call `GET /api/officers` and `POST /api/officers`. GET accepts `search` and `page`, returns 15 records per page, and excludes administrators. POST requires:

```json
{"name":"Example TMO Officer","email":"officer@example.test","password":"Choose-a-private-password","password_confirmation":"Choose-a-private-password"}
```

Response: 201 with the user under `data` (`id`, `name`, `email`, `role: "officer"`, timestamps). Passwords are never returned. Email is lowercased and must be unique; passwords must match and be 8–72 characters. Supplying a `role` field is rejected; an officer cannot create more users. The administrator supplies the credentials directly to the officer; the app does not email or SMS them.

## Mobile officer authentication

The following endpoints support the future native mobile client. They do not implement Android screens or ticket issuance.

The [mobile Postman collection](../postman/TrafficGuard-Mobile.postman_collection.json) provides login, profile, driver listing, administrator-access denial, logout, and revoked-token examples. Set its officer credentials locally; do not export credentials or tokens.

1. POST `/api/mobile/login` with `Accept: application/json` and `Content-Type: application/json`:

```json
{"email":"officer@example.test","password":"Choose-a-private-password","device_name":"Officer phone"}
```

Response (200):

```json
{"data":{"user":{"id":2,"name":"Example TMO Officer","email":"officer@example.test","role":"officer"},"token":"<generated-token>","token_type":"Bearer","expires_at":"<timestamp-seven-days-after-login>"}}
```

2. Store the token in secure native application storage. Send `Authorization: Bearer <generated-token>` to the routes below. Use HTTPS outside local development. Native requests should omit browser `Origin`, `Referer`, and cookie headers; the SPA's CSRF/session flow is separate.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/mobile/user` | Officer profile |
| GET | `/api/mobile/drivers` | Search/paginated driver records |
| GET | `/api/mobile/drivers/{id}` | Driver details and repeat-offender flag |
| GET | `/api/mobile/drivers/{id}/tickets` | Paginated ticket history |
| POST | `/api/mobile/logout` | Revoke the current access token (204) |

Driver response formats match the administrator read endpoints. Only `officer` accounts can obtain a mobile token. Tokens have the `mobile:access` ability, expire after seven days, and are replaced when the same named device signs in again. Logout affects the token used for that request; other device tokens remain valid.

An officer's web login returns 403 and creates no authenticated session. Existing officer sessions and bearer tokens are denied access to `/api/user`, `/api/dashboard`, `/api/officers`, and `/api/drivers`. Missing, expired or revoked mobile tokens return 401; wrong roles/scopes or session-only access are denied. There are no mobile driver create/update/delete endpoints.

This separates administrator and officer access. A bearer token is still a credential that can be used by an HTTP client; no device attestation or installed-app verification is implemented.

