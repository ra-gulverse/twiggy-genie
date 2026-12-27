CREATE TABLE IF NOT EXISTS tg_user (
 id text PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL, "emailVerified" boolean NOT NULL DEFAULT false, image text, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tg_session (
 id text PRIMARY KEY, token text UNIQUE NOT NULL, "expiresAt" timestamptz NOT NULL, "ipAddress" text, "userAgent" text, "userId" text NOT NULL REFERENCES tg_user(id) ON DELETE CASCADE, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tg_account (
 id text PRIMARY KEY, "accountId" text NOT NULL, "providerId" text NOT NULL, "userId" text NOT NULL REFERENCES tg_user(id) ON DELETE CASCADE, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, scope text, password text, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tg_verification (
 id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, "expiresAt" timestamptz NOT NULL, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tg_restaurants(id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS tg_dishes(id text PRIMARY KEY, restaurant_id text REFERENCES tg_restaurants(id), data jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS tg_menu ON tg_dishes(restaurant_id);
CREATE TABLE IF NOT EXISTS tg_state(id text PRIMARY KEY, profile jsonb NOT NULL, cart jsonb NOT NULL DEFAULT '{}', version int NOT NULL DEFAULT 0, approval jsonb);
CREATE TABLE IF NOT EXISTS tg_orders(id uuid PRIMARY KEY, owner text NOT NULL REFERENCES tg_state(id), receipt jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now(), cancelled boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS tg_history ON tg_orders(owner,created DESC);
