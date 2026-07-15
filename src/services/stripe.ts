import Stripe from "stripe";
import { config } from "../config.js";
import { logger } from "../utils/logger.js";
import { ExternalServiceError } from "../utils/errors.js";

let stripeClient: Stripe | null = null;

function getStripe(): Stripe {
  if (!stripeClient) {
    if (!config.stripeSecretKey) {
      throw new ExternalServiceError("Stripe", "STRIPE_SECRET_KEY not configured");
    }
    stripeClient = new Stripe(config.stripeSecretKey, {
      apiVersion: "2026-06-24.dahlia",
    });
  }
  return stripeClient;
}

export const stripeService = {
  async createCheckoutSession(params: {
    assetId: string;
    assetTitle: string;
    priceCents: number;
    buyerEmail?: string;
    authorStripeAccountId: string;
  }): Promise<{ sessionId: string; url: string }> {
    const stripe = getStripe();

    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: params.assetTitle,
                metadata: {
                  assetId: params.assetId,
                },
              },
              unit_amount: params.priceCents,
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: `${config.corsOrigins.split(",")[0]}/assets/${params.assetId}?purchased=true`,
        cancel_url: `${config.corsOrigins.split(",")[0]}/assets/${params.assetId}`,
        metadata: {
          assetId: params.assetId,
        },
        payment_intent_data: {
          application_fee_amount: Math.round(params.priceCents * 0.05),
          transfer_data: {
            destination: params.authorStripeAccountId,
          },
        },
      });

      logger.info("Checkout session created", {
        sessionId: session.id,
        assetId: params.assetId,
      });

      return {
        sessionId: session.id,
        url: session.url!,
      };
    } catch (err) {
      throw new ExternalServiceError("Stripe", (err as Error).message);
    }
  },

  async constructWebhookEvent(payload: Buffer, signature: string): Promise<Stripe.Event> {
    const stripe = getStripe();
    return stripe.webhooks.constructEvent(payload, signature, config.stripeWebhookSecret);
  },

  async createConnectAccount(email: string): Promise<string> {
    const stripe = getStripe();

    const account = await stripe.accounts.create({
      type: "express",
      email,
      capabilities: {
        transfers: { requested: true },
      },
    });

    return account.id;
  },

  async createConnectOnboardingLink(accountId: string): Promise<string> {
    const stripe = getStripe();

    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${config.corsOrigins.split(",")[0]}/settings/payments`,
      return_url: `${config.corsOrigins.split(",")[0]}/settings/payments?connected=true`,
      type: "account_onboarding",
    });

    return accountLink.url;
  },
};
