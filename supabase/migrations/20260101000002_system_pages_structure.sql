-- Add pages_structure to systems table
-- This stores the default page structure that will be copied to tenants on provisioning

ALTER TABLE public.systems
ADD COLUMN pages_structure jsonb NOT NULL DEFAULT '[
  {
    "path": "/",
    "title": "Home",
    "defaultContent": {
      "content": [],
      "root": {}
    }
  }
]'::jsonb;

-- Add check constraint to ensure pages_structure is an array
ALTER TABLE public.systems
ADD CONSTRAINT systems_pages_structure_is_array
CHECK (jsonb_typeof(pages_structure) = 'array');

COMMENT ON COLUMN public.systems.pages_structure IS 'Array of page definitions with path, title, and defaultContent. Copied to tenant_site_pages on provisioning.';
