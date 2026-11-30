# Customer registration API contract

## Status and scope

This document is the canonical v1 contract for the mobile client and the
customer-registration backend introduced in PR [#9](https://github.com/riddhi0910/LKD_form_automation/pull/9).
It describes `POST /api/v1/customers`; no client-to-server integration is
implied by this document.

The API uses **snake_case** JSON keys. The client form state uses the same keys
for fields persisted by the API, while the UI-only fields remain local to the
form. A request mapper should still normalize dates and optional empty values
before the API is connected.

## Create customer

`POST /api/v1/customers`

```http
Content-Type: application/json
```

### Request body

| Form state key | API key | JSON type | Rules |
| --- | --- | --- | --- |
| (none) | `id` | UUID string, optional | Chosen by the device. If a customer with this id already exists, nothing new is stored and the existing one is returned with `200` instead of `201`, so a retried request cannot create a duplicate. |
| `camp_date` | `camp_date` | ISO date string (`YYYY-MM-DD`) | Required. The UI's `DD/MM/YYYY` value must be converted before sending. It cannot be in the future. |
| `sr_no` | `sr_no` | string | Required; trimmed, 1 to 50 characters. |
| `institution` | `institution` | string or `null` | Maximum 200 characters. |
| `full_name` | `full_name` | string | Required; trimmed, 1 to 200 characters. |
| `date_of_birth` | `date_of_birth` | ISO date string (`YYYY-MM-DD`) or `null` | The UI's `DD/MM/YYYY` value must be converted before sending. It cannot be in the future. |
| `gender` | `gender` | string or `null` | `Male`, `Female`, or `Other`. |
| `caste` | `caste` | string or `null` | Maximum 100 characters. |
| `category` | `category` | string or `null` | `SC`, `ST`, `OBC`, `NT`, `SBC`, `VJ`, or `General`. |
| `religion` | `religion` | string or `null` | Maximum 100 characters. |
| `standard_occupation` | `standard_occupation` | string or `null` | Maximum 150 characters. |
| `mobile_no` | `mobile_no` | string or `null` | Ten digits, beginning with 6, 7, 8, or 9. |
| `city_town` | `city_town` | string or `null` | Maximum 100 characters. |
| `district` | `district` | string or `null` | Maximum 100 characters. |
| `pincode` | `pincode` | string or `null` | Exactly six digits. |
| `aadhaar_number` | `aadhaar_number` | string or `null` | Exactly 12 digits. The API spelling is `aadhaar`. |

For optional text fields, the mapper sends `null` for an empty value rather
than an empty string. The client can keep stricter UX validation than the API;
the backend only requires `full_name` today.

### Form-only fields

The following current form values are not part of the v1 backend schema and
must **not** be sent to `POST /api/v1/customers` until both the database and
`CustomerCreate` schema support them:

| Form state key | Reason |
| --- | --- |
| `consent` | No consent column or request field exists in PR #9. |
| `age` | Derived from `date_of_birth` by the server; never submitted independently. |

Adding any of these fields requires a coordinated update to this contract, the
backend Pydantic schema, the database migration, and the client mapper. This
prevents FastAPI from silently discarding values it does not persist.

### Example request

```json
{
  "camp_date": "2026-10-29",
  "sr_no": "101",
  "institution": "Government Polytechnic Nagpur",
  "full_name": "Rahul Ramesh Deshmukh",
  "date_of_birth": "2006-09-14",
  "gender": "Male",
  "caste": "Kunbi",
  "category": "OBC",
  "religion": "Hindu",
  "standard_occupation": "Student",
  "mobile_no": "9876543210",
  "city_town": "Nagpur",
  "district": "Nagpur",
  "pincode": "440010",
  "aadhaar_number": "123456789012"
}
```

### Successful response

The server returns `201 Created` and a server-calculated age:

```json
{
  "id": "e4b3f917-51e7-45a6-8109-aecb8a7b7d5a",
  "full_name": "Rahul Ramesh Deshmukh",
  "age": 20,
  "created_at": "2026-10-31T10:30:00+00:00"
}
```

Validation failures use FastAPI's `422 Unprocessable Entity` response format.

## Other customer endpoints

All paths are under `/api/v1/customers`. `{id}` is the UUID returned when the
customer was created; a malformed id returns `422` and an unknown id `404`.

| Method and path | Purpose | Success |
| --- | --- | --- |
| `GET /` | List customers, newest first | `200` |
| `GET /{id}` | Get one customer | `200` |
| `PUT /{id}` | Replace a customer. Send every field, validated like `POST` | `200` |
| `DELETE /{id}` | Delete a customer. It is only marked deleted (soft delete) and disappears from every other call; deleting it again is `404` | `204`, no body |

### List query parameters

| Parameter | Default | Rules |
| --- | --- | --- |
| `q` | none | Case-insensitive search in `full_name`, `mobile_no` and `sr_no`. |
| `updated_since` | none | ISO 8601 time, e.g. `2026-11-30T10:00:00Z` (a time without a zone is read as UTC; write `+` as `%2B` in URLs). Returns only customers created, edited or deleted after it. **Deleted customers are included here**, with `deleted_at` set, so a device can remove them locally. |
| `limit` | `20` | 1 to 100. |
| `offset` | `0` | 0 or more. |

```json
{ "items": [ { "id": "…", "age": 20, "…": "all fields, plus created_at and updated_at" } ],
  "total": 42, "limit": 20, "offset": 0 }
```

Customers have a `deleted_at` field, `null` except in `updated_since` results.
`total` counts every match, not just the current page. `GET /{id}` and `PUT`
return one customer in the same shape as a list item.

## Running the backend tests

```bash
cd customer-registration-app/backend
pytest
```

The tests use their own database (`customer_registration_test`) on the same
PostgreSQL server. It is created automatically and your development data is
never touched.

## Authentication

All `/api/v1/customers` routes require a login token. `/`, `/health` and
`/health/db` are public.

| Method and path | Purpose | Success |
| --- | --- | --- |
| `POST /api/v1/auth/login` | Body `{"employee_id", "password"}`. Returns `{token, employee_id, expires_at}` | `200` |
| `POST /api/v1/auth/logout` | Ends the session | `200` |
| `GET /api/v1/auth/session` | Details of the current session | `200` |

Send the token on every customer request as `Authorization: Bearer <token>`.
A missing, invalid or expired token returns `401`. Sessions last 8 hours
(`SESSION_EXPIRY_HOURS`) and are kept in server memory, so restarting the
backend logs everyone out.

Employee accounts are fixed (`EMPLOYEE_CREDENTIALS` in `backend/.env`, Argon2id
hashes); there is no public sign-up.

> **Before real deployment:** if `EMPLOYEE_CREDENTIALS` is not set the backend
> falls back to built-in demo accounts whose passwords are written in the
> repository. Set your own hashes in `.env` on the office server.
