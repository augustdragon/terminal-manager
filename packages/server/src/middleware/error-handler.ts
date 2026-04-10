import type { Request, Response, NextFunction } from 'express';
import type { Logger } from 'pino';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const logger = req.app.locals.logger as Logger;
  logger.error({ err, method: req.method, url: req.url }, 'Unhandled error');

  if (req.app.locals.isProduction) {
    res.status(500).json({ error: 'Internal server error' });
  } else {
    res.status(500).json({ error: 'Internal server error', message: err.message });
  }
}
