import crypto from 'node:crypto';

export function generateBookingReference(prefix: 'HTL' | 'TUR' | 'GDE'): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CEY-${prefix}-${timestamp}-${randomPart}`;
}
