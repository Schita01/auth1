#!/usr/bin/env node
/**
 * Local Flitt Sandbox payment server for Khidi (`auth1`).
 *
 * Keeps merchant credentials strictly server-side (never in NEXT_PUBLIC_* or client bundles)
 * while letting `auth1` remain a static export (`output: "export"`) for GitHub Pages.
 *
 * Built against the installed Flitt Integration Skill docs:
 * - source_md/docs/api/create-order.md      (POST https://pay.flitt.com/api/checkout/url)
 * - source_md/docs/api/order-status.md      (POST https://pay.flitt.com/api/status/order_id)
 * - source_md/docs/api/building-signature.md (SHA-1 request & response signatures)
 * - source_md/docs/api/callbacks.md         (POST callback HTTP 200 OK)
 * - source_md/docs/api/testing.md           (Sandbox merchant_id 1549901 / secret "test")
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FLITT_BASE = "https://pay.flitt.com";
const PORT = Number(process.env.FLITT_PORT || 4010);
const HOST = process.env.FLITT_HOST || "127.0.0.1";
const SANDBOX_MODE = process.env.FLITT_SANDBOX !== "0";

// Read merchant credentials from environment. Sandbox defaults from docs.flitt.com/api/testing/
// are used only when SANDBOX_MODE is active for local testing.
const MERCHANT_ID = Number(process.env.FLITT_MERCHANT_ID || (SANDBOX_MODE ? 1549901 : 0));
const PAYMENT_SECRET = process.env.FLITT_PAYMENT_SECRET || (SANDBOX_MODE ? "test" : "");
const DEFAULT_AMOUNT_TETRI = Number(process.env.FLITT_AMOUNT_TETRI || 6000); // 60.00 GEL
const CURRENCY = process.env.FLITT_CURRENCY || "GEL";
const STORE_FILE = path.resolve(__dirname, "..", ".next", "flitt-sandbox-orders.json");

if (!MERCHANT_ID || !PAYMENT_SECRET) {
  console.error("[flitt] Missing FLITT_MERCHANT_ID or FLITT_PAYMENT_SECRET.");
  process.exit(1);
}

/** @type {Map<string, Record<string, unknown>>} */
const orders = new Map();

function loadOrders() {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
    for (const [id, entry] of Object.entries(raw)) orders.set(id, entry);
  } catch {
    // Ignore corrupt local dev cache
  }
}

function saveOrders() {
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(Object.fromEntries(orders), null, 2));
  } catch {
    // Non-fatal in dev
  }
}

/**
 * Flitt SHA-1 signature builder (source_md/docs/api/building-signature.md).
 * Excludes signature/response_signature_string and empty/null/undefined values while keeping 0/"0".
 */
export function buildFlittSignature(params, secretKey = PAYMENT_SECRET) {
  const keys = Object.keys(params)
    .filter((key) => {
      if (key === "signature" || key === "response_signature_string") return false;
      const value = params[key];
      return value !== undefined && value !== null && value !== "";
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const parts = [String(secretKey), ...keys.map((key) => String(params[key]))];
  return crypto.createHash("sha1").update(parts.join("|"), "utf8").digest("hex");
}

export function verifyFlittSignature(responseObj, secretKey = PAYMENT_SECRET) {
  const received = typeof responseObj?.signature === "string" ? responseObj.signature.toLowerCase() : "";
  if (!/^[a-f0-9]{40}$/.test(received)) return false;
  const expected = buildFlittSignature(responseObj, secretKey);
  return crypto.timingSafeEqual(Buffer.from(received, "utf8"), Buffer.from(expected, "utf8"));
}

function formatAmount(amountMinor, currency = CURRENCY) {
  const major = Number(amountMinor) / 100;
  return `${major.toFixed(2)} ${currency}`;
}

function addSixMonthsIso() {
  const date = new Date();
  date.setMonth(date.getMonth() + 6);
  return date.toISOString();
}

function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== "string") return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) {
      return true;
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl && parsed.origin === new URL(siteUrl).origin) return true;
    return false;
  } catch {
    return false;
  }
}

function mapOrderStatus(orderStatus) {
  if (orderStatus === "approved") return "paid";
  if (orderStatus === "declined" || orderStatus === "expired" || orderStatus === "reversed") return "failed";
  return "pending";
}

