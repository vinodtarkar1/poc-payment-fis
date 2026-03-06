# POC Payment FIS - Production Ready

TypeScript-based payment processing POC with FIS-compliant error handling, JOSE encryption, and microservices architecture.

## Architecture

### System Overview

See [`docs/ARCHITECTURE.mmd`](docs/ARCHITECTURE.mmd) — system flowchart showing all components, encryption decision branch, JOSE signing, OAuth flow, and payment processing.

### Sequence Diagram

See [`docs/SEQUENCE.mmd`](docs/SEQUENCE.mmd) — full request lifecycle for both the encrypted and non-encrypted payment flows.

> Render these files at [mermaid.live](https://mermaid.live) or open them in any Mermaid-compatible viewer (VS Code extension, GitHub, Notion, etc.).

## Folder Structure

```
poc-payment-fis/
├── src/
│   ├── payment-lambda/     ← Payment processing service
│   ├── token-lambda/       ← JOSE encryption service  
│   └── shared/             ← Common utilities
├── mock-backend/           ← Fastify backend
├── tests/                  ← Unit + Integration tests
└── docs/                   ← Documentation
```

## Quick Start

### 1. Install Dependencies

```bash
# Lambda
npm install

# Mock Backend
cd mock-backend
npm install
cd ..
```

### 2. Configure Environment

Create `.env` at the project root and `mock-backend/.env` using the values from the [Environment Variables](#environment-variables) section below.

### 3. Build

```bash
npm run build
```

### 4. Run

**Terminal 1 - Mock Backend:**
```bash
cd mock-backend
npm run dev
```

**Terminal 2 - Lambdas:**
```bash
npm start
```

## Testing

```bash
# Unit tests
npm test

# Watch mode
npm run test:watch
```

## FIS Error Standards

Implements 4 FIS error types:

| Type | HTTP | Example |
|---|---|---|
| API Validation | 400 | Missing/invalid fields |
| System Validation | 422 | Business rules failed |
| Technical Error | 503 | Service unavailable |
| Authentication | 401 | Token expired |

## Environment Variables

Copy and configure the `.env` files before running:

**Root `.env`** (for lambdas):
```bash
# Server
NODE_ENV=development
LOG_LEVEL=info

# Mock Backend
MOCK_BACKEND_URL=http://localhost:4000

# Token Lambda
TOKEN_LAMBDA_URL=http://localhost:3000/dev/token

# JOSE / JWT Secrets
JOSE_SECRET=my-super-secret-jose-key-32chars!!
JWT_SECRET=mock-backend-jwt-secret-key-2024

# OAuth Credentials
CLIENT_ID=poc-client
CLIENT_SECRET=poc-secret

# Timeouts (ms)
HTTP_TIMEOUT=10000
OAUTH_TIMEOUT=5000
```

**`mock-backend/.env`** (for the Fastify server):
```bash
# Server
NODE_ENV=development
PORT=4000

# JWT Secret
JWT_SECRET=mock-backend-jwt-secret-key-2024

# OAuth Credentials
CLIENT_ID=poc-client
CLIENT_SECRET=poc-secret
```

> `.env` files are listed in `.gitignore` and will not be committed.

## API Endpoints

**Payment Lambda:**
```
POST http://localhost:3000/dev/payment
```

**Token Lambda:**
```
POST http://localhost:3000/dev/token
```

**Mock Backend:**
```
POST http://localhost:4000/oauth/token
POST http://localhost:4000/resources/payment
GET  http://localhost:4000/health
```

## Documentation

See `docs/` folder for:
- `API_USAGE.md` - API usage examples
- `ARCHITECTURE.mmd` - System flowchart (Mermaid)
- `SEQUENCE.mmd` - Request sequence diagram (Mermaid)
- `lambda-openapi-spec.yml` - OpenAPI spec for lambdas
- `swagger-ui.html` - Swagger UI

## Scripts

```bash
npm run build      # Compile TypeScript
npm run watch      # Watch mode
npm start          # Build + start serverless
npm test           # Run tests
npm run clean      # Remove build files
npm run deploy     # Deploy to AWS
```

## Tech Stack

- **TypeScript** 5.3+
- **Zod** - Runtime validation
- **JOSE** - JSON encryption (HS256)
- **Fastify** - Backend framework
- **Serverless Framework** - Lambda deployment
- **Jest** - Testing

## License

ISC
