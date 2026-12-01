-- Migration: 0059_revoke_legacy_unhashed_sessions.sql
-- Description: Sessions created before token_hash (0055) were authenticated by their
-- raw row id, which is also shown in admin session listings. Revoke every such session
-- so the id-as-credential fallback can be removed from session validation.
-- Affected users simply sign in again; these sessions had a maximum 30 day lifetime.
UPDATE sessions
SET revoked_at = NOW()
WHERE token_hash IS NULL
  AND revoked_at IS NULL;
