/**
 * TypeScript type definitions for the Easy Payment Express.js middleware.
 *
 * All public types are re-exported from `src/index.ts`.
 */

// ─── Configuration ────────────────────────────────────────────────────────────

/**
 * SDK configuration for the Easy Payment client.
 */
export interface EasyPaymentConfig {
  /** Your merchant API key (starts with `ep_`). */
  apiKey: string;
  /** Override the default API base URL. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Default: 30000 */
  timeout?: number;
  /** Maximum retry attempts. Default: 3 */
  maxRetries?: number;
  /** Delay between retries in milliseconds. Default: 1000 */
  retryDelay?: number;
}

// ─── Payment ──────────────────────────────────────────────────────────────────

/** Supported payment methods. */
export type PaymentMethod = 'card' | 'mobile_banking' | 'bank_transfer' | 'crypto' | 'wallet';

/** Possible payment statuses. */
export type PaymentStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'refunded' | 'cancelled';

/**
 * Payment creation request payload.
 * Maps to POST /api/pay/create.
 */
export interface PaymentRequest {
  /** Unique identifier for the payment (e.g. order ID). */
  slug: string;
  /** Payment amount. */
  amount: number;
  /** Selected payment method. */
  method: PaymentMethod;
  /** Full name of the customer. */
  customerName: string;
  /** Email address of the customer. */
  customerEmail: string;
  /** Phone number of the customer. */
  customerPhone: string;
}

/**
 * Payment creation response from the gateway.
 */
export interface PaymentResponse {
  /** Unique transaction ID assigned by the gateway. */
  trxId: string;
  /** Current payment status. */
  status: PaymentStatus;
  /** Checkout URL for the customer (if applicable). */
  checkoutUrl?: string;
  /** Original slug from the request. */
  slug: string;
  /** Amount confirmed by the gateway. */
  amount: number;
  /** Currency code. */
  currency?: string;
  /** ISO-8601 timestamp of creation. */
  createdAt: string;
}

// ─── Verification ─────────────────────────────────────────────────────────────

/**
 * Payment verification response.
 * Maps to GET /api/pay/verify/{trxId}.
 */
export interface PaymentVerification {
  /** Transaction ID. */
  trxId: string;
  /** Current payment status. */
  status: PaymentStatus;
  /** Amount. */
  amount: number;
  /** Currency code. */
  currency?: string;
  /** ISO-8601 timestamp when payment was confirmed. */
  paidAt: string | null;
  /** Payment method used. */
  method?: PaymentMethod;
}

// ─── Refund ───────────────────────────────────────────────────────────────────

/**
 * Refund request payload.
 * Maps to POST /api/pay/refund.
 */
export interface RefundRequest {
  /** Transaction ID to refund. */
  trxId: string;
}

/**
 * Refund response from the gateway.
 */
export interface RefundResponse {
  /** Refund transaction ID. */
  refundTrxId: string;
  /** Original transaction ID. */
  originalTrxId: string;
  /** Refund status. */
  status: 'refunded' | 'pending';
  /** Refunded amount. */
  amount: number;
  /** ISO-8601 timestamp of the refund. */
  refundedAt: string;
}

// ─── Webhook ──────────────────────────────────────────────────────────────────

/**
 * Webhook event payload received from the Easy Payment Gateway.
 */
export interface WebhookEvent {
  /** Transaction ID. */
  trxId: string;
  /** Event type (e.g. 'payment.completed', 'payment.failed'). */
  event: string;
  /** Current payment status. */
  status: PaymentStatus;
  /** Payment amount. */
  amount: number;
  /** Currency code. */
  currency?: string;
  /** Payment method used. */
  method?: PaymentMethod;
  /** Order slug. */
  slug?: string;
  /** ISO-8601 timestamp of the event. */
  timestamp?: string;
  /** Additional data. */
  [key: string]: unknown;
}
