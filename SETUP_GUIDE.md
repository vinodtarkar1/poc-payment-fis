# Complete Project Setup Guide

This project structure has been created. To complete the setup:

## 1. Core Files Created ✓

- ✓ package.json
- ✓ tsconfig.json  
- ✓ serverless.yml
- ✓ README.md
- ✓ Shared types (error, payment, auth)
- ✓ Config files (errorCodes, env)

## 2. Files You Need to Add

Copy from previous `poc-project-typescript-fis.zip`:

### Payment Lambda:
```
src/payment-lambda/handler.ts  (from src/lambdas/paymentLambda.ts)
```

### Token Lambda:
```
src/token-lambda/handler.ts  (from src/lambdas/tokenLambda.ts)
```

### Shared Utilities:
```
src/shared/utils/errorHandler.ts  (from src/utils/errorHandler.ts)
src/shared/validators/schemas/paymentSchema.ts  (from src/validators/paymentValidator.ts)
```

### Mock Backend:
```
Copy entire mock-backend/ folder from previous zip
```

## 3. Quick Migration Commands

From your previous project directory:

```bash
# Copy payment lambda
cp poc-project-ts/src/lambdas/paymentLambda.ts poc-payment-fis/src/payment-lambda/handler.ts

# Copy token lambda  
cp poc-project-ts/src/lambdas/tokenLambda.ts poc-payment-fis/src/token-lambda/handler.ts

# Copy error handler
cp poc-project-ts/src/utils/errorHandler.ts poc-payment-fis/src/shared/utils/errorHandler.ts

# Copy validators
cp poc-project-ts/src/validators/paymentValidator.ts poc-payment-fis/src/shared/validators/schemas/paymentSchema.ts

# Copy mock backend
cp -r poc-project-ts/mock-backend/* poc-payment-fis/mock-backend/
```

## 4. Update Import Paths

In handler files, update imports:
```typescript
// Old
import { ... } from '../utils/errorHandler';

// New  
import { ... } from '@shared/utils/errorHandler';
```

## 5. Install & Run

```bash
npm install
cd mock-backend && npm install && cd ..
npm run build
npm start
```

## File Structure Reference

```
poc-payment-fis/
├── src/
│   ├── payment-lambda/
│   │   └── handler.ts          ← Main payment lambda
│   ├── token-lambda/
│   │   └── handler.ts          ← Main token lambda
│   └── shared/
│       ├── types/              ← ✓ Created
│       ├── utils/              ← Need errorHandler.ts
│       ├── config/             ← ✓ Created
│       └── validators/         ← Need schemas
└── mock-backend/               ← Copy from previous project
```
