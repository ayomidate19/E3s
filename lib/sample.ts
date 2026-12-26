import type { EditResult, NodeAction, NodeProps, NodeStyle, NodeType, PresetId, UIDoc, UINode } from "./schema";
import { ACTIONABLE, TYPE_PROPS, isContainer } from "./schema";

/**
 * Sample mode. No AI is involved: prompts are matched to hand-written templates by
 * keyword and edits run through a small rule list. The UI always labels it as such.
 */

function n(
  type: NodeType, id: string, props: NodeProps = {}, children?: UINode[], style: NodeStyle = {}, action?: NodeAction,
): UINode {
  return { id, type, props, style, ...(action && { action }), ...(isContainer(type) && { children: children ?? [] }) };
}

type Template = { name: string; keywords: string[]; build: () => Omit<UIDoc, "version" | "preset"> };

const TEMPLATES: Template[] = [
  {
    name: "Sign in",
    keywords: ["login", "log in", "sign in", "signin", "sign up", "signup", "password", "account", "register"],
    build: () => ({
      title: "Sign in",
      description: "A focused sign-in screen with email, password and a recovery path.",
      root: n("page", "page", {}, [
        n("card", "sign-in-card", {}, [
          n("heading", "sign-in-title", { text: "Welcome back", level: 1 }),
          n("text", "sign-in-intro", { text: "Sign in to pick up where you left off." }, undefined, { color: "textMuted" }),
          n("form", "sign-in-form", { label: "Sign in", errorText: "That email and password don’t match. Try again." }, [
            n("input", "email-field", { label: "Email", inputType: "email", placeholder: "you@example.com", required: true }),
            n("input", "password-field", { label: "Password", inputType: "password", required: true }),
            n("checkbox", "remember-me", { label: "Keep me signed in" }),
            n("button", "sign-in-button", { text: "Sign in", variant: "primary" }, undefined, { width: "full" }, { type: "submit", message: "Signs the person in" }),
          ], { gap: "md" }),
          n("link", "forgot-link", { text: "Forgot your password?" }, undefined, {}, { type: "navigate", target: "Password reset" }),
        ], { padding: "lg", gap: "md", maxWidth: "sm" }),
      ], { align: "center", justify: "center", padding: "xl" }),
    }),
  },
  {
    name: "Settings",
    keywords: ["settings", "preferences", "profile", "notifications", "privacy"],
    build: () => ({
      title: "Settings",
      description: "Profile details and notification preferences on one page.",
      root: n("page", "page", {}, [
        n("heading", "settings-title", { text: "Settings", level: 1 }),
        n("card", "profile-card", {}, [
          n("heading", "profile-title", { text: "Profile", level: 2 }),
          n("row", "profile-row", {}, [n("avatar", "profile-avatar", { label: "Ada Obi" }), n("text", "profile-name", { text: "Ada Obi" }, undefined, { weight: "medium" })], { gap: "md", align: "center" }),
          n("form", "profile-form", { label: "Profile" }, [
            n("input", "name-field", { label: "Display name", value: "Ada Obi" }),
            n("textarea", "bio-field", { placeholder: "A sentence about you" }),
            n("button", "save-button", { text: "Save changes", variant: "primary" }, undefined, {}, { type: "submit", message: "Saves the profile" }),
          ], { gap: "md" }),
        ], { padding: "lg", gap: "md" }),
        n("card", "notifications-card", {}, [
          n("heading", "notifications-title", { text: "Notifications", level: 2 }),
          n("toggle", "email-toggle", { label: "Email updates", checked: true }),
          n("toggle", "push-toggle", { label: "Push notifications", checked: false }),
        ], { padding: "lg", gap: "md" }),
      ], { padding: "lg", gap: "lg", maxWidth: "md" }),
    }),
  },
  {
    name: "Shop",
    keywords: ["shop", "store", "product", "products", "cart", "checkout", "ecommerce", "catalog", "bakery", "menu", "restaurant"],
    build: () => {
      const item = (id: string, name: string, price: string, alt: string) =>
        n("card", id, {}, [
          n("image", `${id}-image`, { alt }),
          n("heading", `${id}-name`, { text: name, level: 3 }),
          n("row", `${id}-row`, {}, [
            n("text", `${id}-price`, { text: price }),
            n("button", `${id}-add`, { text: "Add to basket", variant: "secondary" }, undefined, { size: "sm" }, { type: "notify", message: `${name} added to the basket` }),
          ], { justify: "between", align: "center", gap: "sm" }),
        ], { padding: "md", gap: "sm" });
      return {
        title: "Shop front",
        description: "A small product grid with search and add-to-basket actions.",
        root: n("page", "page", {}, [
          n("nav", "top-nav", { label: "Main" }, [
            n("text", "shop-name", { text: "Corner Bakery" }, undefined, { weight: "bold", size: "lg" }),
            n("link", "basket-link", { text: "Basket" }, undefined, {}, { type: "navigate", target: "Basket" }),
          ], { justify: "between", align: "center" }),
          n("section", "intro", {}, [
            n("heading", "intro-title", { text: "Baked this morning", level: 1 }),
            n("text", "intro-text", { text: "Order before noon for same-day pickup." }, undefined, { color: "textMuted" }),
          ], { gap: "sm" }),
          n("input", "product-search", { inputType: "search", placeholder: "Search products" }),
          n("grid", "product-grid", { columns: 3 }, [
            item("sourdough", "Country sourdough", "$8.50", "A round sourdough loaf with a dark crust"),
            item("croissant", "Butter croissant", "$3.75", "A golden layered croissant"),
            item("rye", "Seeded rye", "$7.25", "A sliced rye loaf topped with seeds"),
          ], { gap: "md" }),
        ], { padding: "lg", gap: "lg" }),
      };
    },
  },
  {
    name: "Task list",
    keywords: ["task", "tasks", "todo", "to-do", "project", "list", "tracker", "table", "dashboard", "admin", "orders", "habit"],
    build: () => ({
      title: "Team tasks",
      description: "Open work for a small team, with a quick way to add more.",
      root: n("page", "page", {}, [
        n("row", "header-row", {}, [
          n("heading", "tasks-title", { text: "This week", level: 1 }),
          n("button", "new-task-button", { text: "New task", variant: "primary" }, undefined, {}, { type: "toggle", target: "new-task-card" }),
        ], { justify: "between", align: "center" }),
        { ...n("card", "new-task-card", {}, [
          n("form", "new-task-form", { label: "New task", errorText: "The task couldn’t be saved. Try again." }, [
            n("input", "task-name", { label: "Task name", required: true }),
            n("select", "task-owner", { label: "Owner", items: ["Mina", "Joel", "Priya"] }),
            n("button", "save-task", { text: "Save task", variant: "primary" }, undefined, {}, { type: "submit", message: "Adds the task to the list" }),
          ], { gap: "md" }),
        ], { padding: "lg" }), hidden: true },
        n("table", "task-table", {
          label: "Open tasks",
          headers: ["Task", "Owner", "Due"],
          rows: [["Draft onboarding email", "Mina", "Tue"], ["Fix mobile menu", "Joel", "Wed"], ["Review pricing copy", "Priya", "Fri"]],
        }),
        n("progress", "week-progress", { label: "Week complete", percent: 40 }),
      ], { padding: "lg", gap: "lg" }),
    }),
  },
];

