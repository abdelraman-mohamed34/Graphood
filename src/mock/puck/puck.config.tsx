import { DropZone, type Config, type ComponentConfig, type Field } from "@puckeditor/core";
import type { SystemEditorConfig, SystemEditorComponent } from "@/shared/lib/schemas/system-editor.schema";

/**
 * Graphood owns only the editor shell. This factory creates Puck metadata from
 * the system manifest; it contains no system component renderers or content.
 */
function createManifestRenderer(name: string, zones: string[]): ComponentConfig<Record<string, unknown>> {
    return {
        fields: {},
        defaultProps: {},
        render: () => (
            <div className="min-h-16 rounded border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
                {name}
                {zones.map((zone) => <DropZone key={zone} zone={zone} />)}
            </div>
        ),
    };
}

function createComponentConfig(
    name: string,
    manifest: SystemEditorComponent,
): ComponentConfig<Record<string, unknown>> {
    const fields = manifest.fields as Record<string, Field>;
    const component = createManifestRenderer(name, manifest.zones);
    return {
        ...component,
        label: manifest.label ?? name,
        fields,
        defaultProps: manifest.defaultProps,
    };
}

export function buildPuckConfig(editorConfig: SystemEditorConfig): Config {
    const components = Object.fromEntries(
        Object.entries(editorConfig.components).map(([name, manifest]) => [
            name,
            createComponentConfig(name, manifest),
        ]),
    );

    return { components };
}
