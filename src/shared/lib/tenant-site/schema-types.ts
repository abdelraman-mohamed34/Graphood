export type GraphoodFieldType = "text" | "textarea" | "number" | "color" | "select" | "array";

export type GraphoodSelectOption = {
  label: string;
  value: string;
};

export type GraphoodFieldSchema = {
  type: GraphoodFieldType;
  label: string;
  options?: GraphoodSelectOption[];
  arrayFields?: Record<string, GraphoodFieldSchema>;
  defaultValue?: string | number | Array<Record<string, unknown>>;
};

export type GraphoodBlockSchema = {
  type: string;
  label: string;
  permissions?: {
    allowDrag?: boolean;
    allowDelete?: boolean;
  };
  fields: Record<string, GraphoodFieldSchema>;
};

export type GraphoodSiteSchema = GraphoodBlockSchema[];
