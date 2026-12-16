import https from 'https';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { prisma, isDbReachable } from '../config/prisma.js';
import { signJwtToken } from '../utils/jwt.js';
import { mockUsers } from './mockUserStore.js';

/**
 * Decoded Google ID token payload (standard JWT claims + Google extensions)
 */
interface GoogleTokenPayload {
  iss: string;
  aud: string;
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  exp: number;
  iat: number;
}

/**
 * Verifies a Google ID token by calling Google's token-info endpoint.
 * This avoids the need for a google-auth-library package.
 *
 * SECURITY: We validate:
 *  - Token is verified by Google (HTTP 200 from tokeninfo API)
 *  - Audience matches our configured GOOGLE_CLIENT_ID
 *  - Email is verified
 *  - Token is not expired
 */
async function verifyGoogleToken(credential: string): Promise<GoogleTokenPayload> {
  const googleClientId = env.GOOGLE_CLIENT_ID;

  if (!googleClientId) {
    throw new ApiError(
      'Google authentication is not configured on this server. Please set GOOGLE_CLIENT_ID in the backend environment.',
      400,
      'GOOGLE_NOT_CONFIGURED'
    );
  }

  return new Promise((resolve, reject) => {
    const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;

    const req = https
      .get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const payload = JSON.parse(data) as GoogleTokenPayload & { error?: string; error_description?: string };

            if (res.statusCode !== 200 || payload.error) {
              reject(ApiError.unauthorized(
                `Google token verification failed: ${payload.error_description || payload.error || 'Invalid token'}`,
                'GOOGLE_TOKEN_INVALID'
              ));
              return;
            }

            // Validate audience — must match our client ID
            if (payload.aud !== googleClientId) {
              reject(ApiError.unauthorized(
                'Google token audience mismatch. The token was not issued for this application.',
                'GOOGLE_AUDIENCE_MISMATCH'
              ));
              return;
            }

            // Validate issuer
            if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) {
              reject(ApiError.unauthorized('Google token issuer is invalid.', 'GOOGLE_ISSUER_INVALID'));
              return;
            }

            // Validate expiry (fail closed if missing/non-numeric)
            const now = Math.floor(Date.now() / 1000);
            const expNum = Number(payload.exp);
            if (!Number.isFinite(expNum) || expNum < now) {
              reject(ApiError.unauthorized('Google token has expired.', 'GOOGLE_TOKEN_EXPIRED'));
              return;
            }

            // Require verified email (tokeninfo can return boolean true or string "true")
            const emailVerified =
              payload.email_verified === true || (payload.email_verified as unknown) === 'true';
            if (!emailVerified) {
              reject(ApiError.forbidden(
                'Your Google account email is not verified. Please verify your email with Google first.',
                'GOOGLE_EMAIL_UNVERIFIED'
              ));
              return;
            }

            resolve(payload);
          } catch {
            reject(ApiError.internal('Failed to parse Google token response.'));
          }
        });
      })
      .on('error', (err) => {
        reject(ApiError.internal(`Unable to reach Google authentication servers: ${err.message}`));
      });

    req.setTimeout(8000, () => {
      req.destroy(new Error('Google token verification timed out'));
    });
  });
}

export class GoogleAuthService {
  /**
   * Authenticate or register a user via Google ID token.
   *
   * Security rules:
   * - Token verified server-side via Google API — never trusted from frontend alone
   * - New accounts ALWAYS get CUSTOMER role — no privilege escalation via Google
   * - Existing pharmacy/admin accounts may also use Google if email matches
   */
  async googleLogin(credential: string) {
    // Step 1: Verify Google token with Google's API
    const googlePayload = await verifyGoogleToken(credential);

    const { email, name, picture: avatarUrl, sub: googleId } = googlePayload;

    // Step 2: Try database
    if (await isDbReachable()) {
      try {
        let user = await prisma.user.findUnique({
          where: { email },
          include: {
            organizationMembers: {
              include: { organization: true, branch: true },
            },
          },
        });

        if (user) {
          // Existing user — check status
          if (user.status !== 'ACTIVE') {
            throw ApiError.forbidden('Your account is currently inactive or suspended.');
          }

          // Update avatar if not set
          if (!user.avatarUrl && avatarUrl) {
            user = await prisma.user.update({
              where: { id: user.id },
              data: { avatarUrl },
              include: {
                organizationMembers: { include: { organization: true, branch: true } },
              },
            });
          }

          const membership = user.organizationMembers[0];
          const token = signJwtToken({
            userId: user.id,
            email: user.email,
            role: user.role,
            organizationId: membership?.organizationId,
            branchId: membership?.branchId || undefined,
          });

          return {
            user: {
              id: user.id,
              name: user.name,
              email: user.email,
              phone: user.phone || '',
              role: user.role,
              status: user.status,
              avatarUrl: user.avatarUrl || avatarUrl,
              pharmacyId: membership?.organizationId,
              pharmacyName: membership?.organization?.name,
              branchId: membership?.branchId,
              branchName: membership?.branch?.name,
              createdAt: user.createdAt.toISOString(),
            },
            token,
          };
        }

        // New user — register as CUSTOMER (NEVER any other role from Google OAuth)
        const newUser = await prisma.user.create({
          data: {
            name,
            email,
            phone: '',
            passwordHash: '', // Google users have no password
            role: 'CUSTOMER',
            status: 'ACTIVE',
            avatarUrl,
            customerProfile: { create: {} },
          },
        });

        const token = signJwtToken({
          userId: newUser.id,
          email: newUser.email,
          role: newUser.role,
        });

        return {
          user: {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            phone: '',
            role: newUser.role,
            status: newUser.status,
            avatarUrl,
            createdAt: newUser.createdAt.toISOString(),
          },
          token,
        };
      } catch (err: any) {
        if (err instanceof ApiError) throw err;
        // Fall through to mock
      }
    }

    // In-memory fallback (mock mode)
    const existingMock = mockUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());

    if (existingMock) {
      if (existingMock.status !== 'ACTIVE') {
        throw ApiError.forbidden('Your account is currently inactive or suspended.');
      }
      const token = signJwtToken({
        userId: existingMock.id,
        email: existingMock.email,
        role: existingMock.role,
        organizationId: existingMock.organizationId,
        branchId: existingMock.branchId,
      });
      return {
        user: {
          id: existingMock.id,
          name: existingMock.name,
          email: existingMock.email,
          phone: existingMock.phone || '',
          role: existingMock.role,
          status: existingMock.status,
          avatarUrl: existingMock.avatarUrl || avatarUrl,
          createdAt: existingMock.createdAt,
        },
        token,
      };
    }

    // New mock user — always CUSTOMER
    const mockId = `usr_google_${Date.now()}`;
    const newMockUser = {
      id: mockId,
      name,
      email,
      phone: '',
      passwordHash: '',
      role: 'CUSTOMER' as const,
      status: 'ACTIVE' as const,
      avatarUrl,
      createdAt: new Date().toISOString(),
    };
    mockUsers.push(newMockUser as any);

    const token = signJwtToken({ userId: mockId, email, role: 'CUSTOMER' });
    return {
      user: {
        id: mockId,
        name,
        email,
        phone: '',
        role: 'CUSTOMER' as const,
        status: 'ACTIVE' as const,
        avatarUrl,
        createdAt: newMockUser.createdAt,
      },
      token,
    };
  }
}

export const googleAuthService = new GoogleAuthService();
