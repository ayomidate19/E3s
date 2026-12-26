import type { UIDoc, UINode } from "./schema";
import { walk } from "./tree";
import { PRESETS, pageSurface, resolveColors, type Preset, type Surface } from "./tokens";

/**
 * Schema → React + Tailwind source text. The app only ever copies this string; it is never run here.
 * Every user or model string goes through `str` or `child`, so it can't break out of its literal.
 */
const str = (value: string) => JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
const child = (value: string) => (/^[\p{L}\p{N} .,!?$%()+\-–—’:]+$/u.test(value) && value === value.trim() ? value : `{${str(value)}}`);

const PAD = "  ";
const indent = (lines: string[], by = 1) => lines.map((line) => (line ? PAD.repeat(by) + line : line));

type Ctx = { preset: Preset; toggles: Map<string, string> };

const TEXT_SIZE = { sm: "text-sm", md: "text-base", lg: "text-lg" } as const;
const MAX_WIDTH = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-5xl", full: "max-w-full" } as const;
const JUSTIFY = { start: "justify-start", center: "justify-center", end: "justify-end", between: "justify-between" } as const;
const GRID = { 1: "grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" } as const;

function classes(node: UINode, surface: Surface, inherited: Surface, ctx: Ctx): string {
  const { preset } = ctx;
  const { style, props, type } = node;
  const out: string[] = [];
  const containers = ["page", "section", "column", "card", "form"];
  if (type === "page") out.push("min-h-screen");
  if (containers.includes(type)) out.push("flex flex-col");
  if (type === "row" || type === "nav") out.push("flex flex-wrap");
  if (type === "grid") out.push("grid grid-cols-1", GRID[(props.columns ?? 2) as 1 | 2 | 3 | 4]);
  if (type === "heading") out.push(props.level === 1 ? "text-3xl" : props.level === 3 ? "text-lg" : "text-xl", "font-semibold");
  if (type === "button") out.push("cursor-pointer", style.size === "lg" ? "px-6 py-3" : style.size === "sm" ? "px-3 py-1.5" : "px-4 py-2", "font-medium");
  if (type === "link") out.push("underline underline-offset-4");
  if (["input", "textarea", "select"].includes(type)) out.push("w-full px-3 py-2 font-normal");
  if (type === "badge") out.push("inline-block px-2 py-0.5 text-sm");
  if (type === "alert") out.push("px-4 py-3");
  if (type === "image") out.push("aspect-video w-full object-cover");
  if (type === "avatar") out.push("inline-grid size-10 place-items-center text-sm font-medium");
  if (type === "divider") out.push("w-full");

  if (surface.bg !== inherited.bg || type === "page") out.push(`bg-[${surface.bg}]`);
  if (surface.fg !== inherited.fg || type === "page") out.push(`text-[${surface.fg}]`);

  const gap = style.gap ?? ([...containers, "row", "nav", "grid"].includes(type) ? "md" : undefined);
  if (gap && preset.space[gap]) out.push(`gap-[${preset.space[gap]}px]`);
  const pad = style.padding ?? (type === "card" ? "md" : type === "page" ? "lg" : undefined);
  if (pad && preset.space[pad]) out.push(`p-[${preset.space[pad]}px]`);
  if (style.align) out.push(`items-${style.align}`);
  else if (type === "row" || type === "nav") out.push("items-center");
  if (style.justify) out.push(JUSTIFY[style.justify]);
  if (style.textAlign) out.push(`text-${style.textAlign}`);
  if (style.width === "full") out.push("w-full");
  else if (type === "button") out.push("self-start");
  if (style.maxWidth && type !== "page") out.push(MAX_WIDTH[style.maxWidth], "w-full");

  const radius = style.radius
    ?? (type === "card" || type === "image" || type === "alert" ? preset.cardRadius
      : ["button", "input", "textarea", "select"].includes(type) ? (type === "textarea" && preset.controlRadius === "full" ? "md" : preset.controlRadius)
        : type === "badge" || type === "avatar" ? "full" : undefined);
  if (radius && preset.radius[radius]) out.push(`rounded-[${preset.radius[radius]}px]`);
  const bordered = style.border ?? (["card", "input", "textarea", "select"].includes(type) || (type === "button" && props.variant === "secondary"));
  if (bordered) out.push(`border border-[${preset.colors.border}]`);
  if (type === "divider") out.push(`border-[${preset.colors.border}]`);
  if (style.shadow && style.shadow !== "none") out.push(`shadow-${style.shadow}`);
  if (style.size && !["button", "heading"].includes(type)) out.push(TEXT_SIZE[style.size]);
  if (style.weight) out.push({ regular: "font-normal", medium: "font-medium", bold: "font-bold" }[style.weight]);
  return out.join(" ");
}

