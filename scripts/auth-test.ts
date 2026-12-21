import { createServer, type Server } from 'node:http';
import { generateKeyPairSync } from 'node:crypto';
import { exportJWK, SignJWT } from 'jose';
import { NextRequest } from 'next/server';
import { verifyIdentitySignature, signIdentity } from '../lib/auth-utils';
import { getUserIdFromCookie as getLegacyHelperUserId } from '../app/api/lib/proxyUtils';

const issuer = 'http://127.0.0.1:0/realms/mock';
const signatureSecret = 'local-test-hmac-secret';
process.env.BFF_INTERNAL_HMAC_SECRET = signatureSecret;
process.env.AUTH_GUARD_MODE = 'enforce';

let privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'];
let publicJwk: Awaited<ReturnType<typeof exportJWK>>;

let actualIssuer = '';
let refreshCalls = 0;
let server: Server;
let baseUrl = '';
server = createServer(async (request, response) => {
  if (request.url === '/jwks') {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ keys: [publicJwk] }));
    return;
  }
  if (request.url === '/token') {
    refreshCalls++;
    for await (const _chunk of request) { /* consume mock form body */ }
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ access_token: await makeToken(Date.now() / 1000 + 300), refresh_token: 'mock-refresh-rotated', expires_in: 300 }));
    return;
  }
  response.statusCode = 404;
  response.end();
});

async function makeToken(exp: number, key = privateKey): Promise<string> {
  return new SignJWT({ azp: 'tms-client', typ: 'Bearer', aud: 'account', preferred_username: 'mock-user', name: 'Mock User', realm_access: { roles: ['user'] }, resource_access: { account: { roles: ['view-profile'] } }, jti: 'mock-jti', sid: 'mock-sid', scope: 'openid profile email' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid: 'local-test-key' })
    .setIssuer(actualIssuer)
    .setAudience('account')
    .setSubject('00000000-0000-4000-8000-000000000001')
    .setIssuedAt()
    .setExpirationTime(Math.floor(exp))
    .sign(key);
}

function check(ok: boolean, message: string): void {
  if (!ok) throw new Error(message);
}