const FALLBACK: Template = {
  name: "Contact",
  keywords: ["contact", "feedback", "message", "support", "form"],
  build: () => ({
    title: "Contact us",
    description: "A short contact form with a clear response expectation.",
    root: n("page", "page", {}, [
      n("heading", "contact-title", { text: "Get in touch", level: 1 }),
      n("text", "contact-intro", { text: "We usually reply within one working day." }, undefined, { color: "textMuted" }),
      n("form", "contact-form", { label: "Contact" }, [
        n("input", "contact-email", { label: "Email", inputType: "email", required: true }),
        n("textarea", "contact-message", { label: "Message", required: true }),
        n("button", "contact-send", { text: "Send message", variant: "primary" }, undefined, {}, { type: "submit", message: "Sends the message" }),
      ], { gap: "md" }),
    ], { padding: "lg", gap: "md", maxWidth: "sm" }),
  }),
};

const hasWord = (text: string, word: string) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`).test(text);

export function sampleGenerate(prompt: string, preset: PresetId): { doc: UIDoc; template: string; matched: boolean } {
  const text = prompt.toLowerCase();
  let best = { template: FALLBACK, score: 0 };
  for (const template of [...TEMPLATES, FALLBACK]) {
    const score = template.keywords.filter((word) => hasWord(text, word)).length;
    if (score > best.score) best = { template, score };
  }
  return { doc: { version: 1, preset, ...best.template.build() }, template: best.template.name, matched: best.score > 0 };
}

const NAMED_COLORS: Record<string, string> = {
  blue: "#1d4ed8", red: "#b91c1c", green: "#15803d", yellow: "#facc15", orange: "#c2410c", purple: "#6b21a8",
  pink: "#be185d", teal: "#0f766e", black: "#111111", white: "#ffffff", grey: "#4b5563", gray: "#4b5563", brown: "#78350f", navy: "#1e3a8a",
};

export const SAMPLE_EDIT_HELP =
  "Sample mode understands colours, rounded or square corners, size, bold, alignment, full width, primary or secondary, “change the text to …” and “remove”.";

/** Rule-based edit. Returns null when nothing in the instruction is understood. */
export function sampleEdit(node: UINode, instruction: string): EditResult | null {
  const text = instruction.toLowerCase();
  const word = (...words: string[]) => words.some((w) => hasWord(text, w));

  const quoted = instruction.match(/(?:text|label|title|say|says|read|reads|called|rename it)\s*(?:to|as)?\s*[:“"']\s*(.+?)\s*[”"']?\s*$/i)
    ?? instruction.match(/(?:change|set|update)\s+(?:the\s+)?(?:text|label|title|wording)\s+to\s+(.+?)\s*$/i)
    ?? instruction.match(/(?:make it say|rename (?:it|this) to|say)\s+(.+?)\s*$/i);
  if (quoted) {
    const value = quoted[1].replace(/^[“"']|[”"'.]$/g, "").slice(0, 160);
    const key = TYPE_PROPS[node.type].includes("text") ? "text" : TYPE_PROPS[node.type].includes("label") ? "label" : null;
    if (!key || !value) return null;
    return { summary: `Changed the ${key} to “${value.slice(0, 60)}”`, removed: false, node: { ...node, props: { ...node.props, [key]: value } } };
  }
  if (word("remove", "delete")) return { summary: `Removed ${node.id}`, removed: true, node: null };

  const style: NodeStyle = { ...node.style };
  const props: NodeProps = { ...node.props };
  const done: string[] = [];

  const colorName = Object.keys(NAMED_COLORS).find((name) => word(name));
  const color = text.match(/#[0-9a-f]{6}\b/)?.[0] ?? (colorName && NAMED_COLORS[colorName]);
  if (color) {
    const onText = /\b(text|font)\b/.test(text) || ["heading", "text", "link"].includes(node.type);
    if (onText && !/background/.test(text)) style.color = color;
    else {
      style.background = color;
      delete style.color;
    }
    done.push(colorName ?? color);
  }
  if (word("rounded", "round", "pill")) { style.radius = ACTIONABLE.includes(node.type) || word("pill") ? "full" : "lg"; done.push("rounded"); }
  if (word("square", "sharp")) { style.radius = "none"; done.push("square corners"); }
  if (word("bigger", "larger", "large", "big")) { style.size = "lg"; done.push("larger"); }
  if (word("smaller", "small", "compact")) { style.size = "sm"; done.push("smaller"); }
  if (word("bold", "bolder")) { style.weight = "bold"; done.push("bold"); }
  if (word("full width", "full-width", "wider")) { style.width = "full"; done.push("full width"); }
  if (word("shadow")) { style.shadow = "md"; done.push("shadow"); }
  if (word("center", "centre", "centered", "centred")) {
    style.textAlign = "center";
    if (isContainer(node.type)) style.align = "center";
    done.push("centred");
  }
  if (word("spacious", "more space", "padding")) { style.padding = "xl"; done.push("more padding"); }
  if (node.type === "button") {
    const variant = (["primary", "secondary", "ghost", "danger"] as const).find((v) => word(v));
    if (variant) { props.variant = variant; delete style.background; delete style.color; done.push(variant); }
  }
  if (!done.length) return null;
  return { summary: `Made ${node.id} ${done.join(", ")}`, removed: false, node: { ...node, props, style } };
}
