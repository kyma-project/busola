import { expressjwt } from 'express-jwt';
import jwks from 'jwks-rsa';
import rateLimit from 'express-rate-limit';
import config from './src/config/config.js';

const jwtCheck = ({ issuer, jwksUri, clientId }) =>
  expressjwt({
    secret: jwks.expressJwtSecret({
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 5,
      jwksUri,
    }),
    issuer,
    audience: clientId,
    algorithms: ['RS256'],
  });

const userRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  // 2000/min, same as the k8s proxy limiter — comfortably above what a single
  // Cluster Overview tab needs, with headroom for several tabs and reloads.
  max: 2000,
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.auth?.sub,
});

export function setupJWTCheck(app) {
  const jwtConfig = config?.features?.JWT_CHECK_CONFIG;

  if (!jwtConfig?.isEnabled || !jwtConfig?.config) {
    return;
  }

  if (!jwtConfig.config.clientId) {
    throw new Error(
      'JWT_CHECK_CONFIG is enabled but clientId is empty — audience validation would be skipped. Set clientId to the SSO client ID.',
    );
  }

  if (process.env.JWT_CHECK_BYPASS !== 'true') {
    app.use('/backend', jwtCheck(jwtConfig.config));
    app.use('/backend', userRateLimiter);
  }
}
