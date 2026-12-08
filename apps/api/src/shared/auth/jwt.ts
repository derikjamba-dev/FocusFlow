import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';

export interface AuthTokenPayload extends JwtPayload {
  sub: string;
  ver: number;
  exp: number;
  iat: number;
}

const DEV_SECRET = 'focusflow-dev-only-secret';

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set (min 16 chars) in production');
  }
  return DEV_SECRET;
}

function getExpiresIn(): SignOptions['expiresIn'] {
  return (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'];
}

export function signAuthToken(
  userId: string,
  tokenVersion: number,
): { token: string; expiresAt: string } {
  const token = jwt.sign({ ver: tokenVersion }, getSecret(), {
    subject: userId,
    expiresIn: getExpiresIn(),
  });

  const decoded = jwt.decode(token) as JwtPayload | null;
  const expiresAt = decoded?.exp
    ? new Date(decoded.exp * 1000).toISOString()
    : new Date().toISOString();

  return { token, expiresAt };
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const payload = jwt.verify(token, getSecret());

  if (
    typeof payload === 'string' ||
    !payload.sub ||
    typeof payload.ver !== 'number'
  ) {
    throw new Error('Invalid token payload');
  }

  return payload as AuthTokenPayload;
}
