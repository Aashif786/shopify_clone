-- Migration: 0058_add_support_email_to_store_settings.sql
-- Description: Add support_email column to store_settings for tenant-specific email routing
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS support_email TEXT;
UPDATE store_settings SET support_email = contact_email WHERE support_email IS NULL AND contact_email IS NOT NULL;
