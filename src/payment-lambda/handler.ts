import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import axios from 'axios';
import { handleError } from '../shared/utils/errorHandler';
import { validatePaymentRequest } from '../shared/validators/schemas/paymentSchema';
import { PaymentResponse, AppError } from '../shared/types';
import { safeLog } from '../shared/utils/piiMasker';

const MOCK_BACKEND_URL = process.env.MOCK_BACKEND_URL || 'http://localhost:4000';
const TOKEN_LAMBDA_URL = process.env.TOKEN_LAMBDA_URL || 'http://localhost:3000/dev/token';

export const handler = async (
  event: APIGatewayProxyEvent,
  context: Context
): Promise<APIGatewayProxyResult> => {
  try {
    // console.log('Payment Lambda triggered', {
    //   requestId: context.awsRequestId,
    //   functionName: context.functionName
    // });

    safeLog.info('Payment Lambda triggered', {
      requestId: context.awsRequestId,
      functionName: context.functionName
    });


    if (!event.body) {
      throw new AppError('Request body is required', 400, 'MISSING_BODY');
    }
    const body = JSON.parse(event.body);
    const validatedData = validatePaymentRequest(body);
    const { encryption, paymentData } = validatedData;

    // console.log('Request validated successfully', {
    //   encryption,
    //   amount: paymentData.amount,
    //   currency: paymentData.currency
    // });
    
    // Mask PII before logging
    safeLog.info('Request validated successfully', {
      encryption,
      paymentData // ← PII masked here
    });

    let finalResponse;

    if (encryption === true) {
      //console.log('Processing with encryption → Token Lambda');

      safeLog.info('Processing with encryption → Token Lambda', {
        paymentData // ← PII masked
      });

      const tokenResponse = await axios.post(
        TOKEN_LAMBDA_URL,
        { paymentData },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000
        }
      );

      finalResponse = tokenResponse.data;

    } else {
      //console.log('Processing without encryption → OAuth + Mock Backend');

      safeLog.info('Processing without encryption → OAuth + Mock Backend', {
        paymentData  // ← PII masked
      });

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
      //console.log('OAuth token received');

      safeLog.info('OAuth token received', {
        token: accessToken  // ← Will be auto-masked (abc...xyz)
      });

      const response = await axios.post(
        `${MOCK_BACKEND_URL}/resources/payment`,
        paymentData,
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
            'x-source': 'payment-lambda-no-encryption'
          },
          timeout: 10000
        }
      );

      finalResponse = response.data;
    }

    //console.log('Payment processed successfully');
    safeLog.info('Payment processed successfully', {
      transactionId: finalResponse.transactionId,
      status: finalResponse.status,
      encrypted: encryption
      // Note: NOT logging full paymentData here
    });

    const result: PaymentResponse = {
      success: true,
      encryption,
      result: finalResponse.result || finalResponse,
      requestId: context.awsRequestId
    };

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'x-request-id': context.awsRequestId
      },
      body: JSON.stringify(result)
    };

  } catch (error) {
    const instance = event.path || '/api/v1/payment';
    return handleError(error as Error, context, instance);
  }
};
