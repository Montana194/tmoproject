# TrafficGuard

Driver registration and offense monitoring for Bongabong, Oriental Mindoro. Laravel 13 serves a JSON API; React JSX serves every screen. MySQL stores the records. No Blade or Inertia UI is used.

## Start locally (Windows / Laragon)

Start MySQL in Laragon. The local database `trafficguard_db` has been created and migrated. Its connection settings are in `backend/.env`; credentials are not included in React or committed to Git.

In one PowerShell terminal, from this project folder:

```powershell
cd backend
php artisan serve --host=localhost --port=8000
```

In a second terminal:

```powershell
cd react-frontend
npm.cmd start
```

Open **http://localhost:3000**. Use `localhost` for both applications; mixing `127.0.0.1` with `localhost` breaks the cookie setup. `npm.cmd` avoids the PowerShell script execution-policy issue on this machine.

## Initial administrator

Create your account privately with:

```powershell
cd backend
php create-admin.php
```

The command prompts for an email and a hidden password of at least 12 characters. It uses the existing `DatabaseSeeder`, refuses to overwrite an existing account, and inserts no example drivers or tickets. There is no public registration endpoint and no default password.

For noninteractive seeding, supply `TRAFFICGUARD_ADMIN_EMAIL` and `TRAFFICGUARD_ADMIN_PASSWORD` as process environment variables and run `php artisan db:seed`. Do not commit credentials or place them in frontend environment variables. Seeding never resets an existing account.

Sign in as an administrator and open **TMO officers → Add TMO officer**. Enter the officer's name, unique email, password (8–72 characters), and confirmation. The server always creates an `officer` role and hashes the password. Officer accounts cannot sign in to this web portal. Officer editing/deactivation and password reset screens are not yet implemented.

## Fresh checkout

Requirements: PHP 8.3+, Composer, MySQL 8+, and Node/npm.

```powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Set your MySQL credentials in `.env`, then create the database if needed:

```sql
CREATE DATABASE IF NOT EXISTS trafficguard_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```powershell
php artisan migrate
php create-admin.php
cd ../react-frontend
npm.cmd ci
```

Only copy `.env.example` on a fresh checkout. Do not overwrite a working `.env` or run `migrate:fresh` on existing data.

## Functionality and access

| Action | Administrator | TMO officer |
| --- | --- | --- |
| Web sign in, sign out, overview | Yes | No |
| Search/view drivers and ticket histories | Web portal | Mobile API only |
| Register and edit active drivers | Yes | No |
| Deactivate drivers | Yes | No |
| Add/list TMO officer accounts | Yes | No |
| Mobile token sign in/out | No | Yes |

Drivers have first/last name, license number, Philippine mobile number, address, and date of birth. Both React and Laravel validate forms. License numbers are normalized to uppercase and remain unique even after deactivation. Lists are paginated at 15 records and support `search`, `status=active|inactive|all`, and `page`.

`DELETE` soft-deletes a driver. Inactive records remain viewable but cannot be edited; their tickets and foreign keys remain intact. React does not offer reactivation. Repeat offenders means **two or more stored tickets**, a monitoring indicator rather than a legal determination. Each ticket represents one recorded violation, so ticket and violation totals are equal. All dashboard counts come from the database.

The Ticket model stores the issuing officer, driver, ticket number, violation, location, fine, status, and issue date. Driver → tickets, User → issued tickets, and Ticket → driver/officer relationships are implemented. Ticket issuance, SMS delivery, and Android development are future modules; this activity exposes existing ticket history for reading, and starts with no invented tickets.

## Authentication and configuration

