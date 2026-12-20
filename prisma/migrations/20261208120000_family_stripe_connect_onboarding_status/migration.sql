-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Family" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "family_name" TEXT NOT NULL,
    "stripe_account_id" TEXT,
    "stripeConnectOnboardingStatus" TEXT NOT NULL DEFAULT 'pending',
    "acceptingDonations" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "advocate_cuid" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deactivatedAt" DATETIME,
    CONSTRAINT "Family_advocate_cuid_fkey" FOREIGN KEY ("advocate_cuid") REFERENCES "user" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Family" ("id", "family_name", "stripe_account_id", "acceptingDonations", "created_at", "updated_at", "advocate_cuid", "isActive", "deactivatedAt") SELECT "id", "family_name", "stripe_account_id", "acceptingDonations", "created_at", "updated_at", "advocate_cuid", "isActive", "deactivatedAt" FROM "Family";
DROP TABLE "Family";
ALTER TABLE "new_Family" RENAME TO "Family";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

UPDATE "Family" SET "stripeConnectOnboardingStatus" = 'not_required' WHERE "acceptingDonations" = 0;

UPDATE "Family"
SET "stripeConnectOnboardingStatus" = 'complete'
WHERE "acceptingDonations" = 1
  AND "stripe_account_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "pages" p
    WHERE p."family_cuid" = "Family"."id"
      AND p."status" = 'Family Stripe Account needs onboarding'
  );

UPDATE "Family"
SET "stripeConnectOnboardingStatus" = 'pending'
WHERE "acceptingDonations" = 1
  AND "stripeConnectOnboardingStatus" != 'complete';