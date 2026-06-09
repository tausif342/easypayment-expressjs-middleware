/**
 * Webhook handler route for Express.js.
 *
 * Provides a POST endpoint that receives webhook notifications
 * from the Easy Payment Gateway, verifies the signature,
 * and emits events for application-level handling.
 *
 * Route: POST /webhook
 *
 * @example
 * ```ts
 * import { createWebhookRouter } from '@easypayment/express';
 *
 * const client = new EasyPaymentClient({ apiKey: 'ep_live_xxxxx' });
 * app.use('/payments', createWebhookRouter(client, {
 *   webhookSecret: 'whsec_xxxxx',
 *   onPaymentCompleted: (event) => console.log('Paid!', event),
 * }));
 * ```
 */

import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { EasyPaymentClient } from '../client';
import type { WebhookEvent } from '../types';
import { WebhookSignatureError } from '../errors';

/**
 * Options for the webhook route.
 */
export interface WebhookRouteOptions {
  /** HMAC secret for signature verification. */
  webhookSecret: string;
  /** Whether to verify signatures. Default: true */
  verifySignature?: boolean;
  /** Callback when a payment is completed. */
  onPaymentCompleted?: (event: WebhookEvent) => void;
  /** Callback when a payment fails. */
  onPaymentFailed?: (event: WebhookEvent) => void;
  /** Callback when a payment is refunded. */
  onPaymentRefunded?: (event: WebhookEvent) => void;
  /** Generic callback for all webhook events. */
  onWebhook?: (event: WebhookEvent) => void;
}

/**
 * Create and return the webhook handler router.
 *
 * @param client  - Initialised EasyPaymentClient instance
 * @param options - Webhook route options
 * @returns Express Router with POST /webhook endpoint
 */
export function createWebhookRouter(
  client: EasyPaymentClient,
  options: WebhookRouteOptions
): Router {
  const router = Router();

  /**
   * POST /webhook
   *
   * Receive and process webhook notifications from Easy Payment.
   *
   * The gateway sends events when payment statuses change.
   * This endpoint:
   *   1. Reads the raw body and signature header
   *   2. Verifies the HMAC-SHA256 signature
   *   3. Parses the event payload
   *   4. Invokes event-specific callbacks
   *   5. Returns 200 to acknowledge receipt
   */
  router.post(
    '/webhook',
    // Use raw body parser for signature verification
    getRawBodyMiddleware(),
    async (req: Request, res: Response) => {
      try {
        // ── Get raw body and signature ────────────────────────────────────
        const rawBody = (req as any).rawBody || JSON.stringify(req.body);
        const signature = req.headers['x-easypayment-signature'] as string;

        // ── Verify webhook signature ───────────────────────────────────────
        const shouldVerify = options.verifySignature !== false;

        if (shouldVerify && options.webhookSecret) {
          if (!signature) {
            throw new WebhookSignatureError('Missing X-EasyPayment-Signature header.');
          }

          const isValid = verifySignature(rawBody, signature, options.webhookSecret);

          if (!isValid) {
            throw new WebhookSignatureError('Invalid webhook signature.');
          }
        }

        // ── Parse payload ──────────────────────────────────────────────────
        let event: WebhookEvent;

        try {
          event = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
        } catch {
          return res.status(400).json({
            success: false,
            error: 'Invalid JSON payload.',
          });
        }

        const { trxId, status } = event;

        if (!trxId) {
          return res.status(400).json({
            success: false,
            error: 'Invalid webhook payload: missing trxId.',
          });
        }

        // ── Invoke callbacks ───────────────────────────────────────────────
        if (options.onWebhook) {
          options.onWebhook(event);
        }

        if (status === 'paid' && options.onPaymentCompleted) {
          options.onPaymentCompleted(event);
        } else if (status === 'failed' && options.onPaymentFailed) {
          options.onPaymentFailed(event);
        } else if (status === 'refunded' && options.onPaymentRefunded) {
          options.onPaymentRefunded(event);
        }

        return res.json({
          success: true,
          message: 'Webhook processed.',
        });
      } catch (error) {
        if (error instanceof WebhookSignatureError) {
          return res.status(401).json({
            success: false,
            error: error.message,
          });
        }

        console.error('[EasyPayment] Webhook processing error:', error);
        return res.status(500).json({
          success: false,
          error: 'Internal server error.',
        });
      }
    }
  );

  return router;
}

/**
 * Middleware to capture the raw request body for signature verification.
 *
 * Express's built-in JSON parser consumes the body stream, so we need
 * to capture the raw body before that happens.
 */
function getRawBodyMiddleware() {
  return (req: Request, _res: Response, next: () => void) => {
    // If the raw body is already captured (e.g. by a body parser with verify),
    // skip this step.
    if ((req as any).rawBody) {
      return next();
    }

    const chunks: Buffer[] = [];

    req.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf-8');
      (req as any).rawBody = rawBody;

      // Also parse the body as JSON for convenience
      try {
        req.body = JSON.parse(rawBody);
      } catch {
        req.body = {};
      }

      next();
    });
  };
}

/**
 * Verify the HMAC-SHA256 signature of a webhook payload.
 *
 * @param payload   - Raw request body string
 * @param signature - Signature from the header
 * @param secret    - Webhook secret
 * @returns True if the signature is valid
 */
function verifySignature(payload: string, signature: string, secret: string): boolean {
  const computed = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(computed),
      Buffer.from(signature)
    );
  } catch {
    return false;
  }
}
