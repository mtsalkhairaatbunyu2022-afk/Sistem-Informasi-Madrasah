/**
 * Payload-First Security Verification Spec for Firestore Rules.
 * Verifies that all Dirty Dozen attack payloads violate security gates in firestore.rules:
 * - Unauthenticated & unverified email requests -> PERMISSION_DENIED
 * - Cross-user reads/writes/lists -> PERMISSION_DENIED
 * - OwnerId spoofing & immutable field mutations -> PERMISSION_DENIED
 * - Shadow fields (`hasOnly` check) & oversized strings (`size()` bounds) -> PERMISSION_DENIED
 * - Client-forged timestamps (`request.time` check) -> PERMISSION_DENIED
 */
export const DIRTY_DOZEN_CASES = [
  'unauthenticated-access',
  'unverified-email-write',
  'cross-tenant-read-list',
  'owner-id-spoofing',
  'shadow-field-injection',
  'oversized-document-id',
  'oversized-image-payload',
  'client-spoofed-timestamp',
  'immutable-owner-mutation',
  'negative-asset-quantity',
  'invalid-attendance-date-id',
  'oversized-attendance-map',
  'oversized-subject-name',
  'oversized-assessment-scores-map',
] as const;
