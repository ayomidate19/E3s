import { contrast, pageSurface, PRESETS, readableOn, resolveColors, type Surface } from "./tokens";
import type { NodeType, UIDoc, UINode } from "./schema";
import { findNode, replaceNode } from "./tree";

export type Finding = {
  id: string;
  rule: "label" | "contrast" | "empty-state" | "error-state" | "broken-target";
  severity: "error" | "warning";
  nodeId: string;
  nodeType: NodeType;
  message: string;
  /** Present only when a deterministic fix is safe. */
  fix?: { label: string; node: UINode };
};

const LABELLED: readonly NodeType[] = ["input", "textarea", "select", "checkbox", "toggle", "progress", "avatar"];

const humanize = (id: string) => {
  const words = id.replace(/-\d+$/, "").replace(/-/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const withProps = (node: UINode, props: UINode["props"]): UINode => ({ ...node, props: { ...node.props, ...props } });
const TEXTLESS: readonly NodeType[] = [
  "page", "section", "row", "column", "grid", "card", "form", "nav", "divider", "image", "progress",
];

export function lint(doc: UIDoc): Finding[] {
  const preset = PRESETS[doc.preset];
  const findings: Finding[] = [];
  const add = (node: UINode, rule: Finding["rule"], severity: Finding["severity"], message: string, fix?: Finding["fix"]) =>
    findings.push({ id: `${rule}:${node.id}`, rule, severity, nodeId: node.id, nodeType: node.type, message, fix });

  const visit = (node: UINode, inherited: Surface) => {
    const { props } = node;
    if (LABELLED.includes(node.type) && !props.label?.trim()) {
      const label = props.placeholder?.trim() || humanize(node.id);
      add(node, "label", "error", `This ${node.type} has no accessible label.`, { label: `Label it “${label}”`, node: withProps(node, { label }) });
    }
    if (node.type === "button" && !props.text?.trim() && !props.label?.trim()) {
      const label = humanize(node.id);
      add(node, "label", "error", "This button has no text or accessible label.", { label: `Label it “${label}”`, node: withProps(node, { label }) });
    }
    if (node.type === "image" && !props.alt?.trim()) {
      // Only a person knows what the picture shows, so there is no automatic fix.
      add(node, "label", "error", "This image has no alt text. Describe what it shows in a follow-up edit.");
    }

    const surface = resolveColors(preset, node, inherited);
    if (!TEXTLESS.includes(node.type)) {
      const large = node.type === "heading" && (props.level ?? 2) <= 2 && node.style.size !== "sm";
      const needed = large ? 3 : 4.5;
      const ratio = contrast(surface.fg, surface.bg);
      if (ratio < needed) {
        const color = readableOn(preset, surface.bg);
        add(node, "contrast", "error", `Text contrast is ${ratio.toFixed(1)}:1; it needs at least ${needed}:1.`, {
          label: `Use ${color.startsWith("#") ? color : `the ${color} token`}`,
          node: { ...node, style: { ...node.style, color } },
        });
      }
    }

    if (node.type === "list" || node.type === "table") {
      if (!props.emptyText?.trim())
        add(node, "empty-state", "warning", `This ${node.type} has no empty state.`, { label: "Add an empty message", node: withProps(node, { emptyText: "Nothing here yet." }) });
      if (!props.errorText?.trim())
        add(node, "error-state", "warning", `This ${node.type} has no error state.`, { label: "Add an error message", node: withProps(node, { errorText: "This couldn’t be loaded. Try again." }) });
    }
    if (node.type === "form" && !props.errorText?.trim())
      add(node, "error-state", "warning", "This form has no error state.", { label: "Add an error message", node: withProps(node, { errorText: "This couldn’t be submitted. Check the fields and try again." }) });

    if (node.action?.type === "toggle" && !(node.action.target && findNode(doc.root, node.action.target))) {
      const { action: _removed, ...rest } = node;
      add(node, "broken-target", "warning", `This toggles “${node.action.target ?? ""}”, which isn’t on the page.`, { label: "Remove the interaction", node: rest });
    }
    node.children?.forEach((child) => visit(child, surface));
  };
  visit(doc.root, pageSurface(preset));
  return findings;
}

export const applyFix = (doc: UIDoc, finding: Finding): UIDoc =>
  finding.fix ? { ...doc, root: replaceNode(doc.root, finding.nodeId, finding.fix.node) } : doc;

/** Fixes run one at a time because one element can have several findings. */
export function applyAllFixes(doc: UIDoc): UIDoc {
  let current = doc;
  for (let i = 0; i < 600; i++) {
    const next = lint(current).find((finding) => finding.fix);
    if (!next) break;
    current = applyFix(current, next);
  }
  return current;
}
