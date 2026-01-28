# AI Form Spam Filter API - Project Spec

## Overview
Build a simple, fast API that detects spam in form submissions using AI. Target market: developers who need to protect contact forms, comment sections, and user-generated content.

## Core Features (MVP)

### 1. Spam Detection Endpoint
```
POST /api/v1/check
Headers: X-API-Key: <api_key>
Body: {
  "content": "Buy cheap viagra now!!!",
  "email": "spammer@example.com",  // optional
  "ip": "1.2.3.4",                 // optional
  "name": "John Doe"               // optional
}

Response: {
  "spam": true,
  "score": 0.97,           // 0-1 confidence
  "reasons": ["pharmaceutical_spam", "suspicious_patterns"],
  "requestId": "req_abc123"
}
```

### 2. API Key Management
- Generate API keys for users
- Track usage per key
- Rate limiting per key

### 3. Simple Dashboard (can be minimal)
- View API key
- See usage stats
- Basic account settings

## Tech Stack
- **Backend**: Node.js with Express or Hono (fast, simple)
- **Database**: SQLite (simple) or Postgres (if you prefer)
- **AI**: OpenAI API for spam classification
- **Auth**: Simple API key auth
- **Payments**: Stripe (for later)

## Spam Detection Logic

### Layer 1: Quick Checks (no AI needed)
- Known spam patterns (regex)
- Disposable email domains
- IP blacklists (optional)
- Rate limiting per IP

### Layer 2: AI Classification
Use OpenAI to classify content:
```
System: You are a spam classifier. Analyze the following form submission and determine if it's spam. Consider: promotional content, phishing attempts, gibberish, suspicious links, pharmaceutical spam, SEO spam, etc.

Return JSON: {"spam": boolean, "score": 0-1, "reasons": ["reason1", "reason2"]}
```

## File Structure
```
spam-filter-api/
├── src/
│   ├── index.ts          # Entry point
│   ├── routes/
│   │   ├── check.ts      # POST /api/v1/check
│   │   └── keys.ts       # API key management
│   ├── services/
│   │   ├── spam-detector.ts  # Main detection logic
│   │   ├── openai.ts         # OpenAI integration
│   │   └── quick-checks.ts   # Regex/pattern checks
│   ├── middleware/
│   │   ├── auth.ts       # API key validation
│   │   └── rate-limit.ts # Rate limiting
│   ├── db/
│   │   ├── schema.ts     # Database schema
│   │   └── index.ts      # DB connection
│   └── utils/
│       └── helpers.ts
├── tests/
├── package.json
├── tsconfig.json
├── .env.example
└── README.md
```

## Database Schema

### api_keys
- id (uuid)
- key (string, hashed)
- key_prefix (string, first 8 chars for display)
- user_email (string)
- plan (string: free/starter/pro)
- requests_this_month (int)
- created_at
- last_used_at

### requests_log
- id (uuid)
- api_key_id (foreign key)
- spam (boolean)
- score (float)
- created_at

## Environment Variables
```
OPENAI_API_KEY=sk-...
DATABASE_URL=./data/spam-filter.db
PORT=3000
```

## Deployment Target
- Fly.io, Railway, or Render (easy Node.js hosting)
- Should work with `npm start`

## Success Criteria
1. API responds in <500ms for most requests
2. Spam detection accuracy >90%
3. Clean, documented code
4. Ready to deploy
5. README with setup instructions

## Out of Scope (for now)
- Payment integration (add later)
- User registration UI (just generate keys via API/CLI for now)
- WordPress plugin (separate project later)

## Example Test Cases

### Should detect as SPAM:
- "Buy cheap viagra now! Best prices at http://spam.com"
- "Congratulations! You've won $1,000,000. Click here to claim."
- "SEO services - get #1 ranking on Google guaranteed!"
- Random gibberish with links
- Submissions with disposable emails

### Should NOT detect as spam:
- "Hi, I'm interested in your services. Can you tell me more about pricing?"
- "I found a bug on your website. The contact form doesn't work on mobile."
- "Thanks for the great product! Quick question about..."

## Build Instructions
1. Set up the project with TypeScript
2. Implement the spam detection logic (quick checks first, then AI)
3. Add API key management
4. Add rate limiting
5. Write tests
6. Create deployment config
7. Write comprehensive README

Get it working end-to-end, then we can iterate!
