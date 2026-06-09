/**
 * Payment creation route for Express.js.
 *
 * Provides a POST endpoint that creates a payment through the
 * Easy Payment Gateway and returns the result.
 *
 * Route: POST /create
 *
 * @example
 * ```ts
 * import { createPaymentRouter } from '@easypayment/express';
 *
 * const client = new EasyPaymentClient({ apiKey: 'ep_live_xxxxx' });
 * app.use('/payments', createPaymentRouter(client));
 * ```
 */

import { Router, type Request, type Response } from 'express';
import { EasyPaymentClient } from '../client';
import type { PaymentRequest } from '../types';
import { EasyPaymentError, InvalidConfigError } from '../errors';

/**
 * Create and return the payment creation router.
 *
 * @param client - Initialised EasyPaymentClient instance
 * @returns Express Router with POST /create endpoint
 */
export function createPaymentRouter(client: EasyPaymentClient): Router {
  const router = Router();

  /**
   * POST /create
   *
   * Create a new payment.
   *
   * Request body:
   * {
   *   "slug": "order-12345",
   *   "amount": 49.99,
   *   "method": "card",
   *   "customerName": "Jane Doe",
   *   "customerEmail": "jane@example.com",
   *   "customerPhone": "+8801712345678"
   * }
   */
  router.post('/create', async (req: Request, res: Response) => {
    try {
      const { slug, amount, method, customerName, customerEmail, customerPhone } =
        req.body;

      // ── Validate required fields ──────────────────────────────────────
      const missingFields: string[] = [];
      if (!slug) missingFields.push('slug');
      if (!amount || amount <= 0) missingFields.push('amount');
      if (!method) missingFields.push('method');
      if (!customerName) missingFields.push('customerName');
      if (!customerEmail) missingFields.push('customerEmail');

      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          error: `Missing or invalid fields: ${missingFields.join(', ')}`,
        });
      }

      // ── Build payment request ─────────────────────────────────────────
      const paymentRequest: PaymentRequest = {
        slug,
        amount: parseFloat(String(amount)),
        method,
        customerName,
        customerEmail,
        customerPhone: customerPhone || '',
      };

      // ── Create payment via API ────────────────────────────────────────
      const result = await client.createPayment(paymentRequest);

      return res.status(201).json({
        success: true,
        message: 'Payment created successfully.',
        data: result,
      });
    } catch (error) {
      return handleError(error, res);
    }
  });

  return router;
}

/**
 * Centralised error handler for payment routes.
 */
function handleError(error: unknown, res: Response): Response {
  if (error instanceof EasyPaymentError) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: error.message,
    });
  }

  console.error('[EasyPayment] Unexpected error:', error);
  return res.status(500).json({
    success: false,
    error: 'An unexpected error occurred.',
  });
}
