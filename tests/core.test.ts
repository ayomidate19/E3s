import { parseSync } from "vite";
import { describe, expect, it } from "vitest";
import { EMPTY_HISTORY, MAX_ENTRIES, current, goTo, parseSaved, push, type Entry } from "@/lib/history";
import { buildJsx } from "@/lib/jsx";
import { applyAllFixes, lint } from "@/lib/lint";
import { sampleEdit, sampleGenerate } from "@/lib/sample";
import { DocSchema, PRESET_IDS, type UIDoc, type UINode } from "@/lib/schema";
import { buildSpec } from "@/lib/spec";
import { PRESETS, contrast } from "@/lib/tokens";
import { applyEdit, findNode, flatten, replaceNode } from "@/lib/tree";
import { buildTree, type WireNode } from "@/lib/wire";

const PROMPTS = ["a login page", "notification settings", "a bakery shop", "a todo list", "contact form"];
const doc = () => sampleGenerate("login", "quiet-minimal").doc;
const withChild = (node: Partial<UINode> & Pick<UINode, "id" | "type">): UIDoc => {
  const base = doc();
  return { ...base, root: { ...base.root, children: [{ props: {}, style: {}, ...node }] } };
};

describe("schema", () => {
  it("accepts every sample in every preset", () => {
    for (const prompt of PROMPTS) for (const preset of PRESET_IDS) {
      const result = DocSchema.safeParse(sampleGenerate(prompt, preset).doc);
      expect(result.error?.issues).toBeUndefined();
    }
  });
  it.each([
    ["an unknown component", withChild({ id: "a", type: "script" as never })],
    ["a property the component doesn't accept", withChild({ id: "a", type: "text", props: { text: "x", variant: "primary" } })],
    ["an unlisted property", withChild({ id: "a", type: "text", props: { text: "x", dangerouslySetInnerHTML: "x" } as never })],
    ["CSS in a colour", withChild({ id: "a", type: "text", props: { text: "x" }, style: { background: "url(https://x.test)" as never } })],
    ["children on a leaf", withChild({ id: "a", type: "text", props: { text: "x" }, children: [] })],
    ["a duplicate id", withChild({ id: "page", type: "divider" })],
    ["an unsafe id", withChild({ id: 'a"] b', type: "divider" })],
  ])("rejects %s", (_name, bad) => expect(DocSchema.safeParse(bad).success).toBe(false));
});

describe("targeted edits", () => {
  it("changes only the selected element", () => {
    const before = doc();
    const edit = sampleEdit(findNode(before.root, "sign-in-button")!, "make this button rounded and blue")!;
    const after = applyEdit(before, "sign-in-button", edit);
    expect(findNode(after.root, "sign-in-button")!.style).toMatchObject({ radius: "full", background: "#1d4ed8" });
    const others = (d: UIDoc) => flatten(d.root).filter(({ node }) => !node.children && node.id !== "sign-in-button");
    expect(others(after)).toEqual(others(before));
  });
  it("keeps untouched branches identical", () => {
    const root = sampleGenerate("settings", "quiet-minimal").doc.root;
    const next = replaceNode(root, "email-toggle", null);
    expect(next.children![1]).toBe(root.children![1]);
    expect(findNode(next, "email-toggle")).toBeUndefined();
  });
  it("rejects a changed id, a clashing id and removing the page", () => {
    const d = doc();
    const button = findNode(d.root, "sign-in-button")!;
    expect(() => applyEdit(d, button.id, { summary: "", removed: false, node: { ...button, id: "other" } })).toThrow(/ID/);
    const card = findNode(d.root, "remember-me")!;
    expect(() => applyEdit(d, "sign-in-form", { summary: "", removed: false, node: { id: "sign-in-form", type: "form", props: {}, style: {}, children: [{ ...card, id: "forgot-link" }] } })).toThrow(/duplicate/);
    expect(() => applyEdit(d, "page", { summary: "", removed: true, node: null })).toThrow(/page/);
  });
  it("reads text changes and admits what it can't do", () => {
    const button = findNode(doc().root, "sign-in-button")!;
    expect(sampleEdit(button, "change the text to Continue")!.node!.props.text).toBe("Continue");
    expect(sampleEdit(button, "make it say “Let’s go”")!.node!.props.text).toBe("Let’s go");
    expect(sampleEdit(button, "add a sparkle animation")).toBeNull();
  });
});

