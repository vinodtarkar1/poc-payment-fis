import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { jwtVerify } from 'jose';
import { AppError } from '../utils/errorHandler';
import { safeLog, maskPII } from '../utils/piiMasker';  // ✅ Already imported

const JOSE_SECRET = new TextEncoder().encode(
  process.env.JOSE_SECRET || 'my-super-secret-jose-key-32chars!!'
);

interface PaymentData {
  amount: number;
  currency: string;
  userId: string;
  orderId?: string;
}

interface EncryptedPayload {
  encryptedPayload: string;
}

type PaymentRequestBody = PaymentData | EncryptedPayload;

function isEncryptedPayload(body: any): body is EncryptedPayload {
  return 'encryptedPayload' in body && typeof body.encryptedPayload === 'string';
}

function processPayment(paymentData: PaymentData, wasEncrypted: boolean) {
  // Validation
  if (!paymentData.amount || !paymentData.currency || !paymentData.userId) {
    throw new AppError(
      'Missing required fields: amount, currency, userId',
      400,
      'MISSING_REQUIRED_FIELDS'
    );
  }

  // ✅ Log with masked PII
  safeLog.info('Processing payment', {
    paymentData: paymentData,
    wasEncrypted
  });

  const transactionId = `TXN-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  return {
    success: true,
    transactionId,
    status: 'PROCESSED',
    encrypted: wasEncrypted,
    paymentData,
    processedAt: new Date().toISOString(),
    mockBackend: true
  };
}

export default async function resourceRoutes(fastify: FastifyInstance) {
  // Auth Middleware
  fastify.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
      const user = request.user as any;
      
      // ✅ Changed: Use safeLog instead of fastify.log
      safeLog.info('Client authenticated', {
        clientId: user.client_id  // Will be masked if it's PII
      });
      
    } catch (err) {
      throw new AppError('Valid Bearer token required', 401, 'UNAUTHORIZED');
    }
  });

  // POST /resources/payment
  fastify.post<{ Body: PaymentRequestBody }>(
    '/payment',
    {
      schema: {
        tags: ['Payment'],
        summary: 'Process Payment at Mock Backend',
        description: 'Protected endpoint. Accepts encrypted (JOSE) or plain payment payload.',
        security: [{ BearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            encryptedPayload: { type: 'string' },
            amount: { type: 'number' },
            currency: { type: 'string' },
            userId: { type: 'string' },
            orderId: { type: 'string' }
          }
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              transactionId: { type: 'string' },
              status: { type: 'string' },
              encrypted: { type: 'boolean' },
              processedAt: { type: 'string' },
              mockBackend: { type: 'boolean' }
            }
          }
        }
      }
    },
    async (request: FastifyRequest<{ Body: PaymentRequestBody }>, reply: FastifyReply) => {
      const body = request.body;

      // ✅ Changed: Use safeLog
      safeLog.info('Payment request received at mock backend');

      // Check if encrypted payload
      if (isEncryptedPayload(body)) {
        // ✅ Changed: Use safeLog with masked token
        safeLog.info('Encrypted payload received', {
          encryptedPayload: body.encryptedPayload  // Auto-masked (abc...xyz)
        });

        try {
          const { payload } = await jwtVerify(body.encryptedPayload, JOSE_SECRET, {
            issuer: 'token-lambda',
            audience: 'mock-backend'
          });

          // ✅ Changed: Use safeLog
          safeLog.info('JOSE token verified successfully');

          const paymentData = payload.paymentData as PaymentData;
          
          // ✅ Log decrypted data with masking
          safeLog.info('Decrypted payment data', {
            paymentData: paymentData // userId, email masked
          });
          
          const result = processPayment(paymentData, true);

          return reply.status(200).send(result);
          
        } catch (err: any) {
          // ✅ Changed: Use safeLog.error
          safeLog.error('JOSE verification failed', {
            error: err.message,
            code: err.code
          });
          
          throw new AppError(
            'Invalid encrypted payload',
            400,
            'JOSE_VERIFICATION_FAILED'
          );
        }
      } else {
        // Plain payload
        // ✅ Changed: Use safeLog with masked data
        safeLog.info('Plain payload received', {
          paymentData: body as PaymentData // userId masked
        });
        
        const result = processPayment(body as PaymentData, false);
        return reply.status(200).send(result);
      }
    }
  );
}