import { maskValue, maskPII, safeLog } from '../../../src/shared/utils/piiMasker';

describe('PII Masking Utility', () => {

  // ─── maskValue ────────────────────────────────────────────────────────────

  describe('maskValue', () => {

    describe('Email masking', () => {
      test('masks standard email with first and last char of username and domain', () => {
        // username 'user' (len 4 > 2) → u***r  |  domain 'example' (len 7 > 2) → e***
        expect(maskValue('email', 'user@example.com')).toBe('u***r@e***.com');
      });

      test('masks email when username length is exactly 3 (abc@...)', () => {
        // username 'abc' (len 3 > 2) → a***c  |  domainName 'def' (len 3 > 2) → d***
        expect(maskValue('email', 'abc@def.org')).toBe('a***c@d***.org');
      });

      test('replaces both short username and short domain with ***', () => {
        // username 'a' (len 1, not > 2) → ***  |  domainName 'b' (len 1, not > 2) → ***
        expect(maskValue('email', 'a@b.com')).toBe('***@***.com');
      });

      test('masks any key that contains the word "email" (case-insensitive)', () => {
        // key 'userEmail' → lowerKey 'useremail' contains 'email'
        expect(maskValue('userEmail', 'test@gmail.com')).toBe('t***t@g***.com');
      });

      test('returns original value when email has no @ symbol', () => {
        expect(maskValue('email', 'invalidemail')).toBe('invalidemail');
      });

      test('returns empty string for empty email value', () => {
        // !value is true for '', so the original value is returned
        expect(maskValue('email', '')).toBe('');
      });
    });

    describe('Phone masking', () => {
      test('masks international phone number, showing only last 4 digits', () => {
        // cleaned '919876543210' (len 12 >= 10) → ***-***-3210
        expect(maskValue('phone', '+919876543210')).toBe('***-***-3210');
      });

      test('masks 10-digit phone number', () => {
        expect(maskValue('phone', '1234567890')).toBe('***-***-7890');
      });

      test('masks phoneNumber field (key contains "phone")', () => {
        expect(maskValue('phoneNumber', '555-123-4567')).toBe('***-***-4567');
      });

      test('returns ***-***-**** for phone numbers with fewer than 10 digits', () => {
        expect(maskValue('phone', '12345')).toBe('***-***-****');
      });
    });

    describe('Card number masking', () => {
      test('masks formatted card number, showing only last 4 digits', () => {
        expect(maskValue('cardNumber', '4532-1234-5678-9010')).toBe('****-****-****-9010');
      });

      test('masks unformatted 16-digit card number', () => {
        expect(maskValue('cardNumber', '4532123456789010')).toBe('****-****-****-9010');
      });

      test('returns ****-****-****-**** for short card numbers (< 12 digits)', () => {
        expect(maskValue('cardNumber', '12345678')).toBe('****-****-****-****');
      });
    });

    describe('CVV masking', () => {
      test('masks 3-digit CVV with ***', () => {
        expect(maskValue('cvv', '123')).toBe('***');
      });

      test('masks 4-digit CVV with ***', () => {
        expect(maskValue('cvv', '4567')).toBe('***');
      });
    });

    describe('SSN masking', () => {
      test('masks SSN showing only last 4 digits', () => {
        // cleaned '123456789' (len 9 >= 9) → ***-**-6789
        expect(maskValue('ssn', '123-45-6789')).toBe('***-**-6789');
      });

      test('returns ***-**-**** for SSN with fewer than 9 digits', () => {
        expect(maskValue('ssn', '12345')).toBe('***-**-****');
      });
    });

    describe('Token / Secret / Password masking', () => {
      test('masks long access token, showing first 3 and last 3 characters', () => {
        // len 16 > 10 → abc...nop
        expect(maskValue('accessToken', 'abcdefghijklmnop')).toBe('abc...nop');
      });

      test('masks token with *** when value length is 10 or fewer', () => {
        expect(maskValue('token', 'short')).toBe('***');
      });

      test('masks refreshToken, showing first 3 and last 3 characters', () => {
        expect(maskValue('refreshToken', 'abcdef12345xyz')).toBe('abc...xyz');
      });

      test('masks long password, showing first 3 and last 3 characters', () => {
        // 'mypassword123' len 13 > 10 → myp...123
        expect(maskValue('password', 'mypassword123')).toBe('myp...123');
      });

      test('masks short password with ***', () => {
        expect(maskValue('password', 'pass')).toBe('***');
      });

      test('masks long secret, showing first 3 and last 3 characters', () => {
        // 'verysecretkey123' len 16 > 10 → ver...123
        expect(maskValue('secret', 'verysecretkey123')).toBe('ver...123');
      });

      test('masks short secret with ***', () => {
        expect(maskValue('secret', 'toosec')).toBe('***');
      });
    });

    describe('Account number masking', () => {
      test('masks account number, showing only last 4 digits', () => {
        // cleaned '1234567890' (len 10 >= 4) → ****7890
        expect(maskValue('accountNumber', '1234567890')).toBe('****7890');
      });

      test('returns **** for account numbers with fewer than 4 digits', () => {
        expect(maskValue('accountNumber', '123')).toBe('****');
      });
    });

    describe('UserId masking', () => {
      test('masks userId with first character and last 2 characters', () => {
        // 'user12345' len 9 > 4 → u***45
        expect(maskValue('userId', 'user12345')).toBe('u***45');
      });

      test('masks short userId (length ≤ 4) with ***', () => {
        expect(maskValue('userId', 'usr')).toBe('***');
      });

      test('masks userId of exactly 4 characters with ***', () => {
        expect(maskValue('userId', 'us12')).toBe('***');
      });
    });

    describe('Default / fallback masking', () => {
      test('applies default mask (first***last) for unrecognised PII-like keys', () => {
        // Does not match any specific pattern → default: s***e
        expect(maskValue('someField', 'somevalue')).toBe('s***e');
      });

      test('returns *** for values with 2 or fewer characters in default branch', () => {
        expect(maskValue('someField', 'ab')).toBe('***');
      });
    });
  });

  // ─── maskPII ──────────────────────────────────────────────────────────────

  describe('maskPII', () => {

    test('returns null as-is', () => {
      expect(maskPII(null as any)).toBeNull();
    });

    test('returns a number as-is', () => {
      expect(maskPII(42 as any)).toBe(42);
    });

    test('returns a string primitive as-is', () => {
      expect(maskPII('hello' as any)).toBe('hello');
    });

    test('returns an empty object unchanged', () => {
      expect(maskPII({})).toEqual({});
    });

    test('masks PII fields and preserves non-PII fields', () => {
      const data = {
        userId: 'user123',
        email: 'test@example.com',
        amount: 5000,
        currency: 'INR'
      };
      const masked = maskPII(data);

      expect(masked.userId).toBe('u***23');      // PII → masked
      expect(masked.email).toBe('t***t@e***.com'); // PII → masked
      expect(masked.amount).toBe(5000);           // not PII → unchanged
      expect(masked.currency).toBe('INR');        // not PII → unchanged
    });

    test('does not mutate the original object', () => {
      const data = { userId: 'user123', amount: 5000 };
      const snapshot = { ...data };
      maskPII(data);
      expect(data).toEqual(snapshot);
    });

    test('recursively masks PII in nested objects', () => {
      const data = {
        paymentData: {
          userId: 'user123',
          cardNumber: '4532123456789010',
          amount: 5000
        }
      };
      const masked = maskPII(data);

      expect(masked.paymentData.userId).toBe('u***23');
      expect(masked.paymentData.cardNumber).toBe('****-****-****-9010');
      expect(masked.paymentData.amount).toBe(5000);
    });

    test('masks PII fields inside an array of objects', () => {
      const data = {
        users: [
          { userId: 'user123', email: 'alice@example.com' },
          { userId: 'user456', email: 'bob@test.org' }
        ]
      };
      const masked = maskPII(data);

      // 'user123' len 7 > 4 → u***23
      expect(masked.users[0].userId).toBe('u***23');
      // 'alice' len 5 > 2 → a***e  |  'example' len 7 > 2 → e***
      expect(masked.users[0].email).toBe('a***e@e***.com');

      // 'user456' len 7 > 4 → u***56
      expect(masked.users[1].userId).toBe('u***56');
      // 'bob' len 3 > 2 → b***b  |  'test' len 4 > 2 → t***
      expect(masked.users[1].email).toBe('b***b@t***.org');
    });

    test('handles a root-level array', () => {
      const data = [
        { userId: 'user123', amount: 100 },
        { userId: 'user456', amount: 200 }
      ];
      const masked = maskPII(data);

      expect(masked[0].userId).toBe('u***23');
      expect(masked[0].amount).toBe(100);
      expect(masked[1].userId).toBe('u***56');
      expect(masked[1].amount).toBe(200);
    });

    test('masks short email addresses correctly (both parts < 3 chars)', () => {
      // 'a' (len 1) → ***  |  'd' (len 1) → ***
      const masked = maskPII({ email: 'a@b.com' });
      expect(masked.email).toBe('***@***.com');
    });

    test('replaces non-string PII field values with ***', () => {
      const data = { token: 12345 };
      const masked = maskPII(data as any);
      expect(masked.token).toBe('***');
    });

    test('masks phone, cvv and ssn fields', () => {
      const data = {
        phone: '+919876543210',
        cvv: '123',
        ssn: '123-45-6789'
      };
      const masked = maskPII(data);

      expect(masked.phone).toBe('***-***-3210');
      expect(masked.cvv).toBe('***');
      expect(masked.ssn).toBe('***-**-6789');
    });

    test('masks password and secret fields', () => {
      const data = {
        password: 'mypassword123',  // len 13 > 10 → myp...123
        secret: 'verysecretkey123' // len 16 > 10 → ver...123
      };
      const masked = maskPII(data);

      expect(masked.password).toBe('myp...123');
      expect(masked.secret).toBe('ver...123');
    });
  });

  // ─── safeLog ──────────────────────────────────────────────────────────────

  describe('safeLog', () => {

    beforeEach(() => {
      jest.spyOn(console, 'log').mockImplementation(() => {});
      jest.spyOn(console, 'error').mockImplementation(() => {});
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.spyOn(console, 'debug').mockImplementation(() => {});
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    test('safeLog.info masks PII and logs with [INFO] prefix', () => {
      safeLog.info('Test message', { userId: 'user123', amount: 5000 });

      expect(console.log).toHaveBeenCalledWith(
        '[INFO] Test message',
        expect.objectContaining({ userId: 'u***23', amount: 5000 })
      );
    });

    test('safeLog.info logs empty string when no data is provided', () => {
      safeLog.info('No data message');
      expect(console.log).toHaveBeenCalledWith('[INFO] No data message', '');
    });

    test('safeLog.error masks PII and logs with [ERROR] prefix', () => {
      safeLog.error('Error occurred', { email: 'user@example.com', code: 500 });

      expect(console.error).toHaveBeenCalledWith(
        '[ERROR] Error occurred',
        expect.objectContaining({ email: 'u***r@e***.com', code: 500 })
      );
    });

    test('safeLog.warn masks PII and logs with [WARN] prefix', () => {
      safeLog.warn('Warning', { phone: '+919876543210', action: 'retry' });

      expect(console.warn).toHaveBeenCalledWith(
        '[WARN] Warning',
        expect.objectContaining({ phone: '***-***-3210', action: 'retry' })
      );
    });

    test('safeLog.debug does not log outside of development environment', () => {
      const original = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      safeLog.debug('Debug message', { userId: 'user123' });

      expect(console.debug).not.toHaveBeenCalled();
      process.env.NODE_ENV = original;
    });

    test('safeLog.debug masks PII and logs with [DEBUG] prefix in development', () => {
      const original = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      safeLog.debug('Debug message', { userId: 'user123' });

      expect(console.debug).toHaveBeenCalledWith(
        '[DEBUG] Debug message',
        expect.objectContaining({ userId: 'u***23' })
      );

      process.env.NODE_ENV = original;
    });
  });
});
