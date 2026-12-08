import { CONTACT_EMAIL } from "@/lib/brand";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

const PLATFORM_ID = "platform";

export type PlatformPublicSettings = {
  stripeMode: string;
  stripePublishableKey: string | null;
  stripeSecretKeySet: boolean;
  stripeSecretKeyHint: string | null;
  stripeWebhookSecretSet: boolean;
  stripeWebhookSecretHint: string | null;
  applicationFeePercent: number;
  stripeRequireOnboarding: boolean;
  stripeAllowDeposits: boolean;
  stripeAllowPayOnSite: boolean;
  stripeSaveCardForNoShow: boolean;
  emailProvider: string;
  emailFrom: string | null;
  resendApiKeySet: boolean;
  resendApiKeyHint: string | null;
  /** @deprecated use resendApiKeySet */
  postmarkTokenSet: boolean;
  /** @deprecated use resendApiKeyHint */
  postmarkTokenHint: string | null;
  smsProvider: string;
  twilioAccountSid: string | null;
  twilioAuthTokenSet: boolean;
  twilioAuthTokenHint: string | null;
  twilioFromNumber: string | null;
  twilioWhatsappFrom: string | null;
  whatsappProvider: string;
  metaWhatsappPhoneNumberId: string | null;
  metaWhatsappAccessTokenSet: boolean;
  metaWhatsappAccessTokenHint: string | null;
  metaWhatsappApiVersion: string | null;
  openwaBaseUrl: string | null;
  openwaApiKeySet: boolean;
  openwaApiKeyHint: string | null;
  openwaSessionId: string | null;
  webflowClientId: string | null;
  webflowClientSecretSet: boolean;
  wixAppId: string | null;
  wixAppSecretSet: boolean;
  wixPublicKey: string | null;
  googleClientId: string | null;
  googleClientSecretSet: boolean;
  googleClientSecretHint: string | null;
  microsoftClientId: string | null;
  microsoftClientSecretSet: boolean;
  microsoftClientSecretHint: string | null;
  zoomClientId: string | null;
  zoomClientSecretSet: boolean;
  zoomClientSecretHint: string | null;
  zapierSigningSecretSet: boolean;
  zapierSigningSecretHint: string | null;
  zapierEnabled: boolean;
  hubspotClientId: string | null;
  hubspotClientSecretSet: boolean;
  hubspotClientSecretHint: string | null;
  mailchimpClientId: string | null;
  mailchimpClientSecretSet: boolean;
  mailchimpClientSecretHint: string | null;
  aiProvider: string;
  openaiApiKeySet: boolean;
  openaiApiKeyHint: string | null;
  openaiModel: string | null;
  groqApiKeySet: boolean;
  groqApiKeyHint: string | null;
  groqModel: string | null;
  maintenanceMode: boolean;
  supportEmail: string | null;
  source: "database" | "fallback";
};

