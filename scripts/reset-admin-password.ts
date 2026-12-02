/**
 * Reset the super-admin password.
 *
 * Usage:
 *   npx tsx --env-file=.env scripts/reset-admin-password.ts            # random password, printed once
 *   npx tsx --env-file=.env scripts/reset-admin-password.ts "NewPass1" # explicit password
 *
 * Email defaults to SEED_ADMIN_EMAIL or admin@meditac.local.
 */
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@meditac.local";
  const password = process.argv[2] ?? `Aim-${crypto.randomBytes(9).toString("base64url")}`;

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`No user found for ${email}`);
    process.exit(1);
  }
  if (user.role !== "SUPER_ADMIN") {
    console.error(`${email} is not a SUPER_ADMIN account — refusing.`);
    process.exit(1);
  }

  await db.user.update({
    where: { email },
    data: { passwordHash: await bcrypt.hash(password, 12), emailVerified: user.emailVerified ?? new Date() },
  });

  console.log(`Password reset for ${email}`);
  console.log(`New password: ${password}`);
  console.log("Store it securely — it is not shown again.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
