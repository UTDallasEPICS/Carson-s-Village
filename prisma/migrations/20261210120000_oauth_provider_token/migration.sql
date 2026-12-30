-- Replace legacy CC_Token storage with provider-keyed OAuth tokens
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_oauth_provider_token" (
    "provider" TEXT NOT NULL PRIMARY KEY,
    "accessToken" TEXT NOT NULL,
    "refreshToken" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

DROP TABLE IF EXISTS "CC_Token";

ALTER TABLE "new_oauth_provider_token" RENAME TO "oauth_provider_token";

PRAGMA foreign_keys=ON;