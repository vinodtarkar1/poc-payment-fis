/**
 * PII Masking Utility
 * Masks sensitive data in logs to comply with data privacy regulations
 */
import { createLogger, format, transports } from 'winston';

const { combine, timestamp, printf, colorize, errors } = format;

const logFormat = printf(({ level, message, timestamp, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta, null, 0)}` : '';
  return `${timestamp} [WINSTON] [${level.toUpperCase()}] ${message}${metaStr}`;
});

export const winstonLogger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    process.env.NODE_ENV === 'development'
      ? combine(logFormat, colorize({ all: true }))
      : format.json()
  ),
  transports: [new transports.Console()]
});

// List of PII fields to mask
const PII_FIELDS = [
  'userId',
  'email',
  'phone',
  'phoneNumber',
  'cardNumber',
  'cvv',
  'ssn',
  'accountNumber',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'secret'
] as const;

type PIIField = typeof PII_FIELDS[number];

/**
 * Mask a string value based on its type
 */
export const maskValue = (key: string, value: string): string => {
  if (!value || typeof value !== 'string') return value;

  const lowerKey = key.toLowerCase();

  // Email masking: u***@e***.com
  if (lowerKey.includes('email')) {
    const [username, domain] = value.split('@');
    if (!username || !domain) return value;
    
    const maskedUsername = username.length > 2 
      ? username[0] + '***' + username[username.length - 1]
      : '***';
    
    const [domainName, tld] = domain.split('.');
    const maskedDomain = domainName.length > 2
      ? domainName[0] + '***'
      : '***';
    
    return `${maskedUsername}@${maskedDomain}.${tld}`;
  }

  // Phone masking: +91-***-***-1234
  if (lowerKey.includes('phone')) {
    const cleaned = String(value).replace(/\D/g, '');
    if (cleaned.length >= 10) {
      return `***-***-${cleaned.slice(-4)}`;
    }
    return '***-***-****';
  }

  // Card number masking: ****-****-****-9010
  if (lowerKey.includes('card')) {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 12) {
      return `****-****-****-${cleaned.slice(-4)}`;
    }
    return '****-****-****-****';
  }

  // CVV masking: ***
  if (lowerKey.includes('cvv')) {
    return '***';
  }

  // SSN masking: ***-**-1234
  if (lowerKey.includes('ssn')) {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 9) {
      return `***-**-${cleaned.slice(-4)}`;
    }
    return '***-**-****';
  }

  // Token/Secret masking: abc...xyz (first 3 + last 3)
  if (lowerKey.includes('token') || lowerKey.includes('secret') || lowerKey.includes('password')) {
    if (value.length > 10) {
      return `${value.slice(0, 3)}...${value.slice(-3)}`;
    }
    return '***';
  }

  // Account number masking: ****1234
  if (lowerKey.includes('account')) {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 4) {
      return `****${cleaned.slice(-4)}`;
    }
    return '****';
  }

  // UserId masking: u***23
  if (lowerKey.includes('userid') || lowerKey === 'user') {
    if (value.length > 4) {
      return `${value[0]}***${value.slice(-2)}`;
    }
    return '***';
  }

  // Default: show first and last char
  if (value.length > 2) {
    return `${value[0]}***${value[value.length - 1]}`;
  }
  
  return '***';
};

/**
 * Check if a field should be masked
 */
const shouldMask = (key: string): boolean => {
  const lowerKey = key.toLowerCase();
  return PII_FIELDS.some(field => lowerKey.includes(field.toLowerCase()));
};

/**
 * Recursively mask PII fields in an object
 */
export const maskPII = <T>(data: T): T => {
  if (!data || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(item => maskPII(item)) as T;
  }

  const masked: any = {};

  for (const [key, value] of Object.entries(data)) {
    if (shouldMask(key)) {
      // Mask the value
      masked[key] = typeof value === 'string' 
        ? maskValue(key, value)
        : '***';
    } else if (typeof value === 'object' && value !== null) {
      // Recursively mask nested objects
      masked[key] = maskPII(value);
    } else {
      // Keep non-PII values as-is
      masked[key] = value;
    }
  }

  return masked as T;
};

/**
 * Safe logger wrapper that automatically masks PII
 */
export const safeLog = {
  info: (message: string, data?: any) => {
    winstonLogger.info(message, data ? maskPII(data) : undefined);
  },

  error: (message: string, data?: any) => {
    winstonLogger.error(message, data ? maskPII(data) : undefined);
  },

  warn: (message: string, data?: any) => {
    winstonLogger.warn(message, data ? maskPII(data) : undefined);
  },

  debug: (message: string, data?: any) => {
    winstonLogger.debug(message, data ? maskPII(data) : undefined);
  }
};