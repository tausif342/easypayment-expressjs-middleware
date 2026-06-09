/**
 * Payment verification route for Express.js.
 *
 * Provides a GET endpoint that verifies a payment's status
 * through the Easy Payment Gateway.
 *
 * Route: GET /verify/:trxId
 *
 * @example
 * ```ts
 * import { createVerifyRouter } from '@easypayment/express';
 *
 * const client = new EasyPaymentClient({ apiKey: 'ep_live_xxxxx' });
 * app.use('/payments', createVerifyRouter(client));
 * ```
 */

import { Router, type Request, type Response } from 'express';
import { EasyPaymentClient } from '../client';
import { EasyPaymentError } from '../errors';

/**
 * Create and return the payment verification router.
 *
 * @param client - Initialised EasyPaymentClient instance
 * @returns Express Router with GET /verify/:trxId endpoint
 */
export function createVerifyRouter(client: EasyPaymentClient): Router {
  const router = Router();

  /**
   * GET /verify/:trxId
   *
   * Verify the status of an existing payment.
   *
   * URL parameters:
   *   :trxId — Transaction ID to verify
   *
   * Response:
   * {
   *   "success": true,
   *   "data": {
   *     "trxId": "EP-TRX-abc123",
   *     "status": "paid",
   *     "amount": 49.99,
   *     "paidAt": "2024-06-15T10:35:00Z"
   *   }
   * }
   */
  router.get('/verify/:trxId', async (req: Request, res: Response) => {
    try {
      const { trxId } = req.params;

      // ── Validate trxId parameter ──────────────────────────────────────
      if (!trxId || typeof trxId !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Transaction ID (trxId) is required in the URL path.',
        });
      }

      // ── Verify payment via API ────────────────────────────────────────
      const result = await client.verifyPayment(trxId);

      return res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      if (error instanceof EasyPaymentError) {
        const statusCode = error.statusCode || 500;
        return res.status(statusCode).json({
          success: false,
          error: error.message,
        });
      }

      console.error('[EasyPayment] Verification error:', error);
      return res.status(500).json({
        success: false,
        error: 'An unexpected error occurred during verification.',
      });
    }
  });

  return router;
}
