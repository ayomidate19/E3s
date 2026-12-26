import { z } from "zod";
import {
  ACTION_TYPES, ACTIONABLE, NODE_TYPES, PropsSchema, StyleSchema, TYPE_PROPS, isContainer,
  type NodeProps, type NodeStyle, type PropKey, type UINode,
} from "./schema";

/**
 * What the model returns. Structured outputs don't support recursive schemas, so the
 * tree is sent as a flat list with parent ids, then rebuilt and validated here.
 */
const ATTRIBUTES = [
  "placeholder", "helpText", "alt", "value", "variant", "tone", "level", "inputType", "required", "checked",
  "columns", "percent", "emptyText", "errorText",
  "background", "color", "radius", "padding", "gap", "align", "justify", "textAlign", "width", "maxWidth",
  "size", "weight", "border", "shadow",
] as const;

export const WireNode = z.object({
  id: z.string(),
  type: z.enum(NODE_TYPES),
  parent: z.string(),
  text: z.string(),
  label: z.string(),
  items: z.array(z.string()),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  hidden: z.boolean(),
  action: z.object({ type: z.enum(["none", ...ACTION_TYPES]), target: z.string(), message: z.string() }),
  attributes: z.array(z.object({ name: z.enum(ATTRIBUTES), value: z.string() })),
});
export type WireNode = z.infer<typeof WireNode>;

export const WireDoc = z.object({ title: z.string(), description: z.string(), nodes: z.array(WireNode) });
export const WireEdit = z.object({ summary: z.string(), removed: z.boolean(), nodes: z.array(WireNode) });

const NUMERIC = new Set(["level", "columns", "percent"]);
const BOOLEAN = new Set(["required", "checked", "border"]);

function toNode(wire: WireNode): UINode {
  const allowed = TYPE_PROPS[wire.type];
  const props: Record<string, unknown> = {};
  const style: Record<string, unknown> = {};
  const setProp = (key: PropKey, value: unknown) => {
    if (allowed.includes(key)) props[key] = value;
  };
  if (wire.text) setProp("text", wire.text);
  // A button's visible text is its name; a different aria-label would break voice control.
  if (wire.label && !(wire.type === "button" && wire.text)) setProp("label", wire.label);
  setProp("items", wire.items);
  setProp("headers", wire.headers);
  setProp("rows", wire.rows);

  for (const { name, value } of wire.attributes) {
    const parsed = NUMERIC.has(name) ? Number(value) : BOOLEAN.has(name) ? value === "true" : value;
    // Drop a single unusable attribute instead of failing the whole page.
    if (name in StyleSchema.shape) {
      const field = StyleSchema.shape[name as keyof NodeStyle];
      if (field.safeParse(parsed).success) style[name] = parsed;
    } else if (PropsSchema.shape[name as PropKey].safeParse(parsed).success) setProp(name as PropKey, parsed);
  }

  const node: UINode = { id: wire.id, type: wire.type, props: props as NodeProps, style: style as NodeStyle };
  if (wire.hidden) node.hidden = true;
  if (wire.action.type !== "none" && ACTIONABLE.includes(wire.type)) {
    node.action = {
      type: wire.action.type,
      ...(wire.action.target && { target: wire.action.target }),
      ...(wire.action.message && { message: wire.action.message }),
    };
  }
  if (isContainer(wire.type)) node.children = [];
  return node;
}

/** Rebuild the tree. The first node is the root; the caller validates the result. */
export function buildTree(wireNodes: WireNode[]): UINode {
  if (!wireNodes.length) throw new Error("no elements were returned");
  const nodes = new Map<string, UINode>();
  const root = toNode(wireNodes[0]);
  nodes.set(root.id, root);
  for (const wire of wireNodes.slice(1)) {
    if (nodes.has(wire.id)) throw new Error(`duplicate id "${wire.id}"`);
    // Parents must come first, which also rules out cycles.
    const parent = nodes.get(wire.parent);
    if (!parent) throw new Error(`"${wire.id}" refers to parent "${wire.parent}", which must appear earlier in the list`);
    if (!parent.children) throw new Error(`"${wire.parent}" is a ${parent.type} and cannot contain "${wire.id}"`);
    const node = toNode(wire);
    nodes.set(node.id, node);
    parent.children.push(node);
  }
  return root;
}
