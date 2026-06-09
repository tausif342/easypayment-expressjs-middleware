/**
 * Express middleware factory for the Easy Payment Gateway.
 *
 * Provides a middleware that:
 *   1. Initialises the API client and attaches it to `req.easypayment`
 *   2. Optionally mounts pre-built payment, verification, and webhook routes
 *   3. Validates webhook signatures on incoming requests
 *
 * @example
 * ```ts
 * import express from 'express';
 * import { easyPaymentMiddleware } from '@easypayment/express';
 *
 * const app = express();
 *
 * // Mount all Easy Payment routes at /payments
 * app.use(easyPaymentMiddleware({
 *   apiKey: 'ep_live_xxxxx',
 *   baseUrl: 'https://api.easypayment.io',
 *   mountPath: '/payments',
 *   webhookSecret: 'whsec_xxxxx',
 *   mountRoutes: true,
 * }));
 * ```
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import { EasyPaymentClient } from './client';
import { createPaymentRouter } from './routes/payment';
import { createWebhookRouter } from './routes/webhook';
import { createVerifyRouter } from './routes/verify';
import type { EasyPaymentConfig } from './types';
import { InvalidConfigError } from './errors';

/**
 * Extended Express Request with the Easy Payment client attached.
 */
declare global {
  namespace Express {
    interface Request {
      /** Easy Payment API client instance. */
      easypayment?: EasyPaymentClient;
    }
  }
}

/**
 * Options for the Easy Payment Express middleware.
 */
export interface EasyPaymentMiddlewareOptions extends EasyPaymentConfig {
  /**
   * Path prefix where routes will be mounted.
   * Only used when `mountRoutes` is true.
   * @default '/payments'
   */
  mountPath?: string;

  /**
   * Whether to automatically mount the pre-built payment routes.
   * Set to false if you want to define your own routes.
   * @default true
   */
  mountRoutes?: boolean;

  /**
   * Webhook secret for HMAC-SHA256 signature verification.
   * Required if you use the webhook route.
   */
  webhookSecret?: string;

  /**
   * Whether to verify webhook signatures.
   * Set to false only in local development.
   * @default true
   */
  verifyWebhookSignature?: boolean;
}

/**
 * Create and return the Easy Payment Express middleware.
 *
 * @param options - Middleware configuration options
 * @returns Express middleware function
 *
 * @example
 * ```ts
 * // Mount all routes automatically
 * app.use(easyPaymentMiddleware({
 *   apiKey: 'ep_live_xxxxx',
 *   webhookSecret: 'whsec_xxxxx',
 * }));
 *
 * // Use the client directly in your own routes
 * app.use(easyPaymentMiddleware({ apiKey: 'ep_live_xxxxx', mountRoutes: false }));
 *
 * app.post('/my-payment', async (req, res) => {
 *   const result = await req.easypayment!.createPayment(req.body);
 *   res.json(result);
 * });
 * ```
 */
export function easyPaymentMiddleware(options: EasyPaymentMiddlewareOptions) {
  // ── Validate required configuration ──────────────────────────────────────
  if (!options.apiKey) {
    throw new InvalidConfigError('apiKey is required in middleware options.');
  }

  if (!options.apiKey.startsWith('ep_')) {
    throw new InvalidConfigError(
      'Invalid API key format. Easy Payment API keys start with "ep_".'
    );
  }

  // ── Create the API client ────────────────────────────────────────────────
  const client = new EasyPaymentClient({
    apiKey: options.apiKey,
    baseUrl: options.baseUrl,
    timeout: options.timeout,
    maxRetries: options.maxRetries,
    retryDelay: options.retryDelay,
  });

  const router = Router();

  // ── Attach client to every request ───────────────────────────────────────
  router.use((req: Request, _res: Response, next: NextFunction) => {
    req.easypayment = client;
    next();
  });

  // ── Optionally mount pre-built routes ────────────────────────────────────
  const mountRoutes = options.mountRoutes !== false;
  const mountPath = options.mountPath || '/payments';

  if (mountRoutes) {
    // Payment creation route: POST /payments/create
    router.use(mountPath, createPaymentRouter(client));

    // Payment verification route: GET /payments/verify/:trxId
    router.use(mountPath, createVerifyRouter(client));

    // Webhook route: POST /payments/webhook
    router.use(
      mountPath,
      createWebhookRouter(client, {
        webhookSecret: options.webhookSecret || '',
        verifySignature: options.verifyWebhookSignature !== false,
      })
    );
  }

  return router;
}
