import * as dotenv from 'dotenv';
dotenv.config();

export const ENV = {
  MOCK_BACKEND_URL: process.env.MOCK_BACKEND_URL || 'http://localhost:4000',
  TOKEN_LAMBDA_URL: process.env.TOKEN_LAMBDA_URL || 'http://localhost:3000/dev/token',
  JOSE_SECRET: process.env.JOSE_SECRET || 'my-super-secret-jose-key-32chars!!',
  JWT_SECRET: process.env.JWT_SECRET || 'mock-backend-jwt-secret-key-2024',
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  
  // OAuth Credentials
  CLIENT_ID: process.env.CLIENT_ID || 'poc-client',
  CLIENT_SECRET: process.env.CLIENT_SECRET || 'poc-secret',
  
  // Timeouts (ms)
  HTTP_TIMEOUT: parseInt(process.env.HTTP_TIMEOUT || '10000'),
  OAUTH_TIMEOUT: parseInt(process.env.OAUTH_TIMEOUT || '5000'),
} as const;
