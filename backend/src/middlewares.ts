import { FastifyRequest } from 'fastify';
import * as jwt from 'jsonwebtoken';
import { AppConfig } from './utils/environment/app-config';

export interface AuthedUser {
  sub: string;
  email: string;
}

export interface AuthError {
  payload: string;
  statusCode: number;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthedUser;
  }
}

/**
 * Verifies the `Authorization: Bearer <token>` header and populates
 * `req.user`. Returns an AuthError descriptor on failure, or null on success.
 * Used by AuthGuard — no Passport, just `jsonwebtoken`.
 */
export function ensureAuth(req: FastifyRequest): AuthError | null {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return { payload: 'MISSING_TOKEN', statusCode: 401 };
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) return { payload: 'MISSING_TOKEN', statusCode: 401 };

  try {
    const decoded = jwt.verify(
      token,
      AppConfig.SECRET_KEY_ACCESS_TOKEN,
    ) as jwt.JwtPayload;

    if (!decoded?.sub) return { payload: 'INVALID_TOKEN', statusCode: 401 };

    req.user = { sub: String(decoded.sub), email: String(decoded.email || '') };
    return null;
  } catch {
    return { payload: 'INVALID_TOKEN', statusCode: 401 };
  }
}
