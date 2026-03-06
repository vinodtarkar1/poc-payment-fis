import * as dotenv from 'dotenv';
dotenv.config();

import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import authRoutes from './routes/auth';
import resourceRoutes from './routes/resources';
import { setupErrorHandler } from './utils/errorHandler';
import { winstonLogger } from './utils/piiMasker';

const isDev = process.env.NODE_ENV === 'development';

const fastify = Fastify({
  logger: isDev
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
            ignore: 'pid,hostname',
            messageFormat: '[FASTIFY] {msg}'
          }
        }
      }
    : true
});

// ═══════════════════════════════════════════
// Swagger Setup
// ═══════════════════════════════════════════
fastify.register(fastifySwagger, {
  openapi: {
    info: {
      title: 'POC Payment FIS API',
      description: 'FIS-compliant Payment API with TypeScript, Zod validation and JOSE encryption',
      version: '2.0.0',
      contact: {
        name: 'API Support',
        email: 'support@example.com'
      }
    },
    servers: [
      { 
        url: 'http://localhost:4000', 
        description: 'Development Server' 
      }
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT Bearer token from /oauth/token endpoint'
        }
      }
    },
    tags: [
      { 
        name: 'Authentication', 
        description: 'OAuth 2.0 token generation endpoints' 
      },
      { 
        name: 'Payment', 
        description: 'Payment processing endpoints with JOSE encryption support' 
      },
      { 
        name: 'Health', 
        description: 'Server health check' 
      }
    ]
  }
});

fastify.register(fastifySwaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: true,
    defaultModelsExpandDepth: 3,
    defaultModelExpandDepth: 3
  },
  staticCSP: true,
  transformStaticCSP: (header) => header
});

// ═══════════════════════════════════════════
// JWT Plugin
// ═══════════════════════════════════════════
fastify.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'mock-backend-jwt-secret-key-2024'
});

// ═══════════════════════════════════════════
// Routes
// ═══════════════════════════════════════════
fastify.register(authRoutes, { prefix: '/oauth' });
fastify.register(resourceRoutes, { prefix: '/resources' });

// ═══════════════════════════════════════════
// Health Check
// ═══════════════════════════════════════════
fastify.get('/health', {
  schema: {
    tags: ['Health'],
    summary: 'Server health check',
    description: 'Check if the mock backend server is running',
    response: {
      200: {
        description: 'Server is healthy',
        type: 'object',
        properties: {
          status: { type: 'string', example: 'ok' },
          server: { type: 'string', example: 'Mock Backend FIS' },
          timestamp: { type: 'string', format: 'date-time' },
          port: { type: 'number', example: 4000 },
          uptime: { type: 'number', description: 'Server uptime in seconds' }
        }
      }
    }
  }
}, async (request, reply) => {
  return {
    status: 'ok',
    server: 'Mock Backend FIS (TypeScript + Fastify)',
    timestamp: new Date().toISOString(),
    port: 4000,
    uptime: process.uptime()
  };
});

// ═══════════════════════════════════════════
// Error Handler
// ═══════════════════════════════════════════
setupErrorHandler(fastify);

// ═══════════════════════════════════════════
// Server Start
// ═══════════════════════════════════════════
const start = async () => {
  try {
    await fastify.listen({ port: 4000, host: '0.0.0.0' });
    
    winstonLogger.info('Mock Backend FIS Started', {
      server: 'http://localhost:4000',
      docs: 'http://localhost:4000/docs',
      health: 'http://localhost:4000/health',
      endpoints: ['POST /oauth/token', 'POST /resources/payment']
    });
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();