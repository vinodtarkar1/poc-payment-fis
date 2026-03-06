// OAuth Request Interface
export interface OAuthRequest {
  client_id: string;
  client_secret: string;
  grant_type?: string;
}

// OAuth Response Interface
export interface OAuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

// JWT Payload Interface
export interface JWTPayload {
  client_id: string;
  scope: string;
  grant_type: string;
  iat?: number;
  exp?: number;
}

// JOSE Payload Interface
export interface JOSEPayload {
  paymentData: any;
  iat?: number;
  exp?: number;
  iss?: string;
  aud?: string;
}
