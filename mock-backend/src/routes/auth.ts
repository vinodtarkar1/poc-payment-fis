import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { validateOAuthRequest } from '../validators';
import { AppError } from '../utils/errorHandler';

interface OAuthRequestBody {
  client_id: string;
  client_secret: string;
  grant_type?: string;
}

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post<{ Body: OAuthRequestBody }>(
    '/token',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Get OAuth Access Token',
        description: 'Client credentials grant. Use client_id: poc-client, client_secret: poc-secret',
        body: {
          type: 'object',
          required: ['client_id', 'client_secret'],
          properties: {
            client_id: { type: 'string' },
            client_secret: { type: 'string' },
            grant_type: { type: 'string' }
          }
        },
        response: {
          200: {
            type: 'object',
            properties: {
              access_token: { type: 'string' },
              token_type: { type: 'string' },
              expires_in: { type: 'number' },
              scope: { type: 'string' }
            }
          },
          401: {
            type: 'object',
            properties: {
              error: { type: 'string' },
              error_description: { type: 'string' }
            }
          }
        }
      }
    },
    async (request: FastifyRequest<{ Body: OAuthRequestBody }>, reply: FastifyReply) => {
      // Validate with Zod
      const validatedData = validateOAuthRequest(request.body);
      const { client_id, client_secret, grant_type } = validatedData;

      fastify.log.info(`Auth request received — client_id: ${client_id}`);

      // Validate credentials
      if (client_id !== (process.env.CLIENT_ID || 'poc-client') || client_secret !== (process.env.CLIENT_SECRET || 'poc-secret')) {
        throw new AppError('Invalid client credentials', 401, 'INVALID_CLIENT');
      }

      // Generate JWT access token
      const accessToken = fastify.jwt.sign(
        {
          client_id,
          scope: 'payment:write payment:read',
          grant_type: grant_type || 'client_credentials'
        },
        { expiresIn: '1h' }
      );

      fastify.log.info(`Access token generated for client: ${client_id}`);

      return reply.status(200).send({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'payment:write payment:read'
      });
    }
  );
}