async function callFlitt(endpoint, requestParams) {
  const signed = { ...requestParams, merchant_id: MERCHANT_ID, version: "1.0.1" };
  signed.signature = buildFlittSignature(signed, PAYMENT_SECRET);

  const response = await fetch(`${FLITT_BASE}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ request: signed }),
  });

  if (!response.ok) {
    throw new Error(`FLITT_HTTP_${response.status}`);
  }
  const payload = await response.json();
  if (!payload || typeof payload !== "object" || !payload.response) {
    throw new Error("FLITT_INVALID_RESPONSE");
  }
  return payload.response;
}

async function createCheckout({ purpose = "register", lang = "ka", email, returnOrigin, amountMinor }) {
  const safeLang = lang === "en" ? "en" : "ka";
  const safeOrigin = isAllowedOrigin(returnOrigin) ? returnOrigin : "http://localhost:3000";
  const amount = Number(amountMinor) > 0 ? Number(amountMinor) : DEFAULT_AMOUNT_TETRI;
  const suffix = crypto.randomBytes(4).toString("hex");
  const orderId = `khidi_${purpose === "renew" ? "renew" : "reg"}_${Date.now()}_${suffix}`;
  const orderDesc =
    purpose === "renew"
      ? "Khidi AAC 6-month access renewal"
      : "Khidi AAC 6-month individual access";

  const returnUrl = new URL(`http://localhost:${PORT}/flitt/return`);
  returnUrl.searchParams.set("order_id", orderId);
  returnUrl.searchParams.set("lang", safeLang);
  returnUrl.searchParams.set("return_origin", safeOrigin);

  const params = {
    order_id: orderId,
    order_desc: orderDesc,
    amount,
    currency: CURRENCY,
    lang: safeLang,
    response_url: returnUrl.toString(),
  };
  if (typeof email === "string" && email.includes("@")) {
    params.sender_email = email.trim();
  }

  const flitt = await callFlitt("/api/checkout/url", params);
  if (flitt.response_status !== "success" || !flitt.checkout_url) {
    throw new Error(flitt.error_message || "FLITT_CHECKOUT_FAILED");
  }

  const record = {
    id: orderId,
    status: "pending",
    expiresAt: null,
    checkoutUrl: flitt.checkout_url,
    provider: "flitt",
    sandbox: SANDBOX_MODE,
    amount,
    currency: CURRENCY,
    amountLabel: formatAmount(amount, CURRENCY),
    flittStatus: "created",
    flittPaymentId: flitt.payment_id ?? null,
    maskedCard: null,
    responseDescription: null,
    signatureVerified: false,
    createdAt: new Date().toISOString(),
  };
  orders.set(orderId, record);
  saveOrders();
  return record;
}

async function fetchOrderStatus(orderId) {
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(orderId)) {
    throw new Error("INVALID_ORDER_ID");
  }
  const flitt = await callFlitt("/api/status/order_id", { order_id: orderId });
  if (flitt.response_status !== "success") {
    throw new Error(flitt.error_message || "FLITT_STATUS_FAILED");
  }

  const signatureVerified = verifyFlittSignature(flitt, PAYMENT_SECRET);
  const existing = orders.get(orderId) ?? {};
  // Per Flitt docs: response_status describes API transport only; order_status is the payment outcome.
  // Require verified signature before treating an order as paid.
  const rawStatus = String(flitt.order_status || "processing");
  const mappedStatus = signatureVerified ? mapOrderStatus(rawStatus) : "pending";
  const amountMinor = Number(flitt.actual_amount || flitt.amount || existing.amount || DEFAULT_AMOUNT_TETRI);
  const currency = String(flitt.actual_currency || flitt.currency || existing.currency || CURRENCY);

  const record = {
    ...existing,
    id: orderId,
    status: mappedStatus,
    expiresAt: mappedStatus === "paid" ? existing.expiresAt || addSixMonthsIso() : null,
    checkoutUrl: existing.checkoutUrl || "",
    provider: "flitt",
    sandbox: SANDBOX_MODE,
    amount: amountMinor,
    currency,
    amountLabel: formatAmount(amountMinor, currency),
    flittStatus: rawStatus,
    flittPaymentId: flitt.payment_id ?? existing.flittPaymentId ?? null,
    maskedCard: flitt.masked_card || existing.maskedCard || null,
    responseDescription: flitt.response_description || null,
    signatureVerified,
    updatedAt: new Date().toISOString(),
  };
  orders.set(orderId, record);
  saveOrders();
  return record;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 64 * 1024) {
        req.destroy();
        reject(new Error("BODY_TOO_LARGE"));
      }
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

function setCors(req, res) {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  } else {
    res.setHeader("Access-Control-Allow-Origin", "http://localhost:3000");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
}

