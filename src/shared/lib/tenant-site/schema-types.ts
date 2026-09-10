export type GraphoodFieldType = "text" | "number" | "color" | "select";

export type GraphoodSelectOption = {
  label: string;
  value: string;
};

export type GraphoodFieldSchema = {
  type: GraphoodFieldType;
  label: string;
  options?: GraphoodSelectOption[];
  defaultValue?: string | number;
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
