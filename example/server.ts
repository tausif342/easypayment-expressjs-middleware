/**
 * Example Express.js server using the Easy Payment middleware.
 *
 * This example demonstrates:
 *   1. Mounting the middleware with automatic routes
 *   2. Using the client directly in custom routes
 *   3. Handling webhook events
 *   4. Custom payment and verification endpoints
 *
 * Run:
 *   npx ts-node example/server.ts
 *
 * Or compile and run:
 *   tsc example/server.ts --outDir dist/example && node dist/example/server.js
 */

import express from 'express';
import {
  easyPaymentMiddleware,
  EasyPaymentClient,
} from '../src';

// ─── App Setup ────────────────────────────────────────────────────────────────

const app = express();

// Parse JSON bodies (required for the middleware to work)
app.use(express.json());

// ─── Option A: Mount all routes automatically ─────────────────────────────────

app.use(
  easyPaymentMiddleware({
    apiKey: process.env.EASYPAYMENT_API_KEY || 'ep_test_your_api_key',
    baseUrl: process.env.EASYPAYMENT_BASE_URL || 'https://sandbox-api.easypayment.io',
    webhookSecret: process.env.EASYPAYMENT_WEBHOOK_SECRET || '',
    mountPath: '/api/payments',
    mountRoutes: true,

    // Webhook event handlers (these are passed to the webhook route)
    // Note: You can also access these via the webhook route options
  })
);

// ─── Option B: Use the client directly in custom routes ───────────────────────

/**
 * Create a standalone client for use in your own routes.
 * Alternatively, access the client via `req.easypayment` in routes
 * that are children of the middleware.
 */
const paymentClient = new EasyPaymentClient({
  apiKey: process.env.EASYPAYMENT_API_KEY || 'ep_test_your_api_key',
  baseUrl: process.env.EASYPAYMENT_BASE_URL || 'https://sandbox-api.easypayment.io',
});

/**
 * Custom payment endpoint that adds extra business logic.
 */
app.post('/api/custom-payment', async (req, res) => {
  try {
    const { slug, amount, method, customerName, customerEmail, customerPhone } = req.body;

    // ── Your custom validation / authorization logic ──────────────────────
    if (!req.headers['x-user-token']) {
      return res.status(401).json({ error: 'User token required.' });
    }

    // ── Create payment ────────────────────────────────────────────────────
    const result = await paymentClient.createPayment({
      slug,
      amount,
      method: method || 'card',
      customerName,
      customerEmail,
      customerPhone: customerPhone || '',
    });

    // ── Your custom post-payment logic ────────────────────────────────────
    console.log(`[CustomPayment] Created: ${result.trxId} for ${slug}`);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Custom verification endpoint with order fulfilment.
 */
app.get('/api/custom-verify/:trxId', async (req, res) => {
  try {
    const { trxId } = req.params;
    const result = await paymentClient.verifyPayment(trxId);

    if (result.status === 'paid') {
      // ── Fulfil the order ────────────────────────────────────────────────
      console.log(`[CustomVerify] Payment confirmed for ${trxId}`);
      // ... update your database, send email, etc.
    }

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * Custom refund endpoint with authorisation check.
 */
app.post('/api/custom-refund', async (req, res) => {
  try {
    const { trxId } = req.body;

    // ── Authorisation check ───────────────────────────────────────────────
    if (!req.headers['x-admin-token']) {
      return res.status(403).json({ error: 'Admin token required for refunds.' });
    }

    const result = await paymentClient.refundPayment({ trxId });

    console.log(`[CustomRefund] Refund processed: ${result.refundTrxId}`);

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.message,
    });
  }
});

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Root ─────────────────────────────────────────────────────────────────────

app.get('/', (_req, res) => {
  res.json({
    name: 'Easy Payment Express.js Example',
    version: '1.0.0',
    endpoints: {
      // Auto-mounted by middleware
      createPayment: 'POST /api/payments/create',
      verifyPayment: 'GET /api/payments/verify/:trxId',
      webhook: 'POST /api/payments/webhook',
      // Custom routes
      customPayment: 'POST /api/custom-payment',
      customVerify: 'GET /api/custom-verify/:trxId',
      customRefund: 'POST /api/custom-refund',
    },
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT || '3000', 10);

app.listen(PORT, () => {
  console.log(`\n🚀 Easy Payment Example Server running on http://localhost:${PORT}`);
  console.log(`\n📋 Available endpoints:`);
  console.log(`   POST /api/payments/create      — Create a payment (auto-mounted)`);
  console.log(`   GET  /api/payments/verify/:id   — Verify a payment (auto-mounted)`);
  console.log(`   POST /api/payments/webhook      — Webhook handler (auto-mounted)`);
  console.log(`   POST /api/custom-payment        — Custom payment endpoint`);
  console.log(`   GET  /api/custom-verify/:id     — Custom verification endpoint`);
  console.log(`   POST /api/custom-refund         — Custom refund endpoint`);
  console.log(`   GET  /health                    — Health check\n`);
});
