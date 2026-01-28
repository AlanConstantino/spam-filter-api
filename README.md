# Spam Filter API

AI-powered form spam detection API. Protect contact forms, comment sections, and user-generated content from spam.

## Quick Start

```bash
# 1. Clone and install
npm install

# 2. Add your OpenAI API key
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# 3. Build and run
npm run build && npm start
```

That's it! The server runs at `http://localhost:3000`

## API Usage

### 1. Create an API Key

```bash
curl -X POST http://localhost:3000/api/v1/keys \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com"}'
```

Response:
```json
{
  "success": true,
  "key": "sf_abc123...",
  "keyPrefix": "sf_abc12",
  "plan": "free",
  "monthlyLimit": 100,
  "message": "Save this API key securely - it will only be shown once!"
}
```

### 2. Check Content for Spam

```bash
curl -X POST http://localhost:3000/api/v1/check \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sf_your_api_key" \
  -d '{
    "content": "Buy cheap viagra now!!!",
    "email": "spammer@example.com",
    "name": "John"
  }'
```

Response:
```json
{
  "spam": true,
  "score": 0.95,
  "reasons": ["pharmaceutical_spam", "suspicious_patterns"],
  "requestId": "req_abc123"
}
```

### 3. Check Legitimate Content

```bash
curl -X POST http://localhost:3000/api/v1/check \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sf_your_api_key" \
  -d '{
    "content": "Hi, I am interested in your services. Can you tell me more about pricing?"
  }'
```

Response:
```json
{
  "spam": false,
  "score": 0.05,
  "reasons": [],
  "requestId": "req_xyz789"
}
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/check` | Check content for spam (requires API key) |
| POST | `/api/v1/keys` | Create a new API key |
| POST | `/api/v1/keys/lookup` | Look up keys by email |
| GET | `/api/v1/keys/:id/stats` | Get usage stats for a key |
| DELETE | `/api/v1/keys/:id` | Delete an API key |
| GET | `/health` | Health check |

## Request Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `content` | string | Yes | The text content to check (max 10000 chars) |
| `email` | string | No | Email address of the submitter |
| `name` | string | No | Name of the submitter |
| `ip` | string | No | IP address of the submitter |

## How It Works

The spam detection uses two layers:

1. **Quick Checks** - Fast pattern matching for:
   - Known spam patterns (pharmaceutical, SEO, scams, etc.)
   - Disposable email domains
   - Excessive URLs
   - Suspicious formatting

2. **AI Classification** - OpenAI-powered analysis for:
   - Context understanding
   - Nuanced spam detection
   - Natural language analysis

If quick checks are highly confident (>80% spam), AI is skipped for faster response. Both scores are combined for the final result.

## Plans & Limits

| Plan | Monthly Requests |
|------|------------------|
| Free | 100 |
| Starter | 1,000 |
| Pro | 10,000 |

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `OPENAI_API_KEY` | Yes* | - | OpenAI API key |
| `PORT` | No | 3000 | Server port |
| `DATABASE_URL` | No | ./data/spam-filter.db | SQLite database path |

*The API works without OpenAI key but only uses pattern matching (less accurate).

## Development

```bash
# Run in development mode (auto-reload)
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Integration Examples

### JavaScript/Node.js

```javascript
const response = await fetch('https://your-api.com/api/v1/check', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': 'sf_your_api_key'
  },
  body: JSON.stringify({
    content: formData.message,
    email: formData.email,
    name: formData.name
  })
});

const result = await response.json();
if (result.spam) {
  // Reject the submission
  console.log('Spam detected:', result.reasons);
}
```

### Python

```python
import requests

response = requests.post(
    'https://your-api.com/api/v1/check',
    headers={
        'Content-Type': 'application/json',
        'X-API-Key': 'sf_your_api_key'
    },
    json={
        'content': message,
        'email': email,
        'name': name
    }
)

result = response.json()
if result['spam']:
    print(f"Spam detected: {result['reasons']}")
```

## License

MIT
