import { z } from 'zod';

// OAuth Request Schema
export const OAuthRequestSchema = z.object({
  client_id: z.string().min(1, 'Client ID is required'),
  client_secret: z.string().min(1, 'Client secret is required'),
  grant_type: z.string().optional()
});

export const validateOAuthRequest = (data: unknown) => {
  return OAuthRequestSchema.parse(data);
};

// Payment Data Schema
export const PaymentDataSchema = z.object({
  amount: z.number().positive('Amount must be positive'),
  currency: z.string().length(3, 'Currency must be 3 characters'),
  userId: z.string().min(1, 'User ID is required'),
  orderId: z.string().optional()
});

// Encrypted Payload Schema
export const EncryptedPayloadSchema = z.object({
  encryptedPayload: z.string().min(1, 'Encrypted payload is required')
});

// Plain or Encrypted Payment Request
export const PaymentRequestSchema = z.union([
  PaymentDataSchema,
  EncryptedPayloadSchema
]);

export const validatePaymentRequest = (data: unknown) => {
  return PaymentRequestSchema.parse(data);
};
