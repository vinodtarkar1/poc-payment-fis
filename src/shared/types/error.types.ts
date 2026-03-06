// FIS Error Types
export interface FISErrorDetail {
  code: string;
  message: string;
  field?: string;
}

export interface FISErrorResponse {
  type: string;
  title: string;
  status: number;
  details: FISErrorDetail[];
  instance: string;
}

// FIS Error Type URNs
export enum FISErrorType {
  API_VALIDATION = 'urn:doneplatform:doneb:error:api-validation',
  SYSTEM_VALIDATION = 'urn:doneplatform:doneb:error:system-validation',
  TECHNICAL = 'urn:doneplatform:doneb:error:technical',
  AUTHENTICATION = 'urn:doneplatform:doneb:error:authentication'
}

// Custom Error Class
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode?: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 500,
    errorCode?: string,
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = isOperational;
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}
