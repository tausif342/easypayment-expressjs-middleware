# @easypayment/express

> Official Express.js middleware for the **Easy Payment** Gateway — mount payment routes, handle webhooks, and verify payments with zero boilerplate.

[![npm version](https://img.shields.io/npm/v/@easypayment/express.svg)](https://www.npmjs.com/package/@easypayment/express)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

---

## Features

- 🔌 **Zero-config routes** — mount payment, verification, and webhook endpoints in one line
- 🛡️ **Webhook security** — automatic HMAC-SHA256 signature verification
- 🎯 **Middleware pattern** — API client attached to `req.easypayment`
- 📦 **Composable routes** — use pre-built routers or build your own
- 🔄 **Retry logic** — exponential backoff for transient failures
- 📝 **TypeScript-first** — full type definitions included
- ⚡ **Express 4 & 5** — compatible with both versions

---

## Installation

```bash
npm install @easypayment/express
```

---

## Quick Start

### Option A: Mount all routes automatically

```ts
import express from 'express';
import { easyPaymentMiddleware } from '@easypayment/express';

const app = express();

app.use(express.json());

// Mount all Easy Payment routes at /payments
app.use(
  easyPaymentMiddleware({
    apiKey: 'ep_live_your_api_key',
    webhookSecret: 'whsec_your_webhook_secret',
    mountPath: '/payments',
  })
);

// This creates:
//   POST /payments/create       → Create a payment
//   GET  /payments/verify/:trxId → Verify a payment
//   POST /payments/webhook      → Handle webhooks

app.listen(3000);
```

### Option B: Use the client directly

```ts
import express from 'express';
import { easyPaymentMiddleware, EasyPaymentClient } from '@easypayment/express';

const app = express();
app.use(express.json());

// Attach client to req.easypayment without mounting routes
app.use(
  easyPaymentMiddleware({
    apiKey: 'ep_live_your_api_key',
    mountRoutes: false,
  })
);

// Use the client in your own routes
app.post('/my-payment', async (req, res) => {
  const result = await req.easypayment!.createPayment({
    slug: req.body.slug,
    amount: req.body.amount,
    method: req.body.method,
    customerName: req.body.customerName,
    customerEmail: req.body.customerEmail,
    customerPhone: req.body.customerPhone || '',
  });

  res.json({ success: true, data: result });
});
```

---

## API Reference

### `easyPaymentMiddleware(options)`

Creates Express middleware that initialises the payment client and optionally mounts routes.

**Options:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `apiKey` | `string` | **Required** | Your Easy Payment API key |
| `baseUrl` | `string` | `'https://api.easypayment.io'` | API base URL |
| `mountPath` | `string` | `'/payments'` | Path prefix for auto-mounted routes |
| `mountRoutes` | `boolean` | `true` | Auto-mount pre-built routes |
| `webhookSecret` | `string` | `''` | HMAC secret for webhook verification |
| `verifyWebhookSignature` | `boolean` | `true` | Verify webhook signatures |
| `timeout` | `number` | `30000` | Request timeout (ms) |
| `maxRetries` | `number` | `3` | Max retry attempts |
| `retryDelay` | `number` | `1000` | Base retry delay (ms) |

### `EasyPaymentClient`

```ts
const client = new EasyPaymentClient({ apiKey: 'ep_live_xxxxx' });
```

| Method | Description |
|--------|-------------|
| `createPayment(request)` | Create a payment (POST /api/pay/create) |
| `verifyPayment(trxId)` | Verify a payment (GET /api/pay/verify/:trxId) |
| `refundPayment(request)` | Refund a payment (POST /api/pay/refund) |
| `verifyWebhookSignature(payload, signature, secret)` | Verify webhook HMAC |

### Pre-built Routers

Use routers individually for fine-grained control:

```ts
import {
  createPaymentRouter,
  createWebhookRouter,
  createVerifyRouter,
  EasyPaymentClient,
} from '@easypayment/express';

const client = new EasyPaymentClient({ apiKey: 'ep_live_xxxxx' });

// Mount each router separately
app.use('/pay', createPaymentRouter(client));
app.use('/pay', createVerifyRouter(client));
app.use('/pay', createWebhookRouter(client, {
  webhookSecret: 'whsec_xxxxx',
  onPaymentCompleted: (event) => {
    console.log('Payment completed:', event.trxId);
    // Fulfil the order, send email, etc.
  },
  onPaymentFailed: (event) => {
    console.log('Payment failed:', event.trxId);
  },
}));
```

---

## Routes

### POST `/create`

Create a new payment.

**Request body:**
```json
{
  "slug": "order-12345",
  "amount": 49.99,
  "method": "card",
  "customerName": "Jane Doe",
  "customerEmail": "jane@example.com",
  "customerPhone": "+8801712345678"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Payment created successfully.",
  "data": {
    "trxId": "EP-TRX-abc123",
    "status": "pending",
    "checkoutUrl": "https://checkout.easypayment.io/abc123",
    "amount": 49.99,
    "createdAt": "2024-06-15T10:30:00Z"
  }
}
```

### GET `/verify/:trxId`

Verify a payment status.

**Response:**
```json
{
  "success": true,
  "data": {
    "trxId": "EP-TRX-abc123",
    "status": "paid",
    "amount": 49.99,
    "paidAt": "2024-06-15T10:35:00Z"
  }
}
```

### POST `/webhook`

Handle webhook notifications. Features:
- Automatic HMAC-SHA256 signature verification
- Event-specific callbacks (`onPaymentCompleted`, `onPaymentFailed`, `onPaymentRefunded`)
- Raw body capture for accurate signature verification
- Returns 200 to acknowledge receipt, 401 for bad signatures

---

## Webhook Event Handling

```ts
app.use(
  easyPaymentMiddleware({
    apiKey: 'ep_live_xxxxx',
    webhookSecret: 'whsec_xxxxx',
    mountPath: '/payments',
  })
);
```

Or with the standalone webhook router:

```ts
import { createWebhookRouter } from '@easypayment/express';

app.use('/payments', createWebhookRouter(client, {
  webhookSecret: 'whsec_xxxxx',
  onPaymentCompleted: (event) => {
    // Fulfil the order
    Order.findByPk(event.slug).then(order => {
      order.update({ status: 'paid' });
      sendConfirmationEmail(order);
    });
  },
  onPaymentFailed: (event) => {
    // Notify the customer
    notifyCustomer(event.trxId, 'Payment failed');
  },
  onPaymentRefunded: (event) => {
    // Process the refund
    Order.findByPk(event.slug).then(order => {
      order.update({ status: 'refunded' });
    });
  },
  onWebhook: (event) => {
    // Log all webhook events
    console.log(`[Webhook] ${event.event}: ${event.trxId}`);
  },
}));
```

---

## Error Handling

All errors extend `EasyPaymentError`:

```ts
import {
  EasyPaymentError,
  PaymentCreationError,
  PaymentVerificationError,
  PaymentRefundError,
  NetworkError,
  InvalidConfigError,
  WebhookSignatureError,
} from '@easypayment/express';

app.use((err, req, res, next) => {
  if (err instanceof WebhookSignatureError) {
    return res.status(401).json({ error: 'Invalid webhook signature.' });
  }

  if (err instanceof NetworkError) {
    return res.status(503).json({ error: 'Payment service unavailable.' });
  }

  if (err instanceof EasyPaymentError) {
    return res.status(err.statusCode || 500).json({ error: err.message });
  }

  next(err);
});
```

---

## Using `req.easypayment`

When the middleware is mounted, the API client is available on every request:

```ts
app.use(easyPaymentMiddleware({ apiKey: 'ep_live_xxxxx' }));

app.post('/checkout', async (req, res) => {
  // Access the client directly
  const result = await req.easypayment!.createPayment({
    slug: req.body.orderId,
    amount: req.body.total,
    method: 'card',
    customerName: req.user.name,
    customerEmail: req.user.email,
    customerPhone: req.user.phone,
  });

  res.json({ trxId: result.trxId });
});
```

---

## Types

```typescript
interface PaymentRequest {
  slug: string;
  amount: number;
  method: 'card' | 'mobile_banking' | 'bank_transfer' | 'crypto' | 'wallet';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

interface PaymentResponse {
  trxId: string;
  status: PaymentStatus;
  checkoutUrl?: string;
  slug: string;
  amount: number;
  currency?: string;
  createdAt: string;
}

interface PaymentVerification {
  trxId: string;
  status: PaymentStatus;
  amount: number;
  currency?: string;
  paidAt: string | null;
  method?: PaymentMethod;
}

interface WebhookEvent {
  trxId: string;
  event: string;
  status: PaymentStatus;
  amount: number;
  currency?: string;
  method?: PaymentMethod;
  slug?: string;
  timestamp?: string;
  [key: string]: unknown;
}
```

---

## Sandbox Testing

```ts
app.use(
  easyPaymentMiddleware({
    apiKey: 'ep_test_your_sandbox_key',
    baseUrl: 'https://sandbox-api.easypayment.io',
    verifyWebhookSignature: false, // Only in development!
  })
);
```

---

## Requirements

- Node.js ≥ 18.0.0
- Express ≥ 4.18 or ≥ 5.0
- TypeScript ≥ 5.0 (recommended)

---

## Support

- 📧 Email: dev@easypayment.io
- 📖 Docs: https://docs.easypayment.io/express
- 🐛 Issues: https://github.com/easypayment/expressjs-middleware/issues

---

## License

MIT © [Easy Payment](./LICENSE)
