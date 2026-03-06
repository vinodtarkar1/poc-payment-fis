// Payment Data Interface
export interface PaymentData {
  amount: number;
  currency: string;
  userId: string;
  orderId?: string;
}

// Payment Request Interface
export interface PaymentRequest {
  encryption: boolean;
  paymentData: PaymentData;
}

// Payment Response Interface
export interface PaymentResponse {
  success: boolean;
  encryption: boolean;
  result: BackendPaymentResponse;
  requestId?: string;
}

// Backend Payment Response
export interface BackendPaymentResponse {
  success: boolean;
  transactionId: string;
  status: string;
  encrypted: boolean;
  paymentData: PaymentData;
  processedAt: string;
  mockBackend: boolean;
}

// Token Request Interface
export interface TokenRequest {
  paymentData: PaymentData;
}

// Token Response Interface
export interface TokenResponse {
  success: boolean;
  message: string;
  result: BackendPaymentResponse;
  requestId?: string;
}
