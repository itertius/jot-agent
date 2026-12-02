import "server-only";
import { apiKey } from "@better-auth/api-key";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { appUrl } from "@/lib/config";
import { seedNewUser } from "@/server/onboarding";

const socialProviders: Parameters<typeof betterAuth>[0]["socialProviders"] = {};
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  };
}
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  };
}

const rpID = new URL(appUrl).hostname;

export const auth = betterAuth({
  baseURL: appUrl,
  database: drizzleAdapter(db, { provider: "pg", schema, usePlural: false }),
  // Passwordless only: OAuth providers + passkeys. No email/password.
  emailAndPassword: { enabled: false },
  socialProviders,
  account: { accountLinking: { enabled: true, trustedProviders: ["github", "google"] } },
  plugins: [
    passkey({ rpID, rpName: "jot", origin: appUrl }),
    apiKey({
      defaultPrefix: "jot_",
      apiKeyHeaders: ["x-api-key"],
      requireName: true,
      enableMetadata: false,
      rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 120 },
    }),
    nextCookies(),
  ],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await seedNewUser(user.id);
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
