import { APIGatewayProxyResult, Context } from 'aws-lambda';
import { AppError, FISErrorResponse, FISErrorDetail, FISErrorType } from '../types';
import { ZodError } from 'zod';
import { safeLog } from './piiMasker';

export const fisErrorResponse = (
  statusCode: number,
  title: string,
  type: FISErrorType | string,
  details: FISErrorDetail[],
  instance: string
): APIGatewayProxyResult => {
  const response: FISErrorResponse = {
    type,
    title,
    status: statusCode,
    details,
    instance
  };

  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(response)
  };
};

export const handleError = (
  error: Error | AppError | ZodError | any,
  context?: Context,
  instance?: string
): APIGatewayProxyResult => {

  const apiInstance = instance || '/api/v1/payment';
  const requestId = context?.awsRequestId;

  // console.error('Error occurred in Lambda', {
  //   name: error.name,
  //   message: error.message,
  //   stack: error.stack,
  //   requestId,
  //   functionName: context?.functionName
  // });

  safeLog.error('Error occurred in Lambda', {
    name: error.name,
    message: error.message,
    stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    requestId,
    functionName: context?.functionName
  });

  // ═══════════════════════════════════════════
  // 1. API Validation Error (HTTP 400)
  // Missing or invalid request fields
  // ═══════════════════════════════════════════
  if (error instanceof ZodError) {
    const details: FISErrorDetail[] = error.errors.map(e => ({
      code: `DONEB-0${String(Math.floor(Math.random() * 9000) + 1000)}`,
      message: e.message,
      field: e.path.join('.') || undefined
    }));

    return fisErrorResponse(
      400,
      'API - PositivePayIssues - Validation failed',
      FISErrorType.API_VALIDATION,
      details,
      apiInstance
    );
  }

  // ═══════════════════════════════════════════
  // 2. System Validation Error (HTTP 422)
  // Business logic failures
  // ═══════════════════════════════════════════
  if (error instanceof AppError && error.statusCode === 422) {
    const details: FISErrorDetail[] = [{
      code: error.errorCode || 'SYS-00902',
      message: error.message
    }];

    return fisErrorResponse(
      422,
      'API - PositivePayIssues - Host validation failed',
      FISErrorType.SYSTEM_VALIDATION,
      details,
      `${apiInstance}/downstream`
    );
  }

  // ═══════════════════════════════════════════
  // 3. Technical Error (HTTP 503)
  // Downstream service unavailable
  // ═══════════════════════════════════════════
  if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
    const details: FISErrorDetail[] = [{
      code: 'DONEB-80020',
      message: 'Failed to connect to backend service'
    }];

    return fisErrorResponse(
      503,
      'API - PositivePayIssues - Downstream service unavailable',
      FISErrorType.TECHNICAL,
      details,
      `${apiInstance}/downstream`
    );
  }

  // External API errors (Axios)
  if (error.response && error.response.status >= 500) {
    const details: FISErrorDetail[] = [{
      code: 'DONEB-80020',
      message: error.response.data?.message || 'External service unavailable'
    }];

    return fisErrorResponse(
      503,
      'API - PositivePayIssues - Downstream service unavailable',
      FISErrorType.TECHNICAL,
      details,
      `${apiInstance}/downstream`
    );
  }

  // ═══════════════════════════════════════════
  // 4. Authentication Error (HTTP 401)
  // Token/Auth failures
  // ═══════════════════════════════════════════
  if (
    error.name === 'JsonWebTokenError' ||
    error.name === 'TokenExpiredError' ||
    error.code === 'ERR_JWT_EXPIRED' ||
    error.code === 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED' ||
    (error instanceof AppError && error.statusCode === 401)
  ) {
    const details: FISErrorDetail[] = [{
      code: 'AUTH-401',
      message: error.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid or missing authentication token'
    }];

    return fisErrorResponse(
      401,
      'API - PositivePayIssues - Authentication failed',
      FISErrorType.AUTHENTICATION,
      details,
      apiInstance
    );
  }

  // ═══════════════════════════════════════════
  // Other Custom AppErrors
  // ═══════════════════════════════════════════
  if (error instanceof AppError) {
    const details: FISErrorDetail[] = [{
      code: error.errorCode || 'APP-ERROR',
      message: error.message
    }];

    const errorType = error.statusCode === 400
      ? FISErrorType.API_VALIDATION
      : error.statusCode === 422
        ? FISErrorType.SYSTEM_VALIDATION
        : FISErrorType.TECHNICAL;

    return fisErrorResponse(
      error.statusCode,
      `API - PositivePayIssues - ${error.errorCode || 'Error'}`,
      errorType,
      details,
      apiInstance
    );
  }

  // ═══════════════════════════════════════════
  // 5. Unknown Internal Errors (HTTP 500)
  // ═══════════════════════════════════════════
  const details: FISErrorDetail[] = [{
    code: 'SYS-INTERNAL-500',
    message: process.env.NODE_ENV === 'development'
      ? error.message || 'Internal server error'
      : 'An unexpected error occurred'
  }];

  return fisErrorResponse(
    500,
    'API - PositivePayIssues - Internal server error',
    'urn:doneplatform:doneb:error:internal',
    details,
    apiInstance
  );
};
