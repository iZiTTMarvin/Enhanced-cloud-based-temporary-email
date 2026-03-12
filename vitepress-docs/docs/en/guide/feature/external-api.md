# External API - Batch Address Creation

The External API provides API Key authenticated batch temporary email address creation endpoints, designed for automation scripts and third-party integrations.

## Prerequisites

1. Run database migration `db/2026-03-13-api-keys.sql` to create the `api_keys` table
2. Create an API Key via Admin API

## Authentication

All `/external_api/*` endpoints require an API Key passed via the `x-api-key` header:

```
x-api-key: your-api-key-here
```

If the site enables the global access password via `PASSWORDS`, requests must also include `x-custom-auth` to preserve the existing site-wide access boundary.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `EXTERNAL_API_BATCH_LIMIT` | Maximum number of addresses per batch request | `50` |
| `PASSWORDS` | Optional site-wide access password; when enabled, External API requests must also send `x-custom-auth` | - |

## Admin API Key Management

### Create API Key

```bash
curl -X POST https://your-domain/admin/api_keys \
  -H "x-admin-auth: your-admin-password" \
  -H "Content-Type: application/json" \
  -d '{"name": "my-script", "daily_limit": 100}'
```

**Request Body:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name` | string | ✅ | API Key description |
| `daily_limit` | number | ❌ | Daily address creation limit, default 100 |
| `max_batch_size` | number | ❌ | Per-request batch limit (overrides global config) |

**Response:**

```json
{
  "success": true,
  "key": "base64url-encoded-api-key",
  "name": "my-script"
}
```

> ⚠️ The API Key is only returned once at creation time. Please save it securely.

### List API Keys

```bash
curl https://your-domain/admin/api_keys \
  -H "x-admin-auth: your-admin-password"
```

### Update API Key

```bash
curl -X PUT https://your-domain/admin/api_keys/:id \
  -H "x-admin-auth: your-admin-password" \
  -H "Content-Type: application/json" \
  -d '{"name": "updated-name", "enabled": false}'
```

### Delete API Key

```bash
curl -X DELETE https://your-domain/admin/api_keys/:id \
  -H "x-admin-auth: your-admin-password"
```

## External API Endpoints

### Batch Create Addresses

`POST /external_api/batch_address`

**Request Body:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `count` | number | ✅ | Number of addresses to create (1 ~ batch_limit) |
| `domain` | string | ❌ | Specify domain, uses system config if omitted |
| `prefix` | string | ❌ | Address name prefix |

**Example:**

```bash
curl -X POST https://your-domain/external_api/batch_address \
  -H "x-api-key: your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"count": 3, "domain": "example.com"}'
```

**Response:**

```json
{
  "success": true,
  "count": 3,
  "results": [
    {
      "address": "abc123@example.com",
      "jwt": "eyJhbGciOiJIUzI1NiJ9...",
      "password": "rand8chr",
      "domain": "example.com"
    },
    {
      "address": "def456@example.com",
      "jwt": "eyJhbGciOiJIUzI1NiJ9...",
      "password": "xyz12345",
      "domain": "example.com"
    },
    {
      "address": "ghi789@example.com",
      "jwt": "eyJhbGciOiJIUzI1NiJ9...",
      "password": "mn0pqrst",
      "domain": "example.com"
    }
  ],
  "errors": []
}
```

### List Mails for Address

`GET /external_api/address/:address/mails`

Only addresses created by the current API Key can be queried.

**Query Parameters:** `limit` (optional), `offset` (optional)

```bash
curl "https://your-domain/external_api/address/abc123@example.com/mails?limit=10&offset=0" \
  -H "x-api-key: your-api-key"
```

### Get Single Mail Detail

`GET /external_api/address/:address/mail/:mail_id`

```bash
curl "https://your-domain/external_api/address/abc123@example.com/mail/42" \
  -H "x-api-key: your-api-key"
```

## Python Usage Example

```python
import requests

API_BASE = "https://your-domain"
API_KEY = "your-api-key"

headers = {
    "x-api-key": API_KEY,
    "Content-Type": "application/json"
}

# Batch create 5 temporary email addresses
resp = requests.post(f"{API_BASE}/external_api/batch_address",
    headers=headers,
    json={"count": 5, "domain": "example.com"}
)
data = resp.json()

for item in data["results"]:
    print(f"Address: {item['address']}, JWT: {item['jwt'][:20]}...")

# Query mails
address = data["results"][0]["address"]
mails = requests.get(
    f"{API_BASE}/external_api/address/{address}/mails",
    headers=headers
).json()

print(f"Received {mails.get('count', 0)} mails")
```

## Error Codes

| Status Code | Description |
|-------------|-------------|
| 401 | Invalid API Key |
| 403 | API Key is disabled |
| 429 | Daily limit reached |
| 400 | Invalid parameters (invalid count, batch limit exceeded, invalid domain, etc.) |
