# KubeUI Configuration Reference (Phase 8 Production)

The KubeUI SaaS platform is designed for high-availability production environments. This guide explains all configuration parameters, their purpose, and their security implications.

---

## 🏗️ Core Environment Variables (.env)

These variables are required for the backend service and must be set before startup.

| Variable | Description | Default | Security |
| :--- | :--- | :--- | :--- |
| `PORT` | The port the backend listens on. | `3001` | - |
| `NODE_ENV` | `development`, `production`, or `test`. | `development` | Mandatory for secure cookies. |
| `DATABASE_URL` | PostgreSQL connection string. | - | REQUIRED |
| `REDIS_URL` | Redis connection string for jobs and metrics. | `localhost:6379` | REQUIRED |
| `MASTER_ENCRYPTION_KEY` | 32+ char key for Kubeconfig and PAT encryption. | - | CRITICAL: Do NOT lose. |
| `JWT_SECRET` | Secret for short-lived access tokens. | - | INTERNAL |
| `JWT_REFRESH_SECRET`| Secret for long-lived refresh tokens. | - | INTERNAL |
| `GEMINI_API_KEY` | Google Gemini Pro API Key for AI features. | - | REQUIRED for AI. |
| `LOG_LEVEL` | `info`, `debug`, `error`, `warn`. | `info` | - |

---

## 🧩 Dynamic Database Settings (Runtime)

KubeUI supports runtime configuration overrides via the `Setting` model in the database. These settings have priority over environment variables unless otherwise specified.

- **Storage**: `settings` table in PostgreSQL.
- **Access**: Managed via `SettingsService` and `ConfigService`.
- **Admin ONLY**: Only users with the `Admin` role can modify these values via the UI or API.

### Common Dynamic Settings

| Key | Description | Encrypted |
| :--- | :--- | :--- |
| `SMTP_HOST` | Outgoing mail server for notifications. | NO |
| `SMTP_PORT` | Port for SMTP notifications. | NO |
| `SMTP_PASS` | Password for the SMTP server. | **YES** |
| `GITHUB_WEBHOOK_SECRET` | Secret for verifying GitHub webhooks. | **YES** |
| `LDAP_URL` | Optional LDAP integration for auth. | NO |
| `SESSION_TTL` | Duration in seconds for refresh tokens. | NO |

---

## 🔐 Cryptography & Storage

All sensitive values (Kubeconfigs, Git PATs, SMTP Passwords) are stored using **AES-256-GCM** authenticated encryption.

- **Key Format**: `iv:authTag:encrypted_data`.
- **Master Key**: The `MASTER_ENCRYPTION_KEY` is hashed using SHA-256 locally to form the 256-bit encryption key.
- **Rotation**: If the `MASTER_ENCRYPTION_KEY` is changed, all existing encrypted data will become inaccessible until re-entered.

---

## 📦 Resource Limits (Defaults)

| Metric | Max Limit | Default |
| :--- | :--- | :--- |
| `MAX_LOG_LINES` | 500 lines per log request. | 200 |
| `MAX_POD_LIST` | Number of pods returned per list. | 50 |
| `AI_CHAR_LIMIT` | Max prompt length for Gemini. | 2000 |
| `MAX_FILE_SIZE` | Max YAML file size for manifestation. | 1MB |
