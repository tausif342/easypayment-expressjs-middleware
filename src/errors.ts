/**
 * Custom error classes for the Easy Payment Express.js middleware.
 *
 * All SDK errors inherit from `EasyPaymentError` so consumers can
 * distinguish SDK errors from generic JavaScript errors.
 *
 * @example
 * ```ts
 * import { EasyPaymentError, NetworkError } from '@easypayment/express';
 *
 * try {
 *   await client.createPayment(request);
 * } catch (error) {
 *   if (error instanceof NetworkError) {
 *     // Handle network failure
 *   } else if (error instanceof EasyPaymentError) {
 *     // Handle any SDK error
 *   }
 * }
 * ```
 */

/**
 * Base error class for all Easy Payment SDK errors.
 */
export class EasyPaymentError extends Error {
  /** HTTP status code from the gateway, if applicable. */
  public readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'EasyPaymentError';
    this.statusCode = statusCode;

    // Restore prototype chain (required for extending built-in classes)
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when payment creation fails.
 */
export class PaymentCreationError extends EasyPaymentError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'PaymentCreationError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when payment verification fails.
 */
export class PaymentVerificationError extends EasyPaymentError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'PaymentVerificationError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a refund request fails.
 */
export class PaymentRefundError extends EasyPaymentError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'PaymentRefundError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a network request fails entirely (no response from server).
 */
export class NetworkError extends EasyPaymentError {
  constructor(message: string) {
    super(message);
    this.name = 'NetworkError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the SDK is misconfigured or not initialised.
 */
export class InvalidConfigError extends EasyPaymentError {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidConfigError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when a webhook signature verification fails.
 */
export class WebhookSignatureError extends EasyPaymentError {
  constructor(message: string) {
    super(message);
    this.name = 'WebhookSignatureError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
