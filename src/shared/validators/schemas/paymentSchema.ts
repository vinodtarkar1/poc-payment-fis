import { z } from 'zod';

// Payment Data Schema
export const PaymentDataSchema = z.object({
  amount: z.number()
    .positive('Amount must be positive')
    .min(1, 'Amount must be at least 1'),
  currency: z.string()
    .length(3, 'Currency must be 3 characters (e.g., INR, USD)')
    .transform(val => val.toUpperCase()),
  userId: z.string()
    .min(1, 'User ID is required')
    .max(50, 'User ID too long'),
  orderId: z.string()
    .max(50, 'Order ID too long')
    .optional(),
  email: z.string()
    .email('Invalid email format')
    .min(1, 'Email is required'),
  phone: z.string()
    .min(10, 'Phone number must be at least 10 digits')
    .max(15, 'Phone number too long')
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format (use E.164 format, e.g., +919876543210)')    
}).strict();

// Payment Request Schema
export const PaymentRequestSchema = z.object({
  encryption: z.boolean({
    required_error: 'Encryption flag is required',
    invalid_type_error: 'Encryption must be a boolean'
  }),
  paymentData: PaymentDataSchema
}).strict();

// Token Request Schema
export const TokenRequestSchema = z.object({
  paymentData: PaymentDataSchema
});

// Validation Functions with Error Handling
export const validatePaymentRequest = (data: unknown) => {
  return PaymentRequestSchema.parse(data);
};

// export const validateTokenRequest = (data: unknown) => {
//   return TokenRequestSchema.parse(data);
// };

export const validateTokenRequest = (data: unknown) => {
  const schema = z.object({
    paymentData: PaymentDataSchema
  }).strict(); 
  return schema.parse(data);
};

// Safe Parse (returns result object instead of throwing)
export const safeValidatePaymentRequest = (data: unknown) => {
  return PaymentRequestSchema.safeParse(data);
};

export const safeValidateTokenRequest = (data: unknown) => {
  return TokenRequestSchema.safeParse(data);
};
