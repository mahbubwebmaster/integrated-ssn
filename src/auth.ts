import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authConfig } from "./auth.config";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  trustHost: true,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = String(credentials.email).trim().toLowerCase();
        const password = String(credentials.password);

        // Brute-force protection: max 7 failed login attempts per 15 minutes per account
        const loginLimitKey = `login_fail:${email}`;
        const rateCheck = checkRateLimit(loginLimitKey, 7, 15 * 60 * 1000);
        if (!rateCheck.allowed) {
          console.warn(`[Auth] Rate-limited login attempts for: ${email}`);
          return null;
        }

        try {
          const user = await prisma.user.findUnique({
            where: { email },
          });

          if (!user || !user.isActive) {
            console.warn(`[Auth] User not found or inactive: ${email}`);
            return null;
          }

          const isHashValid = user.passwordHash
            ? bcrypt.compareSync(password, user.passwordHash)
            : false;

          if (!isHashValid) {
            console.warn(`[Auth] Password mismatch for: ${email}`);
            return null;
          }

          // Clear failure counter on valid login
          resetRateLimit(loginLimitKey);

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            designation: user.designation,
            role: user.role,
            phone: user.phone || null,
            image:
              user.image && !user.image.startsWith("data:") && user.image.length < 256
                ? user.image
                : null,
            departmentId: user.departmentId,
            district: user.district,
            districtName: user.districtName || user.district || "নেত্রকোণা",
            upazilaName: user.upazilaName,
            unionName: user.unionName,
          };
        } catch (error) {
          console.error("Auth authorization error:", error);
          return null;
        }
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 60, // 30 minutes maximum session lifetime
    updateAge: 5 * 60, // refresh JWT every 5 minutes during active use
  },
  secret: process.env.AUTH_SECRET,
});