The SPA uses Laravel Sanctum session cookies, following the [official Sanctum SPA documentation](https://laravel.com/docs/13.x/sanctum). Axios fetches `/sanctum/csrf-cookie` before login and sends credentials plus `X-XSRF-TOKEN` on subsequent mutations. The session cookie is HttpOnly. Login rotates the session ID; logout invalidates the session. Failed login attempts are rate limited. No access tokens or passwords are saved in browser storage.

Defaults:

```dotenv
# backend/.env
APP_URL=http://localhost:8000
FRONTEND_URL=http://localhost:3000
SANCTUM_STATEFUL_DOMAINS=localhost:3000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=trafficguard_db
```

For a different API address, set `REACT_APP_API_URL` in `react-frontend/.env.local` and restart React. Update the backend origin and Sanctum domain together. CORS accepts only the configured frontend origin and supports cookies. The browser and API must share a top-level domain for SPA authentication.

For deployment, use HTTPS, `APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, a dedicated least-privilege database user, and the correct domain/origin settings. Serve the React build with SPA fallback and point the backend web root at `backend/public`. Do not expose the repository or `.env`. The local Laragon root database account is only a development configuration.

Officer authentication uses separate `/api/mobile/*` endpoints. Mobile login issues a scoped Sanctum bearer token lasting seven days; login on the same named device replaces its previous token, and logout revokes the current token. Native clients send `Authorization: Bearer ...` without browser cookies or Origin/Referer headers. Session cookies cannot grant access to mobile routes, and officer tokens cannot grant access to administrator routes. This enforces role and API separation; it does not identify or attest the physical device or prove a request came from a particular Android application. The Android client itself is not built yet.

## API and Postman

Import [postman/TrafficGuard.postman_collection.json](postman/TrafficGuard.postman_collection.json). Set `email` and `password` **locally**, keep the cookie jar enabled, and run the collection in order. It creates an example driver with a unique `POSTMAN-...` license and deactivates it at the end; that example remains in the inactive registry. Use a test database/account if you do not want sample records in your working registry. Do not export saved credentials.

| Method | Endpoint | Success |
| --- | --- | --- |
| GET | `/sanctum/csrf-cookie` | 204 |
| POST | `/api/login` | 200 |
| GET | `/api/user` | 200 |
| POST | `/api/logout` | 204 |
| GET | `/api/dashboard` | 200 |
| GET | `/api/officers` | 200, paginated, admin only |
| POST | `/api/officers` | 201, admin only |
| GET | `/api/drivers` | 200, paginated |
| GET | `/api/drivers/{id}` | 200 |
| POST | `/api/drivers` | 201 |
| PUT | `/api/drivers/{id}` | 200 |
| DELETE | `/api/drivers/{id}` | 204 |
| GET | `/api/drivers/{id}/tickets` | 200, paginated |

See [docs/API.md](docs/API.md) for request/response examples and manual verification.

For the officer token workflow, import [postman/TrafficGuard-Mobile.postman_collection.json](postman/TrafficGuard-Mobile.postman_collection.json), provide an administrator-created officer account in local variables, and run its requests in order. It disables the cookie jar to simulate a native client. This collection is provided as an example; mobile access was verified with feature tests and the live HTTP check.

## Verification

```powershell
cd backend
php artisan test
# With php artisan serve running against local MySQL:
php tests/http-smoke.php
php tests/mobile-http-smoke.php
# With Postman CLI installed; temporary account and driver are cleaned up:
php tests/postman-smoke.php
cd ../react-frontend
$env:CI='true'
npm.cmd test -- --watchAll=false --runInBand
npm.cmd run build
```

The Laravel feature suite uses isolated SQLite in memory and does not modify MySQL. The separate HTTP check exercises the actual MySQL database, creates a temporary user and driver, and removes exactly those records in a `finally` block. Only run it in the local environment.

On this machine, a concurrent production build ran out of memory. The final build passed after stopping the React development server and running with `$env:GENERATE_SOURCEMAP='false'` and `$env:NODE_OPTIONS='--max-old-space-size=768'`. These settings were temporary and do not change application behavior.

Verified during implementation:

- Laravel: 26 tests passed, 230 assertions, including administrator officer creation, mobile token scope/expiry/revocation, and rejection of officer web access.
- Live API/MySQL: 18 checks passed, including CSRF, session login/logout, all driver CRUD operations, duplicate-license validation, and officer write restrictions.
- Officer/mobile API/MySQL: 20 checks passed, including admin-created accounts, officer web-login denial, token access and revocation. Temporary accounts were removed.
- React: 3 tests passed across driver validation and officer creation/server-error handling; optimized production build compiled successfully.
- Postman CLI: all 13 requests and 13 assertions passed. Temporary test records were removed; cloud reporting was disabled.
- React HTTP endpoint returned 200; CORS preflight returned 204 with the expected origin and credential support.
- Browser visual/click testing was unavailable because no browser was connected to the browser automation tool. Manual UI checks are listed in `docs/API.md`.

Create React App was used as requested. `npm audit fix` applied compatible updates; 97 findings remain (3 low, 35 moderate, 59 high) in its dependency tree. The suggested forced fix replaces `react-scripts` with an unusable version, so it was not applied. Review these before deployment; a migration to a maintained build tool such as Vite is recommended for a later iteration. The app has not been declared production ready.

## Where the implementation lives

- `backend/app/Http/Controllers`: authentication, driver CRUD/history, dashboard counts.
- `backend/app/Http/Requests/DriverRequest.php`: server-side driver validation.
- `backend/app/Http/Middleware/RequireRole.php`: authorization on every private route.
- `backend/app/Models`: User, Driver, Ticket and relationships.
- `backend/database`: migrations, DriverFactory, existing DatabaseSeeder.
- `backend/bootstrap/app.php`, `routes/api.php`, `config/cors.php`: API, Sanctum and CORS wiring.
- `backend/tests`: feature tests and live HTTP/MySQL check.
- `react-frontend/src/api`: Axios and API operations.
- `react-frontend/src/context`: session state.
- `react-frontend/src/components` and `pages`: JSX navigation, guards, forms and pages.
- `react-frontend/src/App.jsx` and `trafficguard.css`: application routes and responsive styling.
- `postman` and `docs`: API collection and examples.

The original `project.txt` was preserved. Only unused generated welcome/demo UI files were removed.

