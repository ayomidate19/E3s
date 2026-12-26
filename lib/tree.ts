import { DocSchema, describeIssues, type EditResult, type UIDoc, type UINode } from "./schema";

export function walk(node: UINode, visit: (node: UINode, ancestors: UINode[]) => void, ancestors: UINode[] = []): void {
  visit(node, ancestors);
  node.children?.forEach((child) => walk(child, visit, [...ancestors, node]));
}

export function flatten(root: UINode): { node: UINode; depth: number }[] {
  const out: { node: UINode; depth: number }[] = [];
  walk(root, (node, ancestors) => out.push({ node, depth: ancestors.length }));
  return out;
}

/** Elements from the page down to `id`, inclusive. Empty when the id is unknown. */
export function pathTo(root: UINode, id: string): UINode[] {
  let found: UINode[] = [];
  walk(root, (node, ancestors) => {
    if (node.id === id) found = [...ancestors, node];
  });
  return found;
}

export const findNode = (root: UINode, id: string): UINode | undefined => pathTo(root, id).at(-1);

/** Replace (or, with null, remove) one element. Untouched branches keep their identity. */
export function replaceNode(root: UINode, id: string, next: UINode | null): UINode {
  if (root.id === id) return next ?? root;
  if (!root.children) return root;
  let changed = false;
  const children: UINode[] = [];
  for (const child of root.children) {
    const result = child.id === id ? next : replaceNode(child, id, next);
    if (result !== child) changed = true;
    if (result) children.push(result);
  }
  return changed ? { ...root, children } : root;
}

/** Apply a targeted edit and re-validate the whole document. Throws a readable error. */
export function applyEdit(doc: UIDoc, targetId: string, edit: EditResult): UIDoc {
  const target = findNode(doc.root, targetId);
  if (!target) throw new Error("That element is no longer on the page.");
  if (edit.removed) {
    if (target === doc.root) throw new Error("The page itself can’t be removed.");
    return { ...doc, root: replaceNode(doc.root, targetId, null) };
  }
  if (!edit.node) throw new Error("The edit didn’t include an element.");
  if (edit.node.id !== targetId) throw new Error("The edit changed the element’s ID, so it was rejected.");
  const parsed = DocSchema.safeParse({ ...doc, root: replaceNode(doc.root, targetId, edit.node) });
  if (!parsed.success) throw new Error(`The edit failed validation: ${describeIssues(parsed.error)}`);
  return parsed.data;
}
