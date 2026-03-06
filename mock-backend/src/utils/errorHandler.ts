import { FastifyInstance, FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';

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

export const setupErrorHandler = (fastify: FastifyInstance): void => {
  // Global error handler
  fastify.setErrorHandler((error: FastifyError | AppError | ZodError, request: FastifyRequest, reply: FastifyReply) => {
    fastify.log.error({
      error: error.message,
      stack: error.stack,
      url: request.url,
      method: request.method
    });

    // Zod Validation Errors
    if (error instanceof ZodError) {
      const firstError = error.errors[0];
      const errorMessage = firstError.path.length > 0
        ? `${firstError.path.join('.')}: ${firstError.message}`
        : firstError.message;

      return reply.status(400).send({
        success: false,
        error: 'Validation Error',
        message: errorMessage,
        details: error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message
        }))
      });
    }

    // Fastify Validation Errors
    if ('validation' in error && error.validation) {
      return reply.status(400).send({
        success: false,
        error: 'Validation Error',
        message: error.message,
        details: error.validation
      });
    }

    // Custom AppError
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        success: false,
        error: error.message,
        ...(error.errorCode && { errorCode: error.errorCode })
      });
    }

    // JWT Errors
    if (error.name === 'UnauthorizedError' || error.statusCode === 401) {
      return reply.status(401).send({
        success: false,
        error: 'Unauthorized',
        message: 'Invalid or missing token'
      });
    }

    // JOSE Errors
    if ('code' in error) {
      const joseError = error as any;
      if (joseError.code === 'ERR_JWT_EXPIRED') {
        return reply.status(401).send({
          success: false,
          error: 'Token expired',
          errorCode: 'JWT_EXPIRED'
        });
      }

      if (joseError.code === 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED') {
        return reply.status(401).send({
          success: false,
          error: 'Invalid token signature',
          errorCode: 'INVALID_SIGNATURE'
        });
      }
    }

    // Default 500
    const statusCode = error.statusCode || 500;
    return reply.status(statusCode).send({
      success: false,
      error: 'Internal Server Error',
      ...(process.env.NODE_ENV === 'development' && { message: error.message })
    });
  });

  // 404 handler
  fastify.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
    reply.status(404).send({
      success: false,
      error: 'Not Found',
      message: `Route ${request.method} ${request.url} not found`
    });
  });
};
