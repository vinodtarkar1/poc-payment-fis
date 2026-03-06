# POC Payment FIS - Demo Guide

A walkthrough of the key technical pillars: **Serverless Setup**, **Zod Validation**, **PII Masking**, **Loggers**, and **Payment Workflow**.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [serverless.yml — Infrastructure Setup](#2-serverlessyml--infrastructure-setup)
3. [Zod Validation](#3-zod-validation)
4. [PII Masking](#4-pii-masking)
5. [Loggers](#5-loggers)
6. [Payment Workflow](#6-payment-workflow)
7. [End-to-End Demo Flow](#7-end-to-end-demo-flow)

---

## 1. Project Overview

```
poc-payment-fis/
├── serverless.yml                          # Lambda + API Gateway config
├── src/
│   ├── payment-lambda/handler.ts           # POST /payment entry point
│   ├── token-lambda/handler.ts             # POST /token entry point
│   └── shared/
│       ├── utils/piiMasker.ts              # PII masking + safeLog (Powertools)
│       ├── validators/schemas/
│       │   └── paymentSchema.ts            # Zod schemas
│       ├── types/                          # TypeScript interfaces
│       └── config/
│           └── errorCodes.ts              # Standardised error codes
└── mock-backend/src/
    ├── server.ts                           # Fastify mock server (port 4000)
    ├── routes/auth.ts                      # POST /oauth/token
    ├── routes/resources.ts                 # POST /resources/payment
    └── utils/piiMasker.ts                  # PII masking + Winston logger
```

**Two runtimes run together:**

| Component | Port | Tech |
|---|---|---|
| Serverless Offline (Lambdas) | 3000 | Node 18, AWS Lambda Powertools |
| Mock Backend | 4000 | Fastify, Winston |

---

## 2. serverless.yml — Infrastructure Setup

**File:** `serverless.yml`

```yaml
service: poc-payment-fis

provider:
  name: aws
  runtime: nodejs18.x
  stage: ${opt:stage, 'dev'}
  region: ap-south-1
  environment:
    MOCK_BACKEND_URL: ${env:MOCK_BACKEND_URL, 'http://localhost:4000'}
    JOSE_SECRET: ${env:JOSE_SECRET, 'my-super-secret-jose-key-32chars!!'}
    JWT_SECRET: ${env:JWT_SECRET, 'mock-backend-jwt-secret-key-2024'}
    NODE_ENV: ${env:NODE_ENV, 'development'}
    LOG_LEVEL: ${env:LOG_LEVEL, 'info'}

plugins:
  - serverless-offline        # Runs lambdas locally on port 3000

custom:
  serverless-offline:
    httpPort: 3000
    host: 0.0.0.0

functions:
  payment:
    handler: .build/payment-lambda/handler.handler
    timeout: 30
    memorySize: 512
    events:
      - http:
          path: /payment
          method: post
          cors: true
    environment:
      TOKEN_LAMBDA_URL: http://localhost:3000/dev/token   # internal lambda call

  token:
    handler: .build/token-lambda/handler.handler
    timeout: 30
    memorySize: 512
    events:
      - http:
          path: /token
          method: post
          cors: true
```

### Key Points

- **`${opt:stage, 'dev'}`** — stage defaults to `dev`, overridable via CLI (`--stage prod`).
- **`${env:VAR, 'default'}`** — reads from `.env` with a fallback value.
- **`serverless-offline`** — emulates API Gateway locally so both lambdas are reachable via HTTP.
- **`TOKEN_LAMBDA_URL`** — the payment lambda calls the token lambda internally over HTTP (simulating a real Lambda invocation).

---

## 3. Zod Validation

**File:** `src/shared/validators/schemas/paymentSchema.ts`

Zod provides runtime type safety at the API boundary — it parses and validates the raw request body before any business logic runs.

### Schemas

```typescript
import { z } from 'zod';

// Core payment data fields
const PaymentDataSchema = z.object({
  amount:   z.number().positive().min(1),
  currency: z.string().length(3).transform(val => val.toUpperCase()),  // auto-uppercase
  userId:   z.string().min(1).max(50),
  orderId:  z.string().max(50).optional(),
  email:    z.string().email(),
  phone:    z.string()
              .min(10).max(15)
              .regex(/^\+?[1-9]\d{1,14}$/, 'E.164 format required')
}).strict();   // rejects unknown fields

// POST /payment request body
const PaymentRequestSchema = z.object({
  encryption: z.boolean({
    required_error: 'Encryption flag is required'
  }),
  paymentData: PaymentDataSchema
}).strict();

// POST /token request body
const TokenRequestSchema = z.object({
  paymentData: PaymentDataSchema
}).strict();
```

### Validation Functions

```typescript
// Throws ZodError on failure (caught by global error handler)
export const validatePaymentRequest = (data: unknown) =>
  PaymentRequestSchema.parse(data);

// Returns { success, data } or { success, error } — never throws
export const safeValidatePaymentRequest = (data: unknown) =>
  PaymentRequestSchema.safeParse(data);
```

### Usage in Lambda

```typescript
// src/payment-lambda/handler.ts
const body = JSON.parse(event.body);
const validatedData = validatePaymentRequest(body);  // throws 400 if invalid
const { encryption, paymentData } = validatedData;   // fully typed after this
```

### Example Validation Errors

| Invalid Input | Zod Error |
|---|---|
| `amount: -5` | "Amount must be positive" |
| `currency: "USDD"` | "Currency must be 3 characters" |
| `email: "notanemail"` | "Invalid email format" |
| `phone: "123"` | "Phone number must be at least 10 digits" |
| `{ extra: "field" }` | "Unrecognized key(s): extra" |
| Missing `encryption` | "Encryption flag is required" |

---

## 4. PII Masking

PII masking ensures sensitive data **never appears in logs** in plaintext.

### Masked Fields

```
userId, email, phone, phoneNumber, cardNumber, cvv, ssn,
accountNumber, password, token, accessToken, refreshToken, secret
```

### How It Works

**File:** `src/shared/utils/piiMasker.ts`
**File:** `mock-backend/src/utils/piiMasker.ts`

```typescript
// 1. Field detection — case-insensitive substring match
const shouldMask = (key: string): boolean =>
  PII_FIELDS.some(field => key.toLowerCase().includes(field.toLowerCase()));

// 2. Type-aware masking
export const maskValue = (key: string, value: string): string => {
  if (key.includes('email'))   return 'j***n@g***.com';       // u***@d***.tld
  if (key.includes('phone'))   return '***-***-1234';          // last 4 visible
  if (key.includes('card'))    return '****-****-****-9010';   // last 4 visible
  if (key.includes('cvv'))     return '***';
  if (key.includes('ssn'))     return '***-**-1234';           // last 4 visible
  if (key.includes('token') || key.includes('secret') || key.includes('password'))
                                return 'abc........xyz';        // first 3 + last 3
  if (key.includes('account')) return '****1234';              // last 4 visible
  if (key.includes('userid'))  return 'u***r2';                // first + last 2
  return `${value[0]}***${value[value.length - 1]}`;           // default
};

// 3. Recursive object traversal
export const maskPII = <T>(data: T): T => {
  // handles nested objects and arrays automatically
};
```

### Masking Examples

```typescript
maskPII({
  email:       'john.doe@gmail.com',   // => 'j***e@g***.com'
  phone:       '+919876543210',        // => '***-***-3210'
  cardNumber:  '4111111111119010',     // => '****-****-****-9010'
  cvv:         '123',                  // => '***'
  ssn:         '123-45-6789',          // => '***-**-6789'
  accessToken: 'eyJhbGci...xyz',       // => 'eyJ........xyz'
  userId:      'user_1234',            // => 'u***34'
  amount:      500,                    // => 500  (not masked)
  currency:    'INR'                   // => 'INR' (not masked)
})
```

### safeLog Wrapper

`safeLog` automatically applies `maskPII` before every log call:

```typescript
export const safeLog = {
  info:  (msg, data?) => logger.info(msg,  data ? maskPII(data) : undefined),
  error: (msg, data?) => logger.error(msg, data ? maskPII(data) : undefined),
  warn:  (msg, data?) => logger.warn(msg,  data ? maskPII(data) : undefined),
  debug: (msg, data?) => logger.debug(msg, data ? maskPII(data) : undefined),
};

// Usage — no manual masking needed:
safeLog.info('Request validated', { paymentData });   // PII auto-masked
```

---

## 5. Loggers

Two different loggers are used — one per runtime.

### Lambda Logger — AWS Lambda Powertools

**Used in:** `src/payment-lambda/`, `src/token-lambda/`

```typescript
import { Logger } from '@aws-lambda-powertools/logger';

const powertoolsLogger = new Logger({
  serviceName: process.env.POWERTOOLS_SERVICE_NAME || 'poc-payment-fis',
  logLevel: process.env.LOG_LEVEL || 'INFO',
});
```

**Output format (JSON for CloudWatch):**
```json
{
  "level": "INFO",
  "message": "Payment Lambda triggered",
  "service": "poc-payment-fis",
  "timestamp": "2026-03-06T10:00:00.000Z",
  "requestId": "abc-123",
  "functionName": "poc-payment-fis-dev-payment"
}
```

**Why Powertools?**
- Native CloudWatch JSON format
- Automatic Lambda context injection (requestId, functionName)
- Structured log levels configurable via `LOG_LEVEL` env var

---

### Mock Backend Logger — Winston

**Used in:** `mock-backend/src/`

```typescript
import { createLogger, format, transports } from 'winston';

export const winstonLogger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    process.env.NODE_ENV === 'development'
      ? combine(logFormat, colorize({ all: true }))   // pretty + colors
      : format.json()                                  // JSON in production
  ),
  transports: [new transports.Console()]
});
```

**Dev output (colorized, human-readable):**
```
2026-03-06 10:00:01 [WINSTON] [INFO] Mock Backend FIS Started {"server":"http://localhost:4000","docs":"http://localhost:4000/docs"}
```

**Production output (JSON):**
```json
{ "level": "info", "message": "Mock Backend FIS Started", "timestamp": "2026-03-06 10:00:01" }
```

---

### Log Level Control

Set `LOG_LEVEL` in `.env` or `serverless.yml`:

| Level | When to use |
|---|---|
| `debug` | Development — verbose request/response details |
| `info` | Default — key workflow steps |
| `warn` | Non-critical issues |
| `error` | Exceptions and failures |

---

## 6. Payment Workflow

There are two code paths depending on the `encryption` flag in the request.

### Path A — Without Encryption (`encryption: false`)

```
Client
  │
  ▼
POST /payment (payment-lambda)
  │  1. Parse & Zod-validate request body
  │  2. safeLog.info → PII auto-masked
  │
  ├──► POST /oauth/token (mock-backend :4000)
  │      client_id + client_secret → JWT access_token
  │
  └──► POST /resources/payment (mock-backend :4000)
         Headers: Authorization: Bearer <token>
                  x-source: payment-lambda-no-encryption
         Body: raw paymentData (plain JSON)
           │
           └── Returns: { transactionId, status, encrypted: false }
```

### Path B — With Encryption (`encryption: true`)

```
Client
  │
  ▼
POST /payment (payment-lambda)
  │  1. Parse & Zod-validate request body
  │  2. Delegates to token-lambda via HTTP
  │
  ▼
POST /token (token-lambda)
  │  1. Zod-validate token request
  │
  ├──► POST /oauth/token (mock-backend :4000)
  │      → JWT access_token
  │
  ├──► JOSE SignJWT (HS256, 1h expiry)
  │      Payload: { paymentData }
  │      Claims: iss=token-lambda, aud=mock-backend
  │      → signed JWT token
  │
  └──► POST /resources/payment (mock-backend :4000)
         Headers: Authorization: Bearer <token>
                  x-source: token-lambda-encrypted
         Body: { encryptedPayload: <signed JWT> }
           │
           └── Returns: { transactionId, status, encrypted: true }
```

### Request / Response Examples

**POST http://localhost:3000/dev/payment**

Request (no encryption):
```json
{
  "encryption": false,
  "paymentData": {
    "amount": 500,
    "currency": "inr",
    "userId": "user_1234",
    "orderId": "order_abc",
    "email": "john.doe@gmail.com",
    "phone": "+919876543210"
  }
}
```

Request (with encryption):
```json
{
  "encryption": true,
  "paymentData": {
    "amount": 1500,
    "currency": "USD",
    "userId": "user_5678",
    "email": "jane@example.com",
    "phone": "+15551234567"
  }
}
```

Response (both paths):
```json
{
  "success": true,
  "encryption": true,
  "result": {
    "transactionId": "TXN-1709718001234",
    "status": "SUCCESS",
    "encrypted": true,
    "processedAt": "2026-03-06T10:00:01.000Z"
  },
  "requestId": "aws-request-id-abc123"
}
```

---

## 7. End-to-End Demo Flow

### Step 1 — Start Both Servers

```bash
# Terminal 1: Start mock backend (port 4000)
cd mock-backend
npm run dev

# Terminal 2: Start Serverless Offline (port 3000)
npm run offline
```

### Step 2 — Health Check

```bash
curl http://localhost:4000/health
```

### Step 3 — Test Without Encryption

```bash
curl -X POST http://localhost:3000/dev/payment \
  -H "Content-Type: application/json" \
  -d '{
    "encryption": false,
    "paymentData": {
      "amount": 500,
      "currency": "INR",
      "userId": "user_1234",
      "email": "john@example.com",
      "phone": "+919876543210"
    }
  }'
```

### Step 4 — Test With Encryption

```bash
curl -X POST http://localhost:3000/dev/payment \
  -H "Content-Type: application/json" \
  -d '{
    "encryption": true,
    "paymentData": {
      "amount": 1500,
      "currency": "USD",
      "userId": "user_5678",
      "email": "jane@example.com",
      "phone": "+15551234567"
    }
  }'
```

### Step 5 — Observe PII-Safe Logs

Lambda terminal (Powertools JSON):
```
INFO  Payment Lambda triggered       { requestId: "abc-123" }
INFO  Request validated successfully { encryption: true, paymentData: { userId: "u***78", email: "j***e@e***.com", phone: "***-***-4567", amount: 1500, currency: "USD" } }
INFO  Processing with encryption     { paymentData: { userId: "u***78", ... } }
INFO  Payment processed successfully { transactionId: "TXN-...", status: "SUCCESS" }
```

Mock backend terminal (Winston, colorized):
```
2026-03-06 10:00:01 [WINSTON] [INFO] OAuth token issued  { client_id: "poc-client" }
2026-03-06 10:00:01 [WINSTON] [INFO] Payment processed   { encrypted: true, transactionId: "TXN-..." }
```

### Step 6 — Test Zod Validation Error

```bash
curl -X POST http://localhost:3000/dev/payment \
  -H "Content-Type: application/json" \
  -d '{
    "encryption": "yes",
    "paymentData": {
      "amount": -100,
      "currency": "USDD",
      "email": "not-an-email"
    }
  }'
```

Expected 400 response:
```json
{
  "success": false,
  "error": "Validation failed",
  "details": [
    "encryption: Expected boolean, received string",
    "paymentData.amount: Amount must be positive",
    "paymentData.currency: Currency must be 3 characters",
    "paymentData.email: Invalid email format",
    "paymentData.userId: Required",
    "paymentData.phone: Required"
  ]
}
```

---

## Summary

| Feature | Implementation | Location |
|---|---|---|
| Infrastructure | serverless.yml + serverless-offline | root |
| Request validation | Zod schemas with `.strict()` | `src/shared/validators/` |
| PII masking | `maskPII()` + `maskValue()` | `src/shared/utils/piiMasker.ts` |
| Lambda logging | AWS Lambda Powertools Logger | `src/shared/utils/piiMasker.ts` |
| Backend logging | Winston (pretty dev / JSON prod) | `mock-backend/src/utils/piiMasker.ts` |
| JOSE encryption | HS256 signed JWT via `jose` library | `src/token-lambda/handler.ts` |
| OAuth flow | Client credentials grant | `mock-backend/src/routes/auth.ts` |
