/**
 * EasyPaymentClient — API client for the Easy Payment Gateway.
 *
 * Provides methods for payment creation, verification, and refunds
 * with automatic retry logic and proper error handling.
 *
 * @example
 * ```ts
 * const client = new EasyPaymentClient({
 *   apiKey: 'ep_live_xxxxx',
 *   baseUrl: 'https://api.easypayment.io',
 * });
 *
 * const result = await client.createPayment({
 *   slug: 'order-12345',
 *   amount: 49.99,
 *   method: 'card',
 *   customerName: 'Jane Doe',
 *   customerEmail: 'jane@example.com',
 *   customerPhone: '+8801712345678',
 * });
 * ```
 */

import type {
  EasyPaymentConfig,
  PaymentRequest,
  PaymentResponse,
  PaymentVerification,
  RefundRequest,
  RefundResponse,
} from './types';
import {
  PaymentCreationError,
  PaymentVerificationError,
  PaymentRefundError,
  NetworkError,
} from './errors';

/** Default production base URL. */
const DEFAULT_BASE_URL = 'https://api.easypayment.io';

/** Default request timeout in milliseconds. */
const DEFAULT_TIMEOUT = 30_000;

/** Default maximum retry attempts. */
const DEFAULT_MAX_RETRIES = 3;

/** Default delay between retries in milliseconds. */
const DEFAULT_RETRY_DELAY = 1_000;

export class EasyPaymentClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly retryDelay: number;

  constructor(config: EasyPaymentConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || DEFAULT_BASE_URL;
    this.timeout = config.timeout || DEFAULT_TIMEOUT;
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.retryDelay = config.retryDelay ?? DEFAULT_RETRY_DELAY;
  }

  // ─── Create Payment ──────────────────────────────────────────────────────

  /**
   * Create a new payment through the Easy Payment Gateway.
   *
   * Maps to: POST /api/pay/create
   *
   * @param request - Payment details
   * @returns Payment response from the gateway
   *
   * @example
   * ```ts
   * const result = await client.createPayment({
   *   slug: 'order-12345',
   *   amount: 49.99,
   *   method: 'card',
   *   customerName: 'Jane Doe',
   *   customerEmail: 'jane@example.com',
   *   customerPhone: '+8801712345678',
   * });
   * console.log(result.trxId); // "EP-TRX-abc123"
   * ```
   */
  async createPayment(request: PaymentRequest): Promise<PaymentResponse> {
    return this.sendRequest<PaymentResponse>('POST', '/api/pay/create', request);
  }

  // ─── Verify Payment ──────────────────────────────────────────────────────

  /**
   * Verify the status of an existing payment.
   *
   * Maps to: GET /api/pay/verify/{trxId}
   *
   * @param trxId - Transaction ID returned by createPayment()
   * @returns Verification result
   *
   * @example
   * ```ts
   * const verification = await client.verifyPayment('EP-TRX-abc123');
   * if (verification.status === 'paid') {
   *   console.log('Payment confirmed!');
   * }
   * ```
   */
  async verifyPayment(trxId: string): Promise<PaymentVerification> {
    const encodedTrxId = encodeURIComponent(trxId);
    return this.sendRequest<PaymentVerification>(
      'GET',
      `/api/pay/verify/${encodedTrxId}`
    );
  }

  // ─── Refund Payment ──────────────────────────────────────────────────────

  /**
   * Request a refund for an existing payment.
   *
   * Maps to: POST /api/pay/refund
   *
   * @param request - Refund request containing the transaction ID
   * @returns Refund response
   *
   * @example
   * ```ts
   * const refund = await client.refundPayment({ trxId: 'EP-TRX-abc123' });
   * console.log(refund.status); // "refunded" or "pending"
   * ```
   */
  async refundPayment(request: RefundRequest): Promise<RefundResponse> {
    return this.sendRequest<RefundResponse>('POST', '/api/pay/refund', request);
  }

  // ─── Webhook Signature Verification ──────────────────────────────────────

  /**
   * Verify the HMAC-SHA256 signature of an incoming webhook payload.
   *
   * @param payload   - Raw request body as a string
   * @param signature - Signature from the X-EasyPayment-Signature header
   * @param secret    - Webhook secret for HMAC computation
   * @returns True if the signature is valid
   */
  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
    const crypto = require('crypto');
    const computed = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(computed),
      Buffer.from(signature)
    );
  }

  // ─── Private Helpers ─────────────────────────────────────────────────────

  /**
   * Send an HTTP request to the Easy Payment API with retry logic.
   */
  private async sendRequest<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl.replace(/\/+$/, '')}${path}`;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-API-Key': this.apiKey,
        };

        const fetchOptions: RequestInit = {
          method,
          headers,
          signal: AbortSignal.timeout(this.timeout),
        };

        if (body && method === 'POST') {
          fetchOptions.body = JSON.stringify(body);
        }

        const response = await fetch(url, fetchOptions);
        const data = await response.json();

        if (!response.ok) {
          const errorMessage =
            data.message || `API error (HTTP ${response.status})`;

          // Don't retry client errors (except 429 rate limit)
          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            if (path === '/api/pay/create') {
              throw new PaymentCreationError(errorMessage, response.status);
            } else if (path.includes('/verify')) {
              throw new PaymentVerificationError(errorMessage, response.status);
            } else if (path.includes('/refund')) {
              throw new PaymentRefundError(errorMessage, response.status);
            }
            throw new PaymentCreationError(errorMessage, response.status);
          }

          lastError = new PaymentCreationError(errorMessage, response.status);
        } else {
          return data as T;
        }
      } catch (error) {
        if (
          error instanceof PaymentCreationError ||
          error instanceof PaymentVerificationError ||
          error instanceof PaymentRefundError
        ) {
          throw error;
        }

        lastError = new NetworkError(
          `Network error: ${(error as Error).message}`
        );
      }

      // Retry delay (with exponential backoff)
      if (attempt < this.maxRetries) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError || new NetworkError('Unknown error occurred during API request.');
  }
}
