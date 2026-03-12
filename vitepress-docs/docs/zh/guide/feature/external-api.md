# External API - 批量地址创建

External API 提供了通过 API Key 认证的批量临时邮箱地址创建接口，适用于自动化脚本和第三方集成。

## 前置条件

1. 执行数据库迁移 `db/2026-03-13-api-keys.sql` 创建 `api_keys` 表
2. 通过 Admin API 创建 API Key

## 认证方式

所有 `/external_api/*` 端点需要通过 `x-api-key` 请求头传递 API Key：

```
x-api-key: your-api-key-here
```

如果站点启用了全局访问密码（`PASSWORDS`），还需要额外传递 `x-custom-auth`，以保持与现有站点访问边界一致。

## 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `EXTERNAL_API_BATCH_LIMIT` | 单次批量创建地址的最大数量 | `50` |
| `PASSWORDS` | 可选，全局访问密码；启用后 External API 也必须携带 `x-custom-auth` | - |

## Admin API Key 管理

### 创建 API Key

```bash
curl -X POST https://your-domain/admin/api_keys \
  -H "x-admin-auth: your-admin-password" \
  -H "Content-Type: application/json" \
  -d '{"name": "my-script", "daily_limit": 100}'
```

**请求体参数：**

| 参数 | 类型 | 必需 | 说明 |
|------|------|------|------|
| `name` | string | ✅ | API Key 描述名称 |
| `daily_limit` | number | ❌ | 每日创建地址上限，默认 100 |
| `max_batch_size` | number | ❌ | 单次批量创建上限（覆盖全局配置） |

**响应：**

```json
{
  "success": true,
  "key": "base64url-encoded-api-key",
  "name": "my-script"
}
```

> ⚠️ API Key 仅在创建时返回一次，请妥善保存。

### 列出 API Keys

```bash
curl https://your-domain/admin/api_keys \
  -H "x-admin-auth: your-admin-password"
```

### 更新 API Key

```bash
curl -X PUT https://your-domain/admin/api_keys/:id \
  -H "x-admin-auth: your-admin-password" \
  -H "Content-Type: application/json" \
  -d '{"name": "updated-name", "enabled": false}'
```

### 删除 API Key

```bash
curl -X DELETE https://your-domain/admin/api_keys/:id \
  -H "x-admin-auth: your-admin-password"
```

## External API 端点

### 批量创建地址

`POST /external_api/batch_address`

**请求体：**

| 参数 | 类型 | 必需 | 说明 |
|------|------|------|------|
| `count` | number | ✅ | 创建数量（1 ~ batch_limit） |
| `domain` | string | ❌ | 指定域名，不传则使用系统配置 |
| `prefix` | string | ❌ | 地址名称前缀 |

**示例：**

```bash
curl -X POST https://your-domain/external_api/batch_address \
  -H "x-api-key: your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"count": 3, "domain": "example.com"}'
```

**响应：**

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

### 查询地址邮件列表

`GET /external_api/address/:address/mails`

仅可查询由当前 API Key 创建的地址。

**Query 参数：** `limit`（可选）、`offset`（可选）

```bash
curl "https://your-domain/external_api/address/abc123@example.com/mails?limit=10&offset=0" \
  -H "x-api-key: your-api-key"
```

### 查询单封邮件详情

`GET /external_api/address/:address/mail/:mail_id`

```bash
curl "https://your-domain/external_api/address/abc123@example.com/mail/42" \
  -H "x-api-key: your-api-key"
```

## Python 使用示例

```python
import requests

API_BASE = "https://your-domain"
API_KEY = "your-api-key"

headers = {
    "x-api-key": API_KEY,
    "Content-Type": "application/json"
}

# 批量创建 5 个临时邮箱
resp = requests.post(f"{API_BASE}/external_api/batch_address",
    headers=headers,
    json={"count": 5, "domain": "example.com"}
)
data = resp.json()

for item in data["results"]:
    print(f"地址: {item['address']}, JWT: {item['jwt'][:20]}...")

# 查询邮件
address = data["results"][0]["address"]
mails = requests.get(
    f"{API_BASE}/external_api/address/{address}/mails",
    headers=headers
).json()

print(f"收到 {mails.get('count', 0)} 封邮件")
```

## 错误码

| 状态码 | 说明 |
|--------|------|
| 401 | 无效的 API Key |
| 403 | API Key 已被禁用 |
| 429 | 已达到每日调用限额 |
| 400 | 参数错误（count 无效、超出批量上限、域名无效等） |
