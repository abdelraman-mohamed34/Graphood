-- Store the serializable editor manifest for each system.
-- React render functions remain in the trusted Graphood component registry.

ALTER TABLE public.systems
ADD COLUMN editor_config jsonb NOT NULL DEFAULT '{"version":1,"components":{}}'::jsonb;

ALTER TABLE public.systems
ADD CONSTRAINT systems_editor_config_is_object
CHECK (jsonb_typeof(editor_config) = 'object');

COMMENT ON COLUMN public.systems.editor_config IS
  'Serializable Puck editor manifest for this system. Render functions are kept in the trusted application registry.';
