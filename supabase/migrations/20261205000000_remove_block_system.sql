-- Remove Block System Tables and Related Data
-- This migration removes all tables related to the block/editor system

-- Drop tables in reverse dependency order
DROP TABLE IF EXISTS tenant_enabled_blocks CASCADE;
DROP TABLE IF EXISTS blocks CASCADE;
DROP TABLE IF EXISTS tenant_site_pages CASCADE;
DROP TABLE IF EXISTS tenant_block_schemas CASCADE;

-- Remove site_data column from tenants table if it exists
ALTER TABLE tenants DROP COLUMN IF EXISTS site_data CASCADE;

-- Clean up any remaining block-related types
DROP TYPE IF EXISTS block_status CASCADE;
DROP TYPE IF EXISTS block_category CASCADE;
