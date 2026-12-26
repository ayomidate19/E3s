import { lint } from "./lint";
import type { NodeAction, UIDoc, UINode } from "./schema";
import { flatten, walk } from "./tree";
import { PRESETS } from "./tokens";

export const nodeLabel = (node: UINode): string =>
  node.props.text || node.props.label || node.props.alt || node.props.placeholder || node.id;

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

function describeAction(node: UINode, action: NodeAction): string {
  const subject = `**${oneLine(nodeLabel(node))}** (\`${node.id}\`)`;
  const message = action.message ? ` ${oneLine(action.message)}.`.replace("..", ".") : "";
  switch (action.type) {
    case "navigate": return `${subject} opens ${action.target || "another screen"}.${message}`;
    case "submit": return `${subject} submits its form.${message}`;
    case "toggle": return `${subject} shows or hides \`${action.target}\`.${message}`;
    case "notify": return `${subject} confirms: “${oneLine(action.message ?? "Done")}”`;
  }
}

/** The product spec is derived from the schema, so the two can't drift apart. */
export function buildSpec(doc: UIDoc): string {
  const nodes = flatten(doc.root);
  const all = nodes.map(({ node }) => node);
  const actions = all.filter((node) => node.action);
  const fields = all.filter((node) => ["input", "textarea", "select", "checkbox", "toggle"].includes(node.type));
  const data = all.filter((node) => node.type === "list" || node.type === "table");
  const forms = all.filter((node) => node.type === "form");
  const findings = lint(doc);
  const preset = PRESETS[doc.preset];
  const out: string[] = [`# ${oneLine(doc.title)}`, "", oneLine(doc.description), ""];
  const section = (title: string, lines: string[], empty?: string) => {
    if (lines.length || empty) out.push(`## ${title}`, "", ...(lines.length ? lines : [empty!]), "");
  };

  section("Layout", nodes.map(({ node, depth }) => {
    const label = nodeLabel(node);
    return `${"  ".repeat(depth)}- ${node.type} \`${node.id}\`${label !== node.id ? `: ${oneLine(label)}` : ""}${node.hidden ? " (hidden at first)" : ""}`;
  }));
  section("Inputs", fields.map((node) =>
    `- **${oneLine(nodeLabel(node))}**: ${node.props.inputType ?? node.type}${node.props.required ? ", required" : ""}${node.props.items ? `, options: ${node.props.items.map(oneLine).join(", ")}` : ""}`));
  section("Interactions", actions.map((node) => `- ${describeAction(node, node.action!)}`), "No interactions are defined yet.");
  section("States", [
    ...data.flatMap((node) => [
      `- \`${node.id}\` when empty: ${node.props.emptyText ? `“${oneLine(node.props.emptyText)}”` : "not defined"}`,
      `- \`${node.id}\` when loading fails: ${node.props.errorText ? `“${oneLine(node.props.errorText)}”` : "not defined"}`,
    ]),
    ...forms.map((node) => `- \`${node.id}\` when submitting fails: ${node.props.errorText ? `“${oneLine(node.props.errorText)}”` : "not defined"}`),
  ]);
  section("Visual design", [
    `- Preset: ${preset.name}. ${preset.blurb}.`,
    `- Primary \`${preset.colors.primary}\`, background \`${preset.colors.background}\`, text \`${preset.colors.text}\``,
    `- Spacing: ${preset.space.xs}, ${preset.space.sm}, ${preset.space.md}, ${preset.space.lg}, ${preset.space.xl} px`,
  ]);

  const criteria: string[] = [];
  walk(doc.root, (node) => {
    if (node.type === "form") {
      const required: string[] = [];
      walk(node, (child) => { if (child.props.required) required.push(oneLine(nodeLabel(child))); });
      if (required.length) criteria.push(`- [ ] ${oneLine(nodeLabel(node))} can’t be submitted until ${required.join(", ")} ${required.length > 1 ? "are" : "is"} filled in.`);
    }
  });
  criteria.push(...actions.filter((node) => node.action!.type !== "submit").map((node) => `- [ ] ${describeAction(node, node.action!)}`));
  criteria.push("- [ ] Every control can be reached and used with a keyboard.", "- [ ] The page works at 390 px wide without sideways scrolling.");
  section("Acceptance criteria", criteria);
  section("Open issues", findings.map((finding) => `- \`${finding.nodeId}\`: ${finding.message}`), "The linter found no issues.");
  return `${out.join("\n").trim()}\n`;
}