async function run(): Promise<void> {
  const generated = generateKeyPairSync('rsa', { modulusLength: 2048 });
  privateKey = generated.privateKey;
  publicJwk = await exportJWK(generated.publicKey);
  publicJwk.kid = 'local-test-key';
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Mock server failed to bind');
  baseUrl = `http://127.0.0.1:${address.port}`;
  actualIssuer = `${baseUrl}/realms/mock`;
  process.env.KEYCLOAK_ISSUER = actualIssuer;
  process.env.KEYCLOAK_JWKS_URL = `${baseUrl}/jwks`;
  process.env.KEYCLOAK_TOKEN_URL = `${baseUrl}/token`;

  // Dynamic import ensures the middleware reads the local mock environment, not external settings.
  const { middleware } = await import('../middleware');
  const validSub = '00000000-0000-4000-8000-000000000001';
  const valid = await makeToken(Date.now() / 1000 + 300);

  try {
    const response1 = await middleware(new NextRequest('http://local.test/api/auth-test', {
      headers: { cookie: `tms_access_token=${valid}` },
    }));
    const forwarded1 = response1.headers.get('x-middleware-request-x-verified-sub');
    const sig1 = response1.headers.get('x-middleware-request-x-verified-sig') || '';
    check(response1.status === 200 && response1.headers.get('x-middleware-next') === '1', 'valid token did not pass');
    check(forwarded1 === validSub, 'verified subject was not forwarded');
    check((await verifyIdentitySignature(forwarded1 || '', 'mock-user', sig1, signatureSecret))?.sub === validSub, 'forwarded identity signature did not verify');
    console.log('PASS 1: JWT RS256 mock hợp lệ -> request đi tiếp, x-verified-sub và HMAC hợp lệ');

    const wrongPayloadTyp = await new SignJWT({ azp: 'tms-client', typ: 'ID', preferred_username: 'mock-user' })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid: 'local-test-key' })
      .setIssuer(actualIssuer).setAudience('account').setSubject('00000000-0000-4000-8000-000000000001').setIssuedAt().setExpirationTime('5m').sign(privateKey);
    const responseTyp = await middleware(new NextRequest('http://local.test/api/auth-test', { headers: { cookie: `tms_access_token=${wrongPayloadTyp}` } }));
    check(responseTyp.status === 401, `payload typ ID status was ${responseTyp.status}, expected 401`);
    console.log('PASS 1b: header typ JWT + payload typ ID -> 401');

    const expired = await makeToken(Date.now() / 1000 - 60);
    const beforeRefresh = refreshCalls;
    const response2 = await middleware(new NextRequest('http://local.test/api/auth-test', {
      headers: { cookie: `tms_access_token=${expired}; tms_refresh_token=mock-refresh` },
    }));
    const cookies2 = response2.headers.get('set-cookie') || '';
    check(response2.status === 200 && response2.headers.get('x-middleware-next') === '1', 'refreshed token did not pass');
    check(refreshCalls === beforeRefresh + 1, 'mock refresh endpoint was not called exactly once');
    check(cookies2.includes('tms_access_token=') && cookies2.includes('mock-refresh-rotated'), 'refreshed Set-Cookie missing');
    console.log('PASS 2: token hết hạn + refresh mock -> request đi tiếp và có Set-Cookie mới');

    const { privateKey: otherPrivateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const wrongKeyToken = await new SignJWT({ azp: 'tms-client', preferred_username: 'mock-user' })
      .setProtectedHeader({ alg: 'RS256', typ: 'Bearer', kid: 'other-test-key' })
      .setIssuer(actualIssuer).setSubject('mock-user-id').setIssuedAt().setExpirationTime('5m').sign(otherPrivateKey);
    const response3 = await middleware(new NextRequest('http://local.test/api/auth-test', {
      headers: { cookie: `tms_access_token=${wrongKeyToken}` },
    }));
    check(response3.status === 401, `wrong signature status was ${response3.status}, expected 401`);
    console.log('PASS 3: chữ ký RS256 từ khóa khác -> 401');

    const fakeHeaders = new Headers({
      'x-user-id': 'attacker-id',
      'x-verified-sub': 'attacker-sub',
      'x-verified-name': 'attacker-name',
      'x-verified-sig': 'a'.repeat(64),
    });
    const request4 = new NextRequest('http://local.test/api/auth-test', { headers: fakeHeaders });
    const response4 = await middleware(request4);
    check(response4.status === 401, `missing token status was ${response4.status}, expected 401`);
    for (const name of ['x-user-id', 'x-verified-sub', 'x-verified-name', 'x-verified-sig']) {
      check(!request4.headers.has(name), `untrusted ${name} remained on incoming request`);
      check(!response4.headers.has(`x-middleware-request-${name}`), `untrusted ${name} was forwarded`);
    }
    console.log('PASS 4: token vắng + header identity giả -> 401, không header nào được chuyển tiếp');

    const userA = await makeToken(Date.now() / 1000 + 300);
    const userBIdToken = await new SignJWT({ azp: 'tms-client', preferred_username: 'user-b' })
      .setProtectedHeader({ alg: 'RS256', typ: 'Bearer', kid: 'local-test-key' })
      .setIssuer(actualIssuer).setSubject('user-b-id').setIssuedAt().setExpirationTime('5m').sign(privateKey);
    const response5 = await middleware(new NextRequest('http://local.test/api/auth-test', {
      headers: { cookie: `tms_access_token=${userA}; tms_id_token=${userBIdToken}` },
    }));
    const signedSub5 = response5.headers.get('x-middleware-request-x-verified-sub') || '';
    const signedSig5 = response5.headers.get('x-middleware-request-x-verified-sig') || '';
    const request5ToRoute = new NextRequest('http://local.test/api/groups/test/join', {
      headers: {
        'x-verified-sub': signedSub5,
        'x-verified-name': response5.headers.get('x-middleware-request-x-verified-name') || '',
        'x-verified-sig': signedSig5,
        cookie: `tms_access_token=${userA}; tms_id_token=${userBIdToken}`,
      },
    });
    const routeUserId5 = await getLegacyHelperUserId(request5ToRoute);
    check(response5.status === 200 && signedSub5 === validSub, 'middleware did not sign access-token user A');
    check(routeUserId5 === validSub, `legacy proxy helper returned ${routeUserId5}, expected access-token user A`);
    check(routeUserId5 !== 'user-b-id', 'id_token user B was accepted by the route helper');
    console.log('PASS 5: access token user A + id_token user B -> proxy helper dùng signed subject A');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

void run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
