/**
 * @easypayment/express
 *
 * Main entry point for the Easy Payment Express.js middleware.
 * Re-exports all public APIs, client, middleware, routes, types, and errors.
 *
 * @example
 * ```ts
 * import express from 'express';
 * import { easyPaymentMiddleware } from '@easypayment/express';
 *
 * const app = express();
 * app.use(easyPaymentMiddleware({ apiKey: 'ep_live_xxxxx' }));
 * ```
 */

// ─── Middleware Factory ───────────────────────────────────────────────────────
export { easyPaymentMiddleware } from './middleware';

// ─── API Client ──────────────────────────────────────────────────────────────
export { EasyPaymentClient } from './client';

// ─── Routes ──────────────────────────────────────────────────────────────────
export { createPaymentRouter } from './routes/payment';
export { createWebhookRouter } from './routes/webhook';
export { createVerifyRouter } from './routes/verify';

// ─── Types ───────────────────────────────────────────────────────────────────
export type {
  EasyPaymentConfig,
  PaymentRequest,
  PaymentResponse,
  PaymentVerification,
  RefundRequest,
  RefundResponse,
  WebhookEvent,
  PaymentMethod,
  PaymentStatus,
} from './types';

// ─── Errors ──────────────────────────────────────────────────────────────────
export {
  EasyPaymentError,
  PaymentCreationError,
  PaymentVerificationError,
  PaymentRefundError,
  NetworkError,
  InvalidConfigError,
  WebhookSignatureError,
} from './errors';
