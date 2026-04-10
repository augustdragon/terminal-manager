import type { RequestHandler } from 'express';

/**
 * Middleware that validates the Origin header on mutating requests (non-GET/HEAD/OPTIONS).
 * Blocks cross-site POST attacks that CORS alone doesn't cover (e.g., form submissions).
 */
export function createOriginGuard(port: number, isProduction: boolean): RequestHandler {
  const allowed = new Set([
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ]);

  if (!isProduction) {
    allowed.add('http://localhost:5173');
  }

  return (req, res, next) => {
    // Allow safe methods — no state changes
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return next();
    }

    const origin = req.headers.origin;

    // No Origin header = same-origin request (curl, fetch without origin, etc.)
    if (!origin) {
      return next();
    }

    if (allowed.has(origin)) {
      return next();
    }

    res.status(403).json({ error: 'Forbidden: invalid origin' });
  };
}