function handler(node: UINode, ctx: Ctx, event = "onClick"): string {
  const { action } = node;
  if (!action) return "";
  if (action.type === "toggle") {
    const state = ctx.toggles.get(action.target ?? "");
    return state ? ` ${event}={() => set${state}((shown) => !shown)}` : "";
  }
  if (action.type === "submit") return "";
  return ` ${event}={() => handleAction(${str(action.type)}, ${str(action.target || action.message || "")})}`;
}

function render(node: UINode, inherited: Surface, ctx: Ctx): string[] {
  const { props } = node;
  const surface = resolveColors(ctx.preset, node, inherited);
  const names = classes(node, surface, inherited, ctx);
  const cls = names ? ` className="${names}"` : "";
  const extend = (more: string) => ` className="${[more, names].filter(Boolean).join(" ")}"`;
  const label = props.label ? ` aria-label=${`{${str(props.label)}}`}` : "";
  const wrap = (tag: string, attrs: string, body: string[]) => (body.length ? [`<${tag}${attrs}>`, ...indent(body), `</${tag}>`] : [`<${tag}${attrs} />`]);
  const kids = () => (node.children ?? []).flatMap((item) => block(item, surface, ctx));
  const help = props.helpText ? [`<span className="text-sm font-normal">${child(props.helpText)}</span>`] : [];
  const field = (control: string[]) => wrap("label", ' className="flex flex-col gap-1.5 text-sm font-medium"', [`<span>${child(props.label ?? "")}</span>`, ...control, ...help]);
  const inputAttrs = `${props.placeholder ? ` placeholder={${str(props.placeholder)}}` : ""}${props.required ? " required" : ""}${props.value ? ` defaultValue={${str(props.value)}}` : ""}`;

  switch (node.type) {
    case "page": return wrap("main", cls, node.style.maxWidth
      ? wrap("div", ` className="mx-auto flex w-full flex-col gap-[${ctx.preset.space[node.style.gap ?? "md"]}px] ${MAX_WIDTH[node.style.maxWidth]}"`, kids())
      : kids());
    case "section": return wrap("section", label + cls, kids());
    case "nav": return wrap("nav", label + cls, kids());
    case "row": case "column": case "grid": case "card": return wrap("div", cls, kids());
    case "form": {
      const submit = [node, ...(node.children ?? [])].find((item) => item.action?.type === "submit")?.action;
      return wrap("form", `${label}${cls} onSubmit={(event) => { event.preventDefault(); handleAction("submit", ${str(submit?.message || props.label || node.id)}); }}`, kids());
    }
    case "heading": return [`<h${props.level ?? 2}${cls}>${child(props.text ?? "")}</h${props.level ?? 2}>`];
    case "text": return [`<p${cls}>${child(props.text ?? "")}</p>`];
    case "button": return [`<button type="${node.action?.type === "submit" ? "submit" : "button"}"${label}${cls}${handler(node, ctx)}>${child(props.text ?? "")}</button>`];
    case "link": return [`<a href="#"${cls}${handler(node, ctx)}>${child(props.text ?? "")}</a>`];
    case "input": return field([`<input type="${props.inputType ?? "text"}"${inputAttrs}${cls} />`]);
    case "textarea": return field([`<textarea rows={4}${inputAttrs}${cls} />`]);
    case "select": return field(wrap("select", `${props.required ? " required" : ""}${cls}`, (props.items ?? []).map((item) => `<option>${child(item)}</option>`)));
    case "checkbox": case "toggle":
      return wrap("label", extend("flex items-center gap-2"), [
        `<input type="checkbox"${node.type === "toggle" ? ' role="switch"' : ""}${props.checked ? " defaultChecked" : ""}${handler(node, ctx, "onChange")} />`,
        `<span>${child(props.label ?? "")}</span>`,
      ]);
    case "badge": return [`<span${cls}>${child(props.text ?? "")}</span>`];
    case "alert": return [`<div role="${props.tone === "danger" ? "alert" : "status"}"${cls}>${child(props.text ?? "")}</div>`];
    case "image": return [`<div role="img" aria-label={${str(props.alt ?? "")}}${extend(`bg-[${ctx.preset.colors.muted}]`)} />`];
    case "avatar": return [`<span role="img"${label}${cls}>${child(initials(props.label ?? ""))}</span>`];
    case "divider": return [`<hr${cls} />`];
    case "stat": return wrap("div", cls, [`<p className="text-sm">${child(props.label ?? "")}</p>`, `<p className="text-2xl font-semibold tabular-nums">${child(props.value ?? "")}</p>`, ...help.map((line) => line.replace(/span/g, "p"))]);
    case "progress": return wrap("label", extend("flex flex-col gap-1.5"), [`<span>${child(props.label ?? "")}</span>`, `<progress className="w-full" max={100} value={${props.percent ?? 0}} />`]);
    case "list": {
      const items = props.items ?? [];
      if (!items.length) return [`<p${cls}>${child(props.emptyText ?? "")}</p>`];
      return wrap("ul", `${label}${extend("list-disc pl-5")}`, items.map((item) => `<li>${child(item)}</li>`));
    }
    case "table": {
      const body = (props.rows ?? []).length
        ? (props.rows ?? []).flatMap((row) => wrap("tr", "", row.map((cell) => `<td className="px-3 py-2">${child(cell)}</td>`)))
        : [`<tr><td colSpan={${props.headers?.length || 1}} className="px-3 py-2">${child(props.emptyText ?? "")}</td></tr>`];
      return wrap("div", ' className="w-full overflow-x-auto"', wrap("table", `${label}${extend("w-full text-left")}`, [
        ...wrap("thead", "", wrap("tr", "", (props.headers ?? []).map((head) => `<th className="px-3 py-2 font-medium">${child(head)}</th>`))),
        ...wrap("tbody", "", body),
      ]));
    }
  }
}

