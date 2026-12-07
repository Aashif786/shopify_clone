-- Migration: 0062_update_platform_display_name_to_calcart.sql
-- Description: Updates active platform_system_settings general display name from Cal Cart to CALCart
--              without mutating historical migration 0033.

UPDATE platform_system_settings
SET
  value = jsonb_set(value, '{platform_name}', '"CALCart"'::jsonb),
  updated_at = NOW()
WHERE key = 'general'
  AND value->>'platform_name' = 'Cal Cart';
