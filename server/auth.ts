import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { TenantMember, TenantPermission, TenantRole } from '../src/types/ci';
import { hasTenantPermission } from './security';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export const SANDBOX_TENANT_ID = 'tenant_mymark_sandbox';
export const BOOTSTRAP_ADMIN_EMAIL = 'sds.inaganti@gmail.com';

function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    return parsed.projectId || 'company-shade-883b3';
  } catch {
    return 'company-shade-883b3';
  }
}

export const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

export interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  tenantId: string;
  role: TenantRole;
  authMode: 'firebase_jwt' | 'sandbox_preview';
}

export class AuthError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 401, code = 'UNAUTHORIZED') {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCache | null = null;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAtMs > now) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new AuthError('Unable to fetch Firebase token verification certificates.', 503, 'AUTH_CERTS_UNAVAILABLE');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 300_000;

  certCache = { certs, expiresAtMs: now + ttlMs };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const buf = Buffer.from(padded, 'base64');
  return JSON.parse(buf.toString('utf-8')) as T;
}

export interface DecodedFirebaseClaims {
  sub: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

export function verifyFirebaseIdTokenWithCerts(
  token: string,
  certs: Record<string, string>,
  expectedProjectId = FIREBASE_PROJECT_ID,
  nowSec = Math.floor(Date.now() / 1000)
): DecodedFirebaseClaims {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AuthError('Malformed Firebase ID token.', 401, 'INVALID_TOKEN_FORMAT');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: DecodedFirebaseClaims;
  try {
    header = decodeBase64UrlJson(headerB64);
    payload = decodeBase64UrlJson(payloadB64);
  } catch {
    throw new AuthError('Unable to decode Firebase ID token payload.', 401, 'INVALID_TOKEN_ENCODING');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new AuthError('Unsupported token signature algorithm or missing key ID.', 401, 'INVALID_TOKEN_ALG');
  }

  const certPem = certs[header.kid];
  if (!certPem) {
    throw new AuthError('Unknown Firebase signing key ID.', 401, 'UNKNOWN_SIGNING_KEY');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigBuf = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const sigValid = verifier.verify(certPem, sigBuf);
  if (!sigValid) {
    throw new AuthError('Invalid Firebase ID token signature.', 401, 'INVALID_SIGNATURE');
  }

  const expectedIss = `https://securetoken.google.com/${expectedProjectId}`;
  if (payload.aud !== expectedProjectId || payload.iss !== expectedIss) {
    throw new AuthError('Firebase ID token audience or issuer mismatch.', 401, 'INVALID_AUDIENCE');
  }

  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new AuthError('Firebase ID token missing valid subject.', 401, 'INVALID_SUBJECT');
  }

  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new AuthError('Firebase ID token has expired.', 401, 'TOKEN_EXPIRED');
  }

  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new AuthError('Firebase ID token issued-at timestamp is invalid.', 401, 'INVALID_IAT');
  }

  if (payload.email_verified !== true || !payload.email) {
    throw new AuthError('Verified email address is required for enterprise access.', 403, 'EMAIL_NOT_VERIFIED');
  }

  return payload;
}

// Tenant membership directory (seeded with bootstrap admin & sandbox roles; extensible per tenant)
const tenantMembershipStore = new Map<string, TenantMember>();

function memberKey(tenantId: string, uid: string): string {
  return `${tenantId}::${uid}`;
}

export function registerTenantMember(member: TenantMember): void {
  tenantMembershipStore.set(memberKey(member.tenantId, member.uid), member);
}

export function listTenantMembers(tenantId: string): TenantMember[] {
  return Array.from(tenantMembershipStore.values()).filter((m) => m.tenantId === tenantId);
}

