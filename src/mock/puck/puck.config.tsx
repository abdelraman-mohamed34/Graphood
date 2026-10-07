import type { Config } from "@puckeditor/core";
import type { ConfigProps } from "./types/puck.types";
import type { SystemEditorConfig } from "@/shared/lib/schemas/system-editor.schema";

import { Header, HeadingBlock, FreeZone, Box, Grid, Hero, TextSection, FeatureGrid } from "./components";

export const config: Config<ConfigProps> = {
  components: {
    Header,
    HeadingBlock,
    FreeZone,
    Box,
    Grid,
    Hero,
    TextSection,
    FeatureGrid,
  },
};

/**
 * Build the editor config for a specific system. The manifest controls which
 * trusted renderers are available and can override serializable field/default
 * metadata; it never supplies executable code from the database.
 */
export function buildPuckConfig(editorConfig?: SystemEditorConfig): Config<ConfigProps> {
    if (editorConfig === undefined) {
        return config;
    }
    const componentManifest = editorConfig.components;

    const baseComponents = config.components as Record<string, Record<string, unknown>>;
    const components = Object.fromEntries(
        Object.entries(componentManifest)
            .map(([name, manifest]) => {
                const base = baseComponents[name];
                if (!base) return null;

                return [name, {
                    ...base,
                    ...(manifest.fields ? { fields: manifest.fields } : {}),
                    ...(manifest.defaultProps
                        ? { defaultProps: { ...(base.defaultProps as object), ...manifest.defaultProps } }
                        : {}),
                }];
            })
            .filter((entry): entry is [string, Record<string, unknown>] => Boolean(entry)),
    );

    return { ...config, components } as Config<ConfigProps>;
}

export default config;
