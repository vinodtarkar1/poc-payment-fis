import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import axios from 'axios';
import { SignJWT } from 'jose';
import { handleError } from '../shared/utils/errorHandler';
import { validateTokenRequest } from '../shared/validators/schemas/paymentSchema';
import { AppError } from '../shared/types';
import { safeLog, maskPII } from '../shared/utils/piiMasker';

const MOCK_BACKEND_URL = process.env.MOCK_BACKEND_URL || 'http://localhost:4000';
const JOSE_SECRET = new TextEncoder().encode(
  process.env.JOSE_SECRET || 'my-super-secret-jose-key-32chars!!'
);

export const handler = async (
  event: APIGatewayProxyEvent,
  context: Context
): Promise<APIGatewayProxyResult> => {
  try {
    console.log('Token Lambda triggered', {
      requestId: context.awsRequestId,
      functionName: context.functionName
    });

    // safeLog.info('Token Lambda triggered', {
    //   requestId: context.awsRequestId,
    //   paymentData: maskPII(paymentData)  // ← Masked
    // });

    if (!event.body) {
      throw new AppError('Request body is required', 400, 'MISSING_BODY');
    }

    const body = JSON.parse(event.body);
    const validatedData = validateTokenRequest(body);
    const { paymentData } = validatedData;

    safeLog.info('Step 1: Fetching OAuth token...');

    const tokenRes = await axios.post(
      `${MOCK_BACKEND_URL}/oauth/token`,
      {
        client_id: 'poc-client',
        client_secret: 'poc-secret',
        grant_type: 'client_credentials'
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 5000
      }
    );

    const accessToken = tokenRes.data.access_token;

    safeLog.info('OAuth token received', {
      token: accessToken  // ← Auto-masked
    });

    safeLog.info('Step 2: Signing payload with JOSE...', {
      paymentData: maskPII(paymentData)  // ← Masked
    });
    const signedToken = await new SignJWT({ paymentData })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .setIssuer('token-lambda')
      .setAudience('mock-backend')
      .sign(JOSE_SECRET);

    safeLog.info('Step 3: Sending encrypted payload...');
    const response = await axios.post(
      `${MOCK_BACKEND_URL}/resources/payment`,
      { encryptedPayload: signedToken },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
          'x-source': 'token-lambda-encrypted'
        },
        timeout: 10000
      }
    );

    safeLog.info('Payment processed with encryption', {
      transactionId: response.data.transactionId,
      status: response.data.status
    });

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'x-request-id': context.awsRequestId
      },
      body: JSON.stringify({
        success: true,
        message: 'Payment processed with JOSE encryption',
        result: response.data,
        requestId: context.awsRequestId
      })
    };

  } catch (error) {
    const instance = event.path || '/api/v1/token';
    return handleError(error as Error, context, instance);
  }
};