export function resolveTenantMembership(params: {
  tenantId: string;
  uid: string;
  email: string;
  displayName: string;
}): TenantMember {
  const key = memberKey(params.tenantId, params.uid);
  const existing = tenantMembershipStore.get(key);
  if (existing) {
    if (!existing.active) {
      throw new AuthError('Tenant membership is suspended.', 403, 'MEMBERSHIP_INACTIVE');
    }
    return existing;
  }

  // Bootstrap administrator gets tenant_admin on the sandbox workspace
  if (
    params.tenantId === SANDBOX_TENANT_ID &&
    params.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  ) {
    const adminMember: TenantMember = {
      uid: params.uid,
      tenantId: params.tenantId,
      email: params.email,
      displayName: params.displayName || 'MyMark Admin',
      role: 'tenant_admin',
      active: true,
      createdAt: new Date().toISOString(),
    };
    tenantMembershipStore.set(key, adminMember);
    return adminMember;
  }

  // Signed-in authenticated users evaluating the default sandbox tenant receive ops_manager role
  // Strict cross-tenant isolation: any OTHER tenantId requires explicit pre-registered membership!
  if (params.tenantId === SANDBOX_TENANT_ID) {
    const member: TenantMember = {
      uid: params.uid,
      tenantId: params.tenantId,
      email: params.email,
      displayName: params.displayName || 'Workspace Operator',
      role: 'ops_manager',
      active: true,
      createdAt: new Date().toISOString(),
    };
    tenantMembershipStore.set(key, member);
    return member;
  }

  throw new AuthError(
    `Access denied: user is not an authorized member of tenant "${params.tenantId}".`,
    403,
    'TENANT_ACCESS_DENIED'
  );
}

export async function authenticateRequest(params: {
  authorizationHeader?: string;
  tenantIdHeader?: string;
  sandboxPreviewHeader?: string;
  customCertsForTest?: Record<string, string>;
}): Promise<VerifiedCaller> {
  const requestedTenantId = (params.tenantIdHeader || SANDBOX_TENANT_ID).trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(requestedTenantId)) {
    throw new AuthError('Invalid X-Tenant-Id format.', 400, 'INVALID_TENANT_ID');
  }

  const authHeader = params.authorizationHeader?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    const certs = params.customCertsForTest ?? (await fetchGooglePublicCerts());
    const claims = verifyFirebaseIdTokenWithCerts(token, certs);
    const membership = resolveTenantMembership({
      tenantId: requestedTenantId,
      uid: claims.sub,
      email: claims.email!,
      displayName: claims.name || claims.email!.split('@')[0],
    });
    return {
      uid: claims.sub,
      email: claims.email!,
      emailVerified: true,
      displayName: membership.displayName,
      tenantId: membership.tenantId,
      role: membership.role,
      authMode: 'firebase_jwt',
    };
  }

  // Explicitly labeled Local Sandbox Preview mode: ONLY allowed for the sandbox tenant, NEVER for custom enterprise tenants
  if (params.sandboxPreviewHeader === 'true') {
    if (requestedTenantId !== SANDBOX_TENANT_ID) {
      throw new AuthError(
        `Sandbox Preview is strictly restricted to "${SANDBOX_TENANT_ID}" and cannot access "${requestedTenantId}".`,
        403,
        'SANDBOX_TENANT_ONLY'
      );
    }
    return {
      uid: 'sandbox_preview_operator',
      email: 'sandbox-preview@mymark.local',
      emailVerified: false,
      displayName: 'Sandbox Preview Operator',
      tenantId: SANDBOX_TENANT_ID,
      role: 'tenant_admin',
      authMode: 'sandbox_preview',
    };
  }

  throw new AuthError(
    'Authentication required. Provide a verified Firebase ID token via Authorization: Bearer <token>.',
    401,
    'AUTH_REQUIRED'
  );
}

export function assertPermission(caller: VerifiedCaller, permission: TenantPermission): void {
  if (!hasTenantPermission(caller.role, permission)) {
    throw new AuthError(
      `Role "${caller.role}" does not have permission "${permission}" in tenant "${caller.tenantId}".`,
      403,
      'FORBIDDEN_ROLE'
    );
  }
}