/** Render one element, wrapped in its show/hide condition when something toggles it. */
function block(node: UINode, inherited: Surface, ctx: Ctx): string[] {
  const state = ctx.toggles.get(node.id);
  const lines = render(node, inherited, ctx);
  if (state) return [`{${state.charAt(0).toLowerCase()}${state.slice(1)} && (`, ...indent(lines), ")}"];
  return node.hidden ? [] : lines;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0].toUpperCase()).join("");

const pascal = (text: string) => text.replace(/[^a-zA-Z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join("");

export function buildJsx(doc: UIDoc): string {
  const toggles = new Map<string, string>();
  const hiddenById = new Map<string, boolean>();
  walk(doc.root, (node) => hiddenById.set(node.id, Boolean(node.hidden)));
  let usesActions = false;
  walk(doc.root, (node) => {
    const target = node.action?.target;
    if (node.action?.type === "toggle" && target && hiddenById.has(target) && target !== doc.root.id) toggles.set(target, `Show${pascal(target)}`);
    if (node.type === "form" || (node.action && ["navigate", "notify"].includes(node.action.type))) usesActions = true;
  });
  const ctx: Ctx = { preset: PRESETS[doc.preset], toggles };
  const name = pascal(doc.title).replace(/^\d+/, "") || "Screen";
  const states = [...toggles].map(([id, state]) => `const [${state[0].toLowerCase()}${state.slice(1)}, set${state}] = useState(${!hiddenById.get(id)});`);

  return [
    ...(states.length ? ['import { useState } from "react";', ""] : []),
    ...(usesActions ? ["// Replace this with your own navigation, requests and notifications.", "function handleAction(type: string, detail: string) {", "  console.log(type, detail);", "}", ""] : []),
    `export default function ${name}() {`,
    ...indent([...states, ...(states.length ? [""] : []), "return (", ...indent(render(doc.root, pageSurface(ctx.preset), ctx)), ");"]),
    "}",
    "",
  ].join("\n");
}
