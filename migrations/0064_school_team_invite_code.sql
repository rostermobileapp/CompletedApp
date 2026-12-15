-- Explicit owner-approved external Supabase update only; never startup DDL.
-- Store the reusable six-character team invite code so commissioners can view
-- and copy each team's active code directly in Existing Teams.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE hs_onboarding.teams ADD COLUMN IF NOT EXISTS invite_code text;
COMMIT;