function maskSecret(value: string | null | undefined) {
  if (!value) return null;
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 7)}…${value.slice(-4)}`;
}

function safeDecrypt(payload: string | null | undefined) {
  if (!payload) return null;
  try {
    return decryptSecret(payload);
  } catch {
    return null;
  }
}

async function ensureRow() {
  return prisma.platformConfig.upsert({
    where: { id: PLATFORM_ID },
    update: {},
    create: { id: PLATFORM_ID },
  });
}

/** Public + masked view for the platform admin UI. */
export async function getPlatformPublicSettings(): Promise<PlatformPublicSettings> {
  try {
    const row = await ensureRow();
    const secret = safeDecrypt(row.stripeSecretKeyEncrypted);
    const webhook = safeDecrypt(row.stripeWebhookSecretEncrypted);
    const postmark = safeDecrypt(row.postmarkTokenEncrypted);
    const twilio = safeDecrypt(row.twilioAuthTokenEncrypted);
    const metaToken = safeDecrypt(row.metaWhatsappAccessTokenEncrypted);
    const openwaKey = safeDecrypt(row.openwaApiKeyEncrypted);

    return {
      stripeMode: row.stripeMode,
      stripePublishableKey:
        row.stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
      stripeSecretKeySet: Boolean(secret || process.env.STRIPE_SECRET_KEY),
      stripeSecretKeyHint: maskSecret(secret || process.env.STRIPE_SECRET_KEY),
      stripeWebhookSecretSet: Boolean(webhook || process.env.STRIPE_WEBHOOK_SECRET),
      stripeWebhookSecretHint: maskSecret(webhook || process.env.STRIPE_WEBHOOK_SECRET),
      applicationFeePercent: row.applicationFeePercent,
      stripeRequireOnboarding: row.stripeRequireOnboarding,
      stripeAllowDeposits: row.stripeAllowDeposits,
      stripeAllowPayOnSite: row.stripeAllowPayOnSite,
      stripeSaveCardForNoShow: row.stripeSaveCardForNoShow,
      emailProvider: row.emailProvider === "postmark" ? "resend" : row.emailProvider,
      emailFrom: row.emailFrom || process.env.EMAIL_FROM || null,
      resendApiKeySet: Boolean(
        postmark || process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN,
      ),
      resendApiKeyHint: maskSecret(
        postmark || process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN,
      ),
      postmarkTokenSet: Boolean(
        postmark || process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN,
      ),
      postmarkTokenHint: maskSecret(
        postmark || process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN,
      ),
      smsProvider: row.smsProvider,
      twilioAccountSid: row.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID || null,
      twilioAuthTokenSet: Boolean(twilio || process.env.TWILIO_AUTH_TOKEN),
      twilioAuthTokenHint: maskSecret(twilio || process.env.TWILIO_AUTH_TOKEN),
      twilioFromNumber: row.twilioFromNumber || process.env.TWILIO_FROM_NUMBER || null,
      twilioWhatsappFrom: row.twilioWhatsappFrom,
      whatsappProvider: row.whatsappProvider || "twilio",
      metaWhatsappPhoneNumberId:
        row.metaWhatsappPhoneNumberId || process.env.META_WHATSAPP_PHONE_NUMBER_ID || null,
      metaWhatsappAccessTokenSet: Boolean(metaToken || process.env.META_WHATSAPP_ACCESS_TOKEN),
      metaWhatsappAccessTokenHint: maskSecret(
        metaToken || process.env.META_WHATSAPP_ACCESS_TOKEN,
      ),
      metaWhatsappApiVersion: row.metaWhatsappApiVersion || "v21.0",
      openwaBaseUrl: row.openwaBaseUrl || process.env.OPENWA_BASE_URL || null,
      openwaApiKeySet: Boolean(openwaKey || process.env.OPENWA_API_KEY),
      openwaApiKeyHint: maskSecret(openwaKey || process.env.OPENWA_API_KEY),
      openwaSessionId: row.openwaSessionId || process.env.OPENWA_SESSION_ID || "default",
      webflowClientId: row.webflowClientId || process.env.WEBFLOW_CLIENT_ID || null,
      webflowClientSecretSet: Boolean(
        safeDecrypt(row.webflowClientSecretEncrypted) || process.env.WEBFLOW_CLIENT_SECRET,
      ),
      wixAppId:
        (row as { wixAppId?: string | null }).wixAppId || process.env.WIX_APP_ID || null,
      wixAppSecretSet: Boolean(
        safeDecrypt((row as { wixAppSecretEncrypted?: string | null }).wixAppSecretEncrypted) ||
          process.env.WIX_APP_SECRET,
      ),
      wixPublicKey:
        (row as { wixPublicKey?: string | null }).wixPublicKey ||
        process.env.WIX_PUBLIC_KEY ||
        null,
      googleClientId: row.googleClientId || process.env.GOOGLE_CLIENT_ID || null,
      googleClientSecretSet: Boolean(
        safeDecrypt(row.googleClientSecretEncrypted) || process.env.GOOGLE_CLIENT_SECRET,
      ),
      googleClientSecretHint: maskSecret(
        safeDecrypt(row.googleClientSecretEncrypted) || process.env.GOOGLE_CLIENT_SECRET,
      ),
      microsoftClientId: row.microsoftClientId || process.env.MICROSOFT_CLIENT_ID || null,
      microsoftClientSecretSet: Boolean(
        safeDecrypt(row.microsoftClientSecretEncrypted) || process.env.MICROSOFT_CLIENT_SECRET,
      ),
      microsoftClientSecretHint: maskSecret(
        safeDecrypt(row.microsoftClientSecretEncrypted) || process.env.MICROSOFT_CLIENT_SECRET,
      ),
      zoomClientId: row.zoomClientId || process.env.ZOOM_CLIENT_ID || null,
      zoomClientSecretSet: Boolean(
        safeDecrypt(row.zoomClientSecretEncrypted) || process.env.ZOOM_CLIENT_SECRET,
      ),
      zoomClientSecretHint: maskSecret(
        safeDecrypt(row.zoomClientSecretEncrypted) || process.env.ZOOM_CLIENT_SECRET,
      ),
      zapierSigningSecretSet: Boolean(
        safeDecrypt(row.zapierSigningSecretEncrypted) || process.env.ZAPIER_SIGNING_SECRET,
      ),
      zapierSigningSecretHint: maskSecret(
        safeDecrypt(row.zapierSigningSecretEncrypted) || process.env.ZAPIER_SIGNING_SECRET,
      ),
      zapierEnabled: Boolean(
        (row as { zapierEnabled?: boolean }).zapierEnabled,
      ),
      hubspotClientId: (row as { hubspotClientId?: string | null }).hubspotClientId || null,
      hubspotClientSecretSet: Boolean(
        safeDecrypt((row as { hubspotClientSecretEncrypted?: string | null }).hubspotClientSecretEncrypted),
      ),
      hubspotClientSecretHint: maskSecret(
        safeDecrypt((row as { hubspotClientSecretEncrypted?: string | null }).hubspotClientSecretEncrypted),
      ),
      mailchimpClientId:
        (row as { mailchimpClientId?: string | null }).mailchimpClientId ||
        process.env.MAILCHIMP_CLIENT_ID ||
        null,
      mailchimpClientSecretSet: Boolean(
        safeDecrypt(
          (row as { mailchimpClientSecretEncrypted?: string | null }).mailchimpClientSecretEncrypted,
        ) || process.env.MAILCHIMP_CLIENT_SECRET,
      ),
      mailchimpClientSecretHint: maskSecret(
        safeDecrypt(
          (row as { mailchimpClientSecretEncrypted?: string | null }).mailchimpClientSecretEncrypted,
        ) || process.env.MAILCHIMP_CLIENT_SECRET,
      ),
      aiProvider: row.aiProvider || "openai",
      openaiApiKeySet: Boolean(
        safeDecrypt(row.openaiApiKeyEncrypted) || process.env.OPENAI_API_KEY,
      ),
      openaiApiKeyHint: maskSecret(
        safeDecrypt(row.openaiApiKeyEncrypted) || process.env.OPENAI_API_KEY,
      ),
      openaiModel: row.openaiModel || process.env.OPENAI_MODEL || "gpt-4o-mini",
      groqApiKeySet: Boolean(safeDecrypt(row.groqApiKeyEncrypted) || process.env.GROQ_API_KEY),
      groqApiKeyHint: maskSecret(safeDecrypt(row.groqApiKeyEncrypted) || process.env.GROQ_API_KEY),
      groqModel: row.groqModel || process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      maintenanceMode: row.maintenanceMode,
      supportEmail: row.supportEmail || CONTACT_EMAIL,
      source: "database",
    };
  } catch {
    return {
      stripeMode: "test",
      stripePublishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
      stripeSecretKeySet: Boolean(process.env.STRIPE_SECRET_KEY),
      stripeSecretKeyHint: maskSecret(process.env.STRIPE_SECRET_KEY),
      stripeWebhookSecretSet: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      stripeWebhookSecretHint: maskSecret(process.env.STRIPE_WEBHOOK_SECRET),
      applicationFeePercent: 0,
      stripeRequireOnboarding: true,
      stripeAllowDeposits: true,
      stripeAllowPayOnSite: true,
      stripeSaveCardForNoShow: true,
      emailProvider: "resend",
      emailFrom: process.env.EMAIL_FROM || null,
      resendApiKeySet: Boolean(process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN),
      resendApiKeyHint: maskSecret(process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN),
      postmarkTokenSet: Boolean(process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN),
      postmarkTokenHint: maskSecret(process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN),
      smsProvider: "twilio",
      twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || null,
      twilioAuthTokenSet: Boolean(process.env.TWILIO_AUTH_TOKEN),
      twilioAuthTokenHint: maskSecret(process.env.TWILIO_AUTH_TOKEN),
      twilioFromNumber: process.env.TWILIO_FROM_NUMBER || null,
      twilioWhatsappFrom: null,
      whatsappProvider: "twilio",
      metaWhatsappPhoneNumberId: process.env.META_WHATSAPP_PHONE_NUMBER_ID || null,
      metaWhatsappAccessTokenSet: Boolean(process.env.META_WHATSAPP_ACCESS_TOKEN),
      metaWhatsappAccessTokenHint: maskSecret(process.env.META_WHATSAPP_ACCESS_TOKEN),
      metaWhatsappApiVersion: "v21.0",
      openwaBaseUrl: process.env.OPENWA_BASE_URL || null,
      openwaApiKeySet: Boolean(process.env.OPENWA_API_KEY),
      openwaApiKeyHint: maskSecret(process.env.OPENWA_API_KEY),
      openwaSessionId: process.env.OPENWA_SESSION_ID || "default",
      webflowClientId: process.env.WEBFLOW_CLIENT_ID || null,
      webflowClientSecretSet: Boolean(process.env.WEBFLOW_CLIENT_SECRET),
      wixAppId: process.env.WIX_APP_ID || null,
      wixAppSecretSet: Boolean(process.env.WIX_APP_SECRET),
      wixPublicKey: process.env.WIX_PUBLIC_KEY || null,
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      googleClientSecretSet: Boolean(process.env.GOOGLE_CLIENT_SECRET),
      googleClientSecretHint: maskSecret(process.env.GOOGLE_CLIENT_SECRET),
      microsoftClientId: process.env.MICROSOFT_CLIENT_ID || null,
      microsoftClientSecretSet: Boolean(process.env.MICROSOFT_CLIENT_SECRET),
      microsoftClientSecretHint: maskSecret(process.env.MICROSOFT_CLIENT_SECRET),
      zoomClientId: process.env.ZOOM_CLIENT_ID || null,
      zoomClientSecretSet: Boolean(process.env.ZOOM_CLIENT_SECRET),
      zoomClientSecretHint: maskSecret(process.env.ZOOM_CLIENT_SECRET),
      zapierSigningSecretSet: Boolean(process.env.ZAPIER_SIGNING_SECRET),
      zapierSigningSecretHint: maskSecret(process.env.ZAPIER_SIGNING_SECRET),
      zapierEnabled: false,
      hubspotClientId: process.env.HUBSPOT_CLIENT_ID || null,
      hubspotClientSecretSet: Boolean(process.env.HUBSPOT_CLIENT_SECRET),
      hubspotClientSecretHint: maskSecret(process.env.HUBSPOT_CLIENT_SECRET),
      mailchimpClientId: process.env.MAILCHIMP_CLIENT_ID || null,
      mailchimpClientSecretSet: Boolean(process.env.MAILCHIMP_CLIENT_SECRET),
      mailchimpClientSecretHint: maskSecret(process.env.MAILCHIMP_CLIENT_SECRET),
      aiProvider: "openai",
      openaiApiKeySet: Boolean(process.env.OPENAI_API_KEY),
      openaiApiKeyHint: maskSecret(process.env.OPENAI_API_KEY),
      openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
      groqApiKeySet: Boolean(process.env.GROQ_API_KEY),
      groqApiKeyHint: maskSecret(process.env.GROQ_API_KEY),
      groqModel: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      maintenanceMode: false,
      supportEmail: CONTACT_EMAIL,
      source: "fallback",
    };
  }
}

/** Decrypted secrets for server-side providers. DB wins, then env. */
export async function getPlatformSecrets() {
  try {
    const row = await ensureRow();
    return {
      stripeMode: row.stripeMode as "test" | "live",
      stripePublishableKey:
        row.stripePublishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
      stripeSecretKey: safeDecrypt(row.stripeSecretKeyEncrypted) || process.env.STRIPE_SECRET_KEY || null,
      stripeWebhookSecret:
        safeDecrypt(row.stripeWebhookSecretEncrypted) || process.env.STRIPE_WEBHOOK_SECRET || null,
      applicationFeePercent: row.applicationFeePercent,
      emailFrom: row.emailFrom || process.env.EMAIL_FROM || null,
      resendApiKey:
        safeDecrypt(row.postmarkTokenEncrypted) ||
        process.env.RESEND_API_KEY ||
        process.env.POSTMARK_API_TOKEN ||
        null,
      postmarkToken:
        safeDecrypt(row.postmarkTokenEncrypted) ||
        process.env.RESEND_API_KEY ||
        process.env.POSTMARK_API_TOKEN ||
        null,
      twilioAccountSid: row.twilioAccountSid || process.env.TWILIO_ACCOUNT_SID || null,
      twilioAuthToken: safeDecrypt(row.twilioAuthTokenEncrypted) || process.env.TWILIO_AUTH_TOKEN || null,
      twilioFromNumber: row.twilioFromNumber || process.env.TWILIO_FROM_NUMBER || null,
      twilioWhatsappFrom: row.twilioWhatsappFrom,
      whatsappProvider: (row.whatsappProvider || "twilio") as "twilio" | "meta" | "openwa",
      metaWhatsappPhoneNumberId:
        row.metaWhatsappPhoneNumberId || process.env.META_WHATSAPP_PHONE_NUMBER_ID || null,
      metaWhatsappAccessToken:
        safeDecrypt(row.metaWhatsappAccessTokenEncrypted) ||
        process.env.META_WHATSAPP_ACCESS_TOKEN ||
        null,
      metaWhatsappApiVersion: row.metaWhatsappApiVersion || "v21.0",
      openwaBaseUrl: row.openwaBaseUrl || process.env.OPENWA_BASE_URL || null,
      openwaApiKey: safeDecrypt(row.openwaApiKeyEncrypted) || process.env.OPENWA_API_KEY || null,
      openwaSessionId: row.openwaSessionId || process.env.OPENWA_SESSION_ID || "default",
      webflowClientId: row.webflowClientId || process.env.WEBFLOW_CLIENT_ID || null,
      webflowClientSecret:
        safeDecrypt(row.webflowClientSecretEncrypted) || process.env.WEBFLOW_CLIENT_SECRET || null,
      wixAppId:
        (row as { wixAppId?: string | null }).wixAppId || process.env.WIX_APP_ID || null,
      wixAppSecret:
        safeDecrypt((row as { wixAppSecretEncrypted?: string | null }).wixAppSecretEncrypted) ||
        process.env.WIX_APP_SECRET ||
        null,
      wixPublicKey:
        (row as { wixPublicKey?: string | null }).wixPublicKey || process.env.WIX_PUBLIC_KEY || null,
      googleClientId: row.googleClientId || process.env.GOOGLE_CLIENT_ID || null,
      googleClientSecret:
        safeDecrypt(row.googleClientSecretEncrypted) || process.env.GOOGLE_CLIENT_SECRET || null,
      microsoftClientId: row.microsoftClientId || process.env.MICROSOFT_CLIENT_ID || null,
      microsoftClientSecret:
        safeDecrypt(row.microsoftClientSecretEncrypted) ||
        process.env.MICROSOFT_CLIENT_SECRET ||
        null,
      zoomClientId: row.zoomClientId || process.env.ZOOM_CLIENT_ID || null,
      zoomClientSecret:
        safeDecrypt(row.zoomClientSecretEncrypted) || process.env.ZOOM_CLIENT_SECRET || null,
      zapierSigningSecret:
        safeDecrypt(row.zapierSigningSecretEncrypted) || process.env.ZAPIER_SIGNING_SECRET || null,
      hubspotClientId:
        (row as { hubspotClientId?: string | null }).hubspotClientId ||
        process.env.HUBSPOT_CLIENT_ID ||
        null,
      hubspotClientSecret:
        safeDecrypt(
          (row as { hubspotClientSecretEncrypted?: string | null }).hubspotClientSecretEncrypted,
        ) ||
        process.env.HUBSPOT_CLIENT_SECRET ||
        null,
      mailchimpClientId:
        (row as { mailchimpClientId?: string | null }).mailchimpClientId ||
        process.env.MAILCHIMP_CLIENT_ID ||
        null,
      mailchimpClientSecret:
        safeDecrypt(
          (row as { mailchimpClientSecretEncrypted?: string | null }).mailchimpClientSecretEncrypted,
        ) ||
        process.env.MAILCHIMP_CLIENT_SECRET ||
        null,
      aiProvider: (row.aiProvider || "openai") as "openai" | "groq" | "template",
      openaiApiKey: safeDecrypt(row.openaiApiKeyEncrypted) || process.env.OPENAI_API_KEY || null,
      openaiModel: row.openaiModel || process.env.OPENAI_MODEL || "gpt-4o-mini",
      groqApiKey: safeDecrypt(row.groqApiKeyEncrypted) || process.env.GROQ_API_KEY || null,
      groqModel: row.groqModel || process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      maintenanceMode: row.maintenanceMode,
      supportEmail: row.supportEmail,
    };
  } catch {
    return {
      stripeMode: "test" as const,
      stripePublishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null,
      stripeSecretKey: process.env.STRIPE_SECRET_KEY || null,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || null,
      applicationFeePercent: 0,
      emailFrom: process.env.EMAIL_FROM || null,
      resendApiKey: process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN || null,
      postmarkToken: process.env.RESEND_API_KEY || process.env.POSTMARK_API_TOKEN || null,
      twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || null,
      twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || null,
      twilioFromNumber: process.env.TWILIO_FROM_NUMBER || null,
      twilioWhatsappFrom: null as string | null,
      whatsappProvider: "twilio" as const,
      metaWhatsappPhoneNumberId: process.env.META_WHATSAPP_PHONE_NUMBER_ID || null,
      metaWhatsappAccessToken: process.env.META_WHATSAPP_ACCESS_TOKEN || null,
      metaWhatsappApiVersion: "v21.0",
      openwaBaseUrl: process.env.OPENWA_BASE_URL || null,
      openwaApiKey: process.env.OPENWA_API_KEY || null,
      openwaSessionId: process.env.OPENWA_SESSION_ID || "default",
      webflowClientId: process.env.WEBFLOW_CLIENT_ID || null,
      webflowClientSecret: process.env.WEBFLOW_CLIENT_SECRET || null,
      wixAppId: process.env.WIX_APP_ID || null,
      wixAppSecret: process.env.WIX_APP_SECRET || null,
      wixPublicKey: process.env.WIX_PUBLIC_KEY || null,
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || null,
      microsoftClientId: process.env.MICROSOFT_CLIENT_ID || null,
      microsoftClientSecret: process.env.MICROSOFT_CLIENT_SECRET || null,
      zoomClientId: process.env.ZOOM_CLIENT_ID || null,
      zoomClientSecret: process.env.ZOOM_CLIENT_SECRET || null,
      zapierSigningSecret: process.env.ZAPIER_SIGNING_SECRET || null,
      hubspotClientId: process.env.HUBSPOT_CLIENT_ID || null,
      hubspotClientSecret: process.env.HUBSPOT_CLIENT_SECRET || null,
      mailchimpClientId: process.env.MAILCHIMP_CLIENT_ID || null,
      mailchimpClientSecret: process.env.MAILCHIMP_CLIENT_SECRET || null,
      aiProvider: "openai" as const,
      openaiApiKey: process.env.OPENAI_API_KEY || null,
      openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
      groqApiKey: process.env.GROQ_API_KEY || null,
      groqModel: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      maintenanceMode: false,
      supportEmail: null as string | null,
    };
  }
}

export type PlatformSettingsUpdate = {
  stripeMode?: "test" | "live";
  stripePublishableKey?: string | null;
  /** Pass a new secret to rotate; omit/empty to keep existing */
  stripeSecretKey?: string;
  stripeWebhookSecret?: string;
  applicationFeePercent?: number;
  stripeRequireOnboarding?: boolean;
  stripeAllowDeposits?: boolean;
  stripeAllowPayOnSite?: boolean;
  stripeSaveCardForNoShow?: boolean;
  emailProvider?: string;
  emailFrom?: string | null;
  resendApiKey?: string;
  postmarkToken?: string;
  smsProvider?: string;
  twilioAccountSid?: string | null;
  twilioAuthToken?: string;
  twilioFromNumber?: string | null;
  twilioWhatsappFrom?: string | null;
  whatsappProvider?: "twilio" | "meta" | "openwa" | string;
  metaWhatsappPhoneNumberId?: string | null;
  metaWhatsappAccessToken?: string;
  metaWhatsappApiVersion?: string | null;
  openwaBaseUrl?: string | null;
  openwaApiKey?: string;
  openwaSessionId?: string | null;
  webflowClientId?: string | null;
  webflowClientSecret?: string;
  wixAppId?: string | null;
  wixAppSecret?: string;
  wixPublicKey?: string | null;
  googleClientId?: string | null;
  googleClientSecret?: string;
  microsoftClientId?: string | null;
  microsoftClientSecret?: string;
  zoomClientId?: string | null;
  zoomClientSecret?: string;
  zapierSigningSecret?: string;
  zapierEnabled?: boolean;
  hubspotClientId?: string | null;
  hubspotClientSecret?: string;
  mailchimpClientId?: string | null;
  mailchimpClientSecret?: string;
  aiProvider?: "openai" | "groq" | "template";
  openaiApiKey?: string;
  openaiModel?: string | null;
  groqApiKey?: string;
  groqModel?: string | null;
  maintenanceMode?: boolean;
  supportEmail?: string | null;
};

export async function updatePlatformSettings(input: PlatformSettingsUpdate) {
  await ensureRow();

  const data: Record<string, unknown> = {};

  if (input.stripeMode) data.stripeMode = input.stripeMode;
  if (input.stripePublishableKey !== undefined) data.stripePublishableKey = input.stripePublishableKey || null;
  if (input.stripeSecretKey?.trim()) data.stripeSecretKeyEncrypted = encryptSecret(input.stripeSecretKey.trim());
  if (input.stripeWebhookSecret?.trim()) {
    data.stripeWebhookSecretEncrypted = encryptSecret(input.stripeWebhookSecret.trim());
  }
  if (input.applicationFeePercent !== undefined) data.applicationFeePercent = input.applicationFeePercent;
  if (input.stripeRequireOnboarding !== undefined) data.stripeRequireOnboarding = input.stripeRequireOnboarding;
  if (input.stripeAllowDeposits !== undefined) data.stripeAllowDeposits = input.stripeAllowDeposits;
  if (input.stripeAllowPayOnSite !== undefined) data.stripeAllowPayOnSite = input.stripeAllowPayOnSite;
  if (input.stripeSaveCardForNoShow !== undefined) {
    data.stripeSaveCardForNoShow = input.stripeSaveCardForNoShow;
  }
  if (input.emailProvider) data.emailProvider = input.emailProvider;
  if (input.emailFrom !== undefined) data.emailFrom = input.emailFrom || null;
  const emailKey = input.resendApiKey?.trim() || input.postmarkToken?.trim();
  if (emailKey) {
    data.postmarkTokenEncrypted = encryptSecret(emailKey);
    data.emailProvider = "resend";
  }
  if (input.smsProvider) data.smsProvider = input.smsProvider;
  if (input.twilioAccountSid !== undefined) data.twilioAccountSid = input.twilioAccountSid || null;
  if (input.twilioAuthToken?.trim()) data.twilioAuthTokenEncrypted = encryptSecret(input.twilioAuthToken.trim());
  if (input.twilioFromNumber !== undefined) data.twilioFromNumber = input.twilioFromNumber || null;
  if (input.twilioWhatsappFrom !== undefined) data.twilioWhatsappFrom = input.twilioWhatsappFrom || null;
  if (input.whatsappProvider) {
    const p = String(input.whatsappProvider).toLowerCase();
    if (p === "twilio" || p === "meta" || p === "openwa") data.whatsappProvider = p;
  }
  if (input.metaWhatsappPhoneNumberId !== undefined) {
    data.metaWhatsappPhoneNumberId = input.metaWhatsappPhoneNumberId || null;
  }
  if (input.metaWhatsappAccessToken?.trim()) {
    data.metaWhatsappAccessTokenEncrypted = encryptSecret(input.metaWhatsappAccessToken.trim());
  }
  if (input.metaWhatsappApiVersion !== undefined) {
    data.metaWhatsappApiVersion = input.metaWhatsappApiVersion || "v21.0";
  }
  if (input.openwaBaseUrl !== undefined) data.openwaBaseUrl = input.openwaBaseUrl || null;
  if (input.openwaApiKey?.trim()) {
    data.openwaApiKeyEncrypted = encryptSecret(input.openwaApiKey.trim());
  }
  if (input.openwaSessionId !== undefined) data.openwaSessionId = input.openwaSessionId || null;
  if (input.webflowClientId !== undefined) data.webflowClientId = input.webflowClientId || null;
  if (input.webflowClientSecret?.trim()) {
    data.webflowClientSecretEncrypted = encryptSecret(input.webflowClientSecret.trim());
  }
  if (input.wixAppId !== undefined) data.wixAppId = input.wixAppId || null;
  if (input.wixAppSecret?.trim()) {
    data.wixAppSecretEncrypted = encryptSecret(input.wixAppSecret.trim());
  }
  if (input.wixPublicKey !== undefined) {
    const raw = input.wixPublicKey?.trim() || "";
    if (!raw) {
      data.wixPublicKey = null;
    } else {
      // Keep PEM usable even if pasted into a single-line field (spaces instead of newlines).
      let pem = raw.replace(/\\n/g, "\n");
      if (!pem.includes("BEGIN PUBLIC KEY")) {
        pem = `-----BEGIN PUBLIC KEY-----\n${pem}\n-----END PUBLIC KEY-----`;
      }
      const match = pem.match(
        /-----BEGIN PUBLIC KEY-----\s*([A-Za-z0-9+/=\s]+)\s*-----END PUBLIC KEY-----/,
      );
      if (match) {
        const body = match[1].replace(/\s+/g, "");
        const wrapped = body.match(/.{1,64}/g)?.join("\n") ?? body;
        pem = `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
      }
      data.wixPublicKey = pem;
    }
  }
  if (input.googleClientId !== undefined) data.googleClientId = input.googleClientId || null;
  if (input.googleClientSecret?.trim()) {
    data.googleClientSecretEncrypted = encryptSecret(input.googleClientSecret.trim());
  }
  if (input.microsoftClientId !== undefined) {
    data.microsoftClientId = input.microsoftClientId || null;
  }
  if (input.microsoftClientSecret?.trim()) {
    data.microsoftClientSecretEncrypted = encryptSecret(input.microsoftClientSecret.trim());
  }
  if (input.zoomClientId !== undefined) data.zoomClientId = input.zoomClientId || null;
  if (input.zoomClientSecret?.trim()) {
    data.zoomClientSecretEncrypted = encryptSecret(input.zoomClientSecret.trim());
  }
  if (input.zapierSigningSecret?.trim()) {
    data.zapierSigningSecretEncrypted = encryptSecret(input.zapierSigningSecret.trim());
  }
  if (input.zapierEnabled !== undefined) data.zapierEnabled = input.zapierEnabled;
  if (input.hubspotClientId !== undefined) data.hubspotClientId = input.hubspotClientId || null;
  if (input.hubspotClientSecret?.trim()) {
    data.hubspotClientSecretEncrypted = encryptSecret(input.hubspotClientSecret.trim());
  }
  if (input.mailchimpClientId !== undefined) data.mailchimpClientId = input.mailchimpClientId || null;
  if (input.mailchimpClientSecret?.trim()) {
    data.mailchimpClientSecretEncrypted = encryptSecret(input.mailchimpClientSecret.trim());
  }
  if (input.aiProvider) data.aiProvider = input.aiProvider;
  if (input.openaiApiKey?.trim()) data.openaiApiKeyEncrypted = encryptSecret(input.openaiApiKey.trim());
  if (input.openaiModel !== undefined) data.openaiModel = input.openaiModel || null;
  if (input.groqApiKey?.trim()) data.groqApiKeyEncrypted = encryptSecret(input.groqApiKey.trim());
  if (input.groqModel !== undefined) data.groqModel = input.groqModel || null;
  if (input.maintenanceMode !== undefined) data.maintenanceMode = input.maintenanceMode;
  if (input.supportEmail !== undefined) data.supportEmail = input.supportEmail || null;

  const updated = await prisma.platformConfig.update({
    where: { id: PLATFORM_ID },
    data,
  });

  await prisma.auditLog.create({
    data: {
      scope: "PLATFORM",
      action: "platform.settings.updated",
      meta: {
        fields: Object.keys(data).filter((k) => !k.toLowerCase().includes("encrypted")),
      },
    },
  });

  // Invalidate cached Stripe client when secrets change
  if (input.stripeSecretKey?.trim()) {
    const { resetStripeClient } = await import("@/lib/stripe");
    resetStripeClient();
  }

  return updated;
}
