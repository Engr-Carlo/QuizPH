import { createHmac, timingSafeEqual } from "crypto";

const PAYMONGO_API_URL = "https://api.paymongo.com/v2";
const SIGNATURE_WINDOW_SECONDS = 5 * 60;

export class PayMongoConfigurationError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export function getPayMongoMode() {
  const mode = process.env.PAYMONGO_MODE?.trim().toLowerCase();
  if (!mode) {
    throw new PayMongoConfigurationError(
      "PAYMONGO_MODE must be explicitly set to test or live.",
    );
  }
  if (mode === "live") return "live";
  if (mode !== "test") {
    throw new PayMongoConfigurationError(
      "PAYMONGO_MODE must be either test or live.",
    );
  }
  return "test";
}

export function getPayMongoSecretKey() {
  const secretKey = process.env.PAYMONGO_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new PayMongoConfigurationError("PayMongo is not configured.");
  }
  const mode = getPayMongoMode();
  if (
    mode === "live" &&
    !secretKey.startsWith("sk_live_")
  ) {
    throw new PayMongoConfigurationError(
      "PAYMONGO_MODE=live requires a live PayMongo secret key.",
    );
  }
  if (
    mode === "test" &&
    !secretKey.startsWith("sk_test_")
  ) {
    throw new PayMongoConfigurationError(
      "PAYMONGO_MODE=test requires a test PayMongo secret key.",
    );
  }
  return secretKey;
}

// Both the API key and the webhook secret are needed, otherwise a payment could succeed without adding credits.
export function isPayMongoConfigured() {
  try {
    getPayMongoSecretKey();
  } catch {
    return false;
  }
  return Boolean(process.env.PAYMONGO_WEBHOOK_SECRET?.trim());
}

function basicAuthorization(secretKey: string) {
  return `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;
}

function paymentMethodTypes() {
  const configured = process.env.PAYMONGO_PAYMENT_METHOD_TYPES
    ?.split(",")
    .map((method) => method.trim().toLowerCase())
    .filter(Boolean);
  return configured?.length
    ? configured
    : ["gcash", "paymaya", "qrph", "card"];
}

export interface CreateCheckoutSessionInput {
  packageName: string;
  amountCentavos: number;
  referenceNumber: string;
  paymentId: string;
  userId: string;
  email: string;
  successUrl: string;
  cancelUrl: string;
}

interface PayMongoCheckoutResponse {
  data: {
    id: string;
    attributes: {
      checkout_url: string;
      livemode: boolean;
    };
  };
}

export async function createPayMongoCheckoutSession(
  input: CreateCheckoutSessionInput,
) {
  const secretKey = getPayMongoSecretKey();
  const response = await fetch(`${PAYMONGO_API_URL}/checkout_sessions`, {
    method: "POST",
    headers: {
      Authorization: basicAuthorization(secretKey),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      data: {
        attributes: {
          line_items: [{
            name: `QuizPH ${input.packageName}`,
            amount: input.amountCentavos,
            currency: "PHP",
            quantity: 1,
          }],
          payment_method_types: paymentMethodTypes(),
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          reference_number: input.referenceNumber,
          send_email_receipt: true,
          billing: { email: input.email },
          metadata: {
            payment_id: input.paymentId,
            user_id: input.userId,
            product: "quizph_paid_credits",
          },
        },
      },
    }),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as PayMongoCheckoutResponse | null;
  if (!response.ok || !payload?.data?.id || !payload.data.attributes.checkout_url) {
    const errors =
      payload && "errors" in payload
        ? JSON.stringify((payload as { errors: unknown }).errors)
        : `PayMongo returned ${response.status}`;
    throw new Error(`PayMongo checkout failed: ${errors}`);
  }
  return {
    checkoutSessionId: payload.data.id,
    checkoutUrl: payload.data.attributes.checkout_url,
    livemode: payload.data.attributes.livemode,
  };
}

function parseSignatureHeader(header: string) {
  const parts = header.split(",").map((part) => part.trim());
  const values = new Map<string, string>();
  for (const part of parts) {
    const separator = part.indexOf("=");
    if (separator > 0) {
      values.set(part.slice(0, separator), part.slice(separator + 1));
    }
  }
  return values;
}

function safeSignatureMatch(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export function verifyPayMongoWebhook(
  rawBody: string,
  signatureHeader: string | null,
) {
  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    throw new PayMongoConfigurationError("PayMongo webhook secret is not configured.");
  }
  if (!signatureHeader) throw new Error("Missing Paymongo-Signature header.");

  const values = parseSignatureHeader(signatureHeader);
  const timestamp = values.get("t");
  if (!timestamp || !/^\d+$/.test(timestamp)) {
    throw new Error("Invalid Paymongo-Signature timestamp.");
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - Number(timestamp)) > SIGNATURE_WINDOW_SECONDS) {
    throw new Error("Expired Paymongo-Signature timestamp.");
  }

  const provided = getPayMongoMode() === "live"
    ? values.get("li")
    : values.get("te");
  if (!provided) throw new Error("Missing PayMongo signature for configured mode.");
  const expected = createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  if (!safeSignatureMatch(expected, provided)) {
    throw new Error("Invalid PayMongo webhook signature.");
  }
}
