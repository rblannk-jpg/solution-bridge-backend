import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const EXPIRES_IN = '10h'; // matches the Spring JwtUtil 10-hour expiration

export interface JwtPayload {
  sub: string;
}

export function generateToken(username: string): string {
  return jwt.sign({ sub: username }, SECRET, { expiresIn: EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, SECRET) as JwtPayload;
}
