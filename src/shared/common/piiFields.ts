// All fields that contain Personally Identifiable Information
// Add more fields here if needed in future

export const PII_FIELDS: string[] = [
  // Identity
  'name',
  'fullName',
  'firstName',
  'lastName',
  'email',
  'phone',
  'phoneNumber',
  'dateOfBirth',
  'dob',

  // Financial
  'cardNumber',
  'cvv',
  'expiryDate',
  'cardExpiry',
  'accountNumber',
  'bankAccountNumber',
  'ifsc',
  'upiId',
  'pin',
  'transactionPin',

  // Auth / Secrets
  'password',
  'token',
  'clientSecret',
  'accessToken',
  'refreshToken',
  'otp',
];