describe("model output", () => {
  const wire = (node: Partial<WireNode> & Pick<WireNode, "id" | "type" | "parent">): WireNode => ({
    text: "", label: "", items: [], headers: [], rows: [], hidden: false, action: { type: "none", target: "", message: "" }, attributes: [], ...node,
  });
  it("rebuilds the tree and drops unusable attributes", () => {
    const root = buildTree([
      wire({ id: "page", type: "page", parent: "" }),
      wire({ id: "go", type: "button", parent: "page", text: "Go", label: "Something else", attributes: [{ name: "background", value: "javascript:1" }, { name: "radius", value: "full" }, { name: "level", value: "2" }] }),
    ]);
    expect(root.children![0]).toEqual({ id: "go", type: "button", props: { text: "Go" }, style: { radius: "full" } });
  });
  it("rejects missing parents and leaf parents", () => {
    expect(() => buildTree([wire({ id: "page", type: "page", parent: "" }), wire({ id: "a", type: "text", parent: "b" })])).toThrow(/parent/);
    expect(() => buildTree([wire({ id: "t", type: "text", parent: "" }), wire({ id: "a", type: "text", parent: "t" })])).toThrow(/cannot contain/);
  });
});

describe("linter", () => {
  it("computes WCAG contrast", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
  it("finds each kind of issue and fixes the safe ones", () => {
    const base = doc();
    const bad: UIDoc = { ...base, root: { ...base.root, children: [
      { id: "email-1", type: "input", props: {}, style: {} },
      { id: "pale", type: "text", props: { text: "Hi" }, style: { color: "#dddddd" } },
      { id: "things", type: "list", props: { items: [] }, style: {} },
      { id: "photo", type: "image", props: {}, style: {} },
      { id: "opener", type: "button", props: { text: "Open" }, style: {}, action: { type: "toggle", target: "gone" } },
    ] } };
    expect(lint(bad).map((f) => f.id)).toEqual(["label:email-1", "contrast:pale", "empty-state:things", "error-state:things", "label:photo", "broken-target:opener"]);
    const fixed = applyAllFixes(bad);
    expect(DocSchema.safeParse(fixed).success).toBe(true);
    expect(lint(fixed).map((f) => f.id)).toEqual(["label:photo"]);
  });
  it("finds no contrast problems in the presets themselves", () => {
    for (const prompt of PROMPTS) for (const preset of PRESET_IDS)
      expect(lint(sampleGenerate(prompt, preset).doc).filter((f) => f.rule === "contrast")).toEqual([]);
    for (const { colors } of Object.values(PRESETS))
      for (const tone of [colors.danger, colors.success, colors.warning, colors.accent, colors.text]) expect(contrast(tone, colors.muted)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("exports", () => {
  it("writes JSX that parses for every sample", () => {
    for (const prompt of PROMPTS) for (const preset of PRESET_IDS) {
      const code = buildJsx(sampleGenerate(prompt, preset).doc);
      expect(parseSync("screen.tsx", code).errors, code).toEqual([]);
    }
  });
  it("keeps hostile text inside string literals", () => {
    const text = '</p><script>alert(1)</script>{process.exit()}"`${x}';
    const code = buildJsx(withChild({ id: "a", type: "text", props: { text } }));
    expect(parseSync("screen.tsx", code).errors).toEqual([]);
    expect(code).not.toContain("<script>");
  });
  it("derives the spec from the schema", () => {
    const spec = buildSpec(doc());
    expect(spec).toContain("# Sign in");
    expect(spec).toContain("`sign-in-button`");
    expect(spec).toContain("can’t be submitted until Email, Password are filled in");
  });
});

describe("history", () => {
  const entry = (label: string): Entry => ({ id: label, at: 1, label, source: "sample", doc: doc() });
  it("undoes, redoes and drops the undone branch on a new edit", () => {
    let h = ["a", "b", "c"].reduce((state, label) => push(state, entry(label)), EMPTY_HISTORY);
    h = goTo(h, 1);
    expect(current(h)!.label).toBe("b");
    expect(current(goTo(h, 2))!.label).toBe("c");
    expect(goTo(h, 9)).toBe(h);
    h = push(h, entry("d"));
    expect(h.entries.map((e) => e.label)).toEqual(["a", "b", "d"]);
  });
  it("caps its length", () => {
    let h = EMPTY_HISTORY;
    for (let i = 0; i < MAX_ENTRIES + 5; i++) h = push(h, entry(String(i)));
    expect(h.entries).toHaveLength(MAX_ENTRIES);
    expect(current(h)!.label).toBe(String(MAX_ENTRIES + 4));
  });
  it("restores valid data and ignores corrupt data", () => {
    const saved = { history: push(EMPTY_HISTORY, entry("a")), preset: "quiet-minimal", prompt: "x" };
    expect(parseSaved(JSON.stringify(saved))).toEqual(saved);
    expect(parseSaved("{nope")).toBeNull();
    expect(parseSaved(JSON.stringify({ ...saved, preset: "x" }))).toBeNull();
  });
});
