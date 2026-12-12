import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface VerifiedIdentity {
  sub: string;
  name: string;
}

let remoteJwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let remoteJwksUrl = '';

/** Verify a Keycloak RS256 access token against the configured issuer and JWKS. */
export async function verifyAccessToken(token: string): Promise<VerifiedIdentity> {
  const issuer = process.env.KEYCLOAK_ISSUER;
  const jwksUrl = process.env.KEYCLOAK_JWKS_URL;
  if (!issuer || !jwksUrl) throw new Error('JWT verifier is not configured');
  if (!remoteJwks || remoteJwksUrl !== jwksUrl) {
    remoteJwks = createRemoteJWKSet(new URL(jwksUrl));
    remoteJwksUrl = jwksUrl;
  }
  const { payload, protectedHeader } = await jwtVerify(token, remoteJwks, {
    issuer,
    algorithms: ['RS256'],
  });
  if (payload.azp !== 'tms-client' || protectedHeader.typ !== 'Bearer' || typeof payload.sub !== 'string') {
    throw new Error('Invalid access-token claims');
  }
  return {
    sub: payload.sub,
    name: String(payload.preferred_username || payload.name || payload.given_name || payload.email || 'unknown'),
  };
}

/** Create the BFF HMAC signature over the verified subject. */
function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Create the BFF HMAC signature over the verified subject. */
export async function signIdentity(sub: string, secret = process.env.BFF_INTERNAL_HMAC_SECRET || ''): Promise<string> {
  if (!sub || !secret) throw new Error('Identity signing is not configured');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(sub));
  return toHex(new Uint8Array(signature));
}

/** Verify an identity signature and return normalized signed identity, otherwise null. */
export async function verifyIdentitySignature(
  sub: string,
  name: string,
  signature: string,
  secret = process.env.BFF_INTERNAL_HMAC_SECRET || '',
): Promise<VerifiedIdentity | null> {
  if (!sub || !secret || !/^[a-f0-9]{64}$/i.test(signature)) return null;
  const expected = await signIdentity(sub, secret);
  let mismatch = 0;
  for (let index = 0; index < expected.length; index++) mismatch |= expected.charCodeAt(index) ^ signature.toLowerCase().charCodeAt(index);
  if (mismatch !== 0) return null;
  return { sub, name: name || 'unknown' };
}