function sendJson(req, res, statusCode, body) {
  setCors(req, res);
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function runSelfTest() {
  // 1. Canonical signature vector matching the exact string in source_md/docs/api/building-signature.md:
  //    sha1("test|1000|GEL|1549901|Test payment|TestOrder2|http://myshop/callback/")
  const docVector = buildFlittSignature(
    {
      server_callback_url: "http://myshop/callback/",
      order_id: "TestOrder2",
      currency: "GEL",
      merchant_id: 1549901,
      order_desc: "Test payment",
      amount: 1000,
    },
    "test",
  );
  assert.equal(docVector, "cd0edb710cbbdb6c2a4d965cdb91fdfabc343215", "Canonical Flitt signature vector mismatch");

  // 2. Verify numeric 0 / "0" values stay in signature while "" / null / undefined are omitted
  const zeroCheck = buildFlittSignature({ a: "0", b: 0, c: "", d: null, e: undefined, signature: "ignored", response_signature_string: "ignored" }, "test");
  const zeroExpected = crypto.createHash("sha1").update("test|0|0", "utf8").digest("hex");
  assert.equal(zeroCheck, zeroExpected, "Zero handling mismatch");

  // 3. Live sandbox roundtrip against https://pay.flitt.com
  const created = await createCheckout({ purpose: "register", lang: "en", email: "selftest@khidi.online.ge", returnOrigin: "http://localhost:3000" });
  assert.ok(created.checkoutUrl.startsWith("https://pay.flitt.com/"), "Expected Flitt checkout_url");

  const status = await fetchOrderStatus(created.id);
  assert.equal(status.signatureVerified, true, "Flitt status response signature failed verification");
  assert.equal(status.flittStatus, "created", `Expected created status, got ${status.flittStatus}`);

  console.log(
    JSON.stringify(
      {
        ok: true,
        docVector: "pass",
        zeroHandling: "pass",
        sandboxCheckout: { orderId: created.id, checkoutUrl: created.checkoutUrl, flittPaymentId: created.flittPaymentId },
        sandboxStatus: { orderStatus: status.flittStatus, mapped: status.status, signatureVerified: status.signatureVerified },
      },
      null,
      2,
    ),
  );
}

if (process.argv.includes("--test")) {
  runSelfTest().catch((error) => {
    console.error("[flitt:test] FAILED:", error.message);
    process.exit(1);
  });
} else {
  loadOrders();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://localhost:${PORT}`);

    if (req.method === "OPTIONS") {
      setCors(req, res);
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      if (req.method === "GET" && url.pathname === "/flitt/health") {
        sendJson(req, res, 200, { ok: true, sandbox: SANDBOX_MODE, merchantId: MERCHANT_ID, currency: CURRENCY, amountLabel: formatAmount(DEFAULT_AMOUNT_TETRI) });
        return;
      }

      if (req.method === "POST" && url.pathname === "/flitt/checkout") {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const record = await createCheckout(body);
        console.log(`[flitt] checkout created order_id=${record.id} amount=${record.amountLabel}`);
        sendJson(req, res, 200, record);
        return;
      }

      if (req.method === "GET" && url.pathname.startsWith("/flitt/status/")) {
        const orderId = decodeURIComponent(url.pathname.slice("/flitt/status/".length));
        const record = await fetchOrderStatus(orderId);
        console.log(`[flitt] status order_id=${orderId} flitt=${record.flittStatus} verified=${record.signatureVerified}`);
        sendJson(req, res, 200, record);
        return;
      }

      // Flitt redirects the payer's browser to response_url via POST (or GET).
      // Verify status server-side, then 303-redirect cleanly to the static Next.js pending page.
      if ((req.method === "POST" || req.method === "GET") && url.pathname === "/flitt/return") {
        const raw = req.method === "POST" ? await readBody(req) : "";
        let orderId = url.searchParams.get("order_id") || "";
        const lang = url.searchParams.get("lang") === "en" ? "en" : "ka";
        const rawOrigin = url.searchParams.get("return_origin") || "http://localhost:3000";
        const safeOrigin = isAllowedOrigin(rawOrigin) ? rawOrigin : "http://localhost:3000";

        if (!orderId && raw) {
          const contentType = String(req.headers["content-type"] || "");
          if (contentType.includes("application/json")) {
            const parsed = JSON.parse(raw);
            orderId = parsed.order_id || parsed.response?.order_id || "";
          } else {
            orderId = new URLSearchParams(raw).get("order_id") || "";
          }
        }

        if (orderId) {
          await fetchOrderStatus(orderId).catch(() => undefined);
        }

        const prefix = lang === "en" ? "/en" : "";
        const target = `${safeOrigin}${prefix}/payment/pending/?id=${encodeURIComponent(orderId)}`;
        res.writeHead(303, { Location: target });
        res.end();
        return;
      }

      // Server-to-server callback endpoint (source_md/docs/api/callbacks.md)
      if (req.method === "POST" && url.pathname === "/flitt/callback") {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const payload = body.response ?? body;
        if (!verifyFlittSignature(payload, PAYMENT_SECRET)) {
          sendJson(req, res, 400, { ok: false, error: "INVALID_SIGNATURE" });
          return;
        }
        if (payload.order_id) {
          await fetchOrderStatus(String(payload.order_id)).catch(() => undefined);
        }
        sendJson(req, res, 200, { ok: true });
        return;
      }

      sendJson(req, res, 404, { error: "NOT_FOUND" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "INTERNAL_ERROR";
      console.error(`[flitt] error path=${url.pathname} message=${message}`);
      sendJson(req, res, 502, { error: message });
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`[flitt] sandbox payment server listening on http://localhost:${PORT} (merchant=${MERCHANT_ID}, sandbox=${SANDBOX_MODE})`);
  });
}
