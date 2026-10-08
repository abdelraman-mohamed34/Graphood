import type { Config } from "@puckeditor/core";
import type { SystemEditorConfig } from "@/shared/lib/schemas/system-editor.schema";

import { Header, HeadingBlock, FreeZone, Box, Grid } from "./components";

/**
 * Trusted renderers compiled into Graphood. The database only provides the
 * serializable manifest (fields/defaults); it can never provide executable
 * React code. Keep this registry limited to the current tenant site contract.
 */
const trustedComponents = {
  Header,
  HeadingBlock,
  FreeZone,
  Box,
  Grid,
};

export const config: Config = {
  components: {
    ...trustedComponents,
  },
};

/**
 * Build the editor config for a specific system. The manifest controls which
 * trusted renderers are available and can override serializable field/default
 * metadata; it never supplies executable code from the database.
 */
export function buildPuckConfig(editorConfig: SystemEditorConfig): Config {
    const componentManifest = editorConfig.components;

    const baseComponents = trustedComponents as unknown as Record<string, Record<string, unknown>>;
    const components = Object.fromEntries(
        Object.entries(componentManifest)
            .map(([name, manifest]) => {
                const base = baseComponents[name];
                if (!base) return null;

                return [name, {
                    ...base,
                    ...(manifest.label ? { label: manifest.label } : {}),
                    ...(manifest.category ? { category: manifest.category } : {}),
                    ...(Object.keys(manifest.fields).length > 0 ? { fields: manifest.fields } : {}),
                    ...(Object.keys(manifest.defaultProps).length > 0
                        ? { defaultProps: { ...(base.defaultProps as object), ...manifest.defaultProps } }
                        : {}),
                }];
            })
            .filter((entry): entry is [string, Record<string, unknown>] => Boolean(entry)),
    );

    return { ...config, components } as Config;
}

export default config;
