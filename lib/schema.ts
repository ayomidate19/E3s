import { z } from "zod";

/** The UI document: the only thing the preview renders. Everything is allowlisted here. */

export const CONTAINER_TYPES = ["page", "section", "row", "column", "grid", "card", "form", "nav"] as const;
export const LEAF_TYPES = [
  "heading", "text", "button", "link", "input", "textarea", "select", "checkbox", "toggle",
  "badge", "image", "avatar", "list", "table", "stat", "divider", "alert", "progress",
] as const;
export const NODE_TYPES = [...CONTAINER_TYPES, ...LEAF_TYPES] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const PRESET_IDS = ["quiet-minimal", "warm-editorial", "high-contrast", "evening-ink"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export const COLOR_TOKENS = [
  "background", "surface", "muted", "text", "textMuted", "primary", "onPrimary",
  "accent", "border", "danger", "success", "warning",
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];

const SPACE = ["none", "xs", "sm", "md", "lg", "xl"] as const;
export type Space = (typeof SPACE)[number];

const color = z.union([z.enum(COLOR_TOKENS), z.string().regex(/^#[0-9a-fA-F]{6}$/)]);
export type ColorValue = z.infer<typeof color>;

export const StyleSchema = z.strictObject({
  background: color.optional(),
  color: color.optional(),
  radius: z.enum(["none", "sm", "md", "lg", "full"]).optional(),
  padding: z.enum(SPACE).optional(),
  gap: z.enum(SPACE).optional(),
  align: z.enum(["start", "center", "end", "stretch"]).optional(),
  justify: z.enum(["start", "center", "end", "between"]).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  width: z.enum(["auto", "full"]).optional(),
  maxWidth: z.enum(["sm", "md", "lg", "full"]).optional(),
  size: z.enum(["sm", "md", "lg"]).optional(),
  weight: z.enum(["regular", "medium", "bold"]).optional(),
  border: z.boolean().optional(),
  shadow: z.enum(["none", "sm", "md"]).optional(),
});
export type NodeStyle = z.infer<typeof StyleSchema>;

const short = z.string().max(160);
const long = z.string().max(600);

export const PropsSchema = z.strictObject({
  text: long.optional(),
  label: short.optional(),
  placeholder: short.optional(),
  helpText: long.optional(),
  alt: long.optional(),
  value: short.optional(),
  variant: z.enum(["primary", "secondary", "ghost", "danger"]).optional(),
  tone: z.enum(["neutral", "info", "success", "warning", "danger"]).optional(),
  level: z.number().int().min(1).max(3).optional(),
  inputType: z.enum(["text", "email", "password", "search", "number", "tel", "date", "url"]).optional(),
  required: z.boolean().optional(),
  checked: z.boolean().optional(),
  columns: z.number().int().min(1).max(4).optional(),
  percent: z.number().min(0).max(100).optional(),
  items: z.array(short).max(20).optional(),
  headers: z.array(short).max(8).optional(),
  rows: z.array(z.array(short).max(8)).max(20).optional(),
  emptyText: short.optional(),
  errorText: short.optional(),
});
export type NodeProps = z.infer<typeof PropsSchema>;
export type PropKey = keyof NodeProps;

/** Which properties each component accepts. Anything else is rejected. */
export const TYPE_PROPS: Record<NodeType, readonly PropKey[]> = {
  page: [], section: ["label"], row: [], column: [], grid: ["columns"], card: [],
  form: ["label", "errorText"], nav: ["label"],
  heading: ["text", "level"], text: ["text"], button: ["text", "label", "variant"], link: ["text"],
  input: ["label", "placeholder", "helpText", "inputType", "required", "value"],
  textarea: ["label", "placeholder", "helpText", "required", "value"],
  select: ["label", "helpText", "items", "required"],
  checkbox: ["label", "checked"], toggle: ["label", "checked"],
  badge: ["text", "tone"], image: ["alt"], avatar: ["label"],
  list: ["label", "items", "emptyText", "errorText"],
  table: ["label", "headers", "rows", "emptyText", "errorText"],
  stat: ["label", "value", "helpText"], divider: [], alert: ["text", "tone"], progress: ["label", "percent"],
};

const REQUIRED_PROPS: Partial<Record<NodeType, readonly PropKey[]>> = {
  heading: ["text"], text: ["text"], link: ["text"], badge: ["text"], alert: ["text"],
  stat: ["value"], list: ["items"], select: ["items"], table: ["headers", "rows"], progress: ["percent"],
};

export const ACTION_TYPES = ["navigate", "submit", "toggle", "notify"] as const;
export const ActionSchema = z.strictObject({
  type: z.enum(ACTION_TYPES),
  /** navigate: a screen name. toggle: the id of the element to show or hide. */
  target: z.string().max(80).optional(),
  message: z.string().max(200).optional(),
});
export type NodeAction = z.infer<typeof ActionSchema>;
export const ACTIONABLE: readonly NodeType[] = ["button", "link", "form", "checkbox", "toggle"];

export type UINode = {
  id: string;
  type: NodeType;
  props: NodeProps;
  style: NodeStyle;
  hidden?: boolean;
  action?: NodeAction;
  children?: UINode[];
};

export const isContainer = (type: NodeType) => (CONTAINER_TYPES as readonly string[]).includes(type);

export const NodeSchema: z.ZodType<UINode> = z.lazy(() =>
  z
    .strictObject({
      id: z.string().regex(/^[a-z][a-z0-9-]{0,47}$/, "ids use lowercase letters, digits and hyphens"),
      type: z.enum(NODE_TYPES),
      props: PropsSchema,
      style: StyleSchema,
      hidden: z.boolean().optional(),
      action: ActionSchema.optional(),
      children: z.array(NodeSchema).max(40).optional(),
    })
    .superRefine((node, ctx) => {
      const fail = (message: string) => ctx.addIssue({ code: "custom", message: `${node.id} (${node.type}): ${message}` });
      for (const key of Object.keys(node.props) as PropKey[]) {
        if (!TYPE_PROPS[node.type].includes(key)) fail(`property "${key}" is not allowed`);
      }
      for (const key of REQUIRED_PROPS[node.type] ?? []) {
        if (node.props[key] === undefined) fail(`property "${key}" is required`);
      }
      if (node.children && !isContainer(node.type)) fail("cannot have children");
      if (node.action && !ACTIONABLE.includes(node.type)) fail("cannot have an action");
    }),
);

export const MAX_NODES = 150;
const MAX_DEPTH = 12;

export const DocSchema = z
  .strictObject({
    version: z.literal(1),
    title: z.string().min(1).max(120),
    description: z.string().max(600),
    preset: z.enum(PRESET_IDS),
    root: NodeSchema,
  })
  .superRefine((doc, ctx) => {
    if (doc.root.type !== "page") ctx.addIssue({ code: "custom", message: "the root element must be a page" });
    const seen = new Set<string>();
    const visit = (node: UINode, depth: number) => {
      if (seen.has(node.id)) ctx.addIssue({ code: "custom", message: `duplicate id "${node.id}"` });
      seen.add(node.id);
      if (depth > 0 && node.type === "page") ctx.addIssue({ code: "custom", message: "pages cannot be nested" });
      if (depth > MAX_DEPTH) return ctx.addIssue({ code: "custom", message: "the layout is nested too deeply" });
      node.children?.forEach((child) => visit(child, depth + 1));
    };
    visit(doc.root, 0);
    if (seen.size > MAX_NODES) ctx.addIssue({ code: "custom", message: `more than ${MAX_NODES} elements` });
  });
export type UIDoc = z.infer<typeof DocSchema>;

/** Result of a targeted edit: a replacement for one element, or its removal. */
export const EditResultSchema = z.strictObject({
  summary: z.string().max(200),
  removed: z.boolean(),
  node: NodeSchema.nullable(),
});
export type EditResult = z.infer<typeof EditResultSchema>;

export function describeIssues(error: z.ZodError, limit = 6): string {
  return error.issues
    .slice(0, limit)
    .map((issue) => (issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message))
    .join("; ");
}
