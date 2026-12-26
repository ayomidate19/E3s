"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { initials } from "@/lib/jsx";
import type { UIDoc, UINode } from "@/lib/schema";
import { PRESETS, pageSurface, resolveColors, type Preset, type Surface } from "@/lib/tokens";

export type DataState = "default" | "empty" | "error";

type Ctx = {
  preset: Preset;
  selecting: boolean;
  selectedId: string | null;
  dataState: DataState;
  visibility: Record<string, boolean>;
  onAction: (node: UINode) => void;
};

const FLEX = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch", between: "space-between" } as const;
const MAX_WIDTH = { sm: 440, md: 720, lg: 1040, full: undefined } as const;
const STACKS = ["page", "section", "column", "card", "form"];

function styleFor(node: UINode, surface: Surface, inherited: Surface, preset: Preset): CSSProperties {
  const { style, type, props } = node;
  const control = ["input", "textarea", "select"].includes(type);
  const css: CSSProperties = {};
  if (surface.bg !== inherited.bg || type === "page") css.background = surface.bg;
  if (surface.fg !== inherited.fg || type === "page") css.color = surface.fg;

  const isLayout = STACKS.includes(type) || ["row", "nav", "grid"].includes(type);
  if (isLayout) css.gap = preset.space[style.gap ?? "md"];
  const padding = style.padding ?? (type === "card" ? "md" : type === "page" ? "lg" : undefined);
  if (padding) css.padding = preset.space[padding];
  if (style.align) css.alignItems = FLEX[style.align];
  if (style.justify) css.justifyContent = FLEX[style.justify];
  if (style.textAlign) css.textAlign = style.textAlign;
  if (style.width === "full") css.width = "100%";
  else if (type === "button") css.alignSelf = "flex-start";
  if (style.maxWidth && type !== "page") Object.assign(css, { maxWidth: MAX_WIDTH[style.maxWidth], width: "100%" });

  const radius = style.radius
    ?? (["card", "image", "alert"].includes(type) ? preset.cardRadius
      : type === "textarea" && preset.controlRadius === "full" ? "md"
        : type === "button" || control ? preset.controlRadius
          : type === "badge" || type === "avatar" ? "full" : undefined);
  if (radius) css.borderRadius = preset.radius[radius];
  if (style.border ?? (type === "card" || control || (type === "button" && props.variant === "secondary"))) css.border = `1px solid ${preset.colors.border}`;
  if (style.shadow === "sm") css.boxShadow = "0 1px 3px rgb(0 0 0 / 0.14)";
  if (style.shadow === "md") css.boxShadow = "0 6px 20px rgb(0 0 0 / 0.16)";

  if (type === "heading") {
    css.fontFamily = preset.headingFont;
    css.fontWeight = preset.headingWeight;
    css.fontSize = { 1: 30, 2: 20, 3: 17 }[props.level ?? 2];
    if (style.size) css.fontSize = { sm: 16, md: 22, lg: 38 }[style.size];
  } else if (style.size) css.fontSize = { sm: 14, md: 16, lg: 18 }[style.size];
  if (type === "button") css.padding = padding ? preset.space[padding] : { sm: "6px 12px", md: "9px 16px", lg: "13px 24px" }[style.size ?? "md"];
  if (style.weight) css.fontWeight = { regular: 400, medium: 500, bold: 700 }[style.weight];
  return css;
}

function Message({ text, tone, ctx }: { text: string; tone: "muted" | "danger"; ctx: Ctx }) {
  const { colors } = ctx.preset;
  return <p className="pv-message" role={tone === "danger" ? "alert" : undefined} style={{ background: colors.muted, color: tone === "danger" ? colors.danger : colors.text }}>{text}</p>;
}

function Node({ node, inherited, ctx }: { node: UINode; inherited: Surface; ctx: Ctx }) {
  const { props, type } = node;
  const visible = ctx.visibility[node.id] ?? !node.hidden;
  // Hidden elements stay reachable while selecting, so they can still be edited.
  if (!visible && !ctx.selecting) return null;

  const surface = resolveColors(ctx.preset, node, inherited);
  const css = styleFor(node, surface, inherited, ctx.preset);
  const base = {
    "data-node-id": node.id,
    "data-selected": ctx.selectedId === node.id || undefined,
    "data-concealed": !visible || undefined,
  };
  const act = node.action ? () => ctx.onAction(node) : undefined;
  const kids = node.children?.map((item) => <Node key={item.id} node={item} inherited={surface} ctx={ctx} />);
  const placeholderKids = kids?.length ? kids : <span className="pv-hint">Empty {type}</span>;
  const stateMessage =
    ctx.dataState === "empty" || (type === "list" && !props.items?.length) || (type === "table" && !props.rows?.length)
      ? <Message ctx={ctx} tone="muted" text={props.emptyText || "No empty state is defined."} />
      : null;
  const errorMessage = ctx.dataState === "error" ? <Message ctx={ctx} tone="danger" text={props.errorText || "No error state is defined."} /> : null;
  const field = (control: ReactNode) => (
    <label {...base} className="pv-field">
      <span>{props.label}{props.required && <span aria-hidden="true"> *</span>}</span>
      {control}
      {props.helpText && <small>{props.helpText}</small>}
    </label>
  );

  switch (type) {
    case "page": {
      const width = node.style.maxWidth ? MAX_WIDTH[node.style.maxWidth] : undefined;
      return (
        <main {...base} className="pv-page" style={{ ...css, fontFamily: ctx.preset.bodyFont }}>
          {width ? <div className="pv-stack" style={{ gap: css.gap, alignItems: css.alignItems, maxWidth: width, width: "100%", margin: "0 auto" }}>{placeholderKids}</div> : placeholderKids}
        </main>
      );
    }
    case "section": return <section {...base} aria-label={props.label} className="pv-stack" style={css}>{placeholderKids}</section>;
    case "column": case "card": return <div {...base} className="pv-stack" style={css}>{placeholderKids}</div>;
    case "row": return <div {...base} className="pv-row" style={css}>{placeholderKids}</div>;
    case "nav": return <nav {...base} aria-label={props.label} className="pv-row" style={css}>{placeholderKids}</nav>;
    case "grid": return <div {...base} className="pv-grid" style={{ ...css, "--cols": props.columns ?? 2 } as CSSProperties}>{placeholderKids}</div>;
    case "form": {
      const submit = node.action ? node : node.children?.find((item) => item.action?.type === "submit") ?? node;
      return (
        <form {...base} aria-label={props.label} className="pv-stack" style={css} onSubmit={(event) => { event.preventDefault(); ctx.onAction(submit); }}>
          {errorMessage}{placeholderKids}
        </form>
      );
    }
    case "heading": {
      const Tag = `h${props.level ?? 2}` as "h1" | "h2" | "h3";
      return <Tag {...base} style={css}>{props.text}</Tag>;
    }
    case "text": return <p {...base} style={css}>{props.text}</p>;
    case "button":
      return (
        <button {...base} type={node.action?.type === "submit" ? "submit" : "button"} className="pv-button" aria-label={props.label} style={css}
          onClick={node.action?.type === "submit" ? undefined : act}>
          {props.text || (ctx.selecting ? "Unlabelled" : "")}
        </button>
      );
    case "link": return <a {...base} href="#" style={css} onClick={(event) => { event.preventDefault(); act?.(); }}>{props.text}</a>;
    case "input": return field(<input key={props.value} className="pv-control" type={props.inputType ?? "text"} placeholder={props.placeholder} required={props.required} defaultValue={props.value} style={css} />);
    case "textarea": return field(<textarea key={props.value} className="pv-control" rows={3} placeholder={props.placeholder} required={props.required} defaultValue={props.value} style={css} />);
    case "select": return field(<select className="pv-control" required={props.required} style={css}>{props.items?.map((item, i) => <option key={i}>{item}</option>)}</select>);
    case "checkbox": case "toggle":
      return (
        <label {...base} className="pv-check" style={css}>
          <input key={String(props.checked)} type="checkbox" role={type === "toggle" ? "switch" : undefined} className={type === "toggle" ? "pv-switch" : undefined}
            defaultChecked={props.checked} onChange={act} style={{ accentColor: ctx.preset.colors.primary, "--on": ctx.preset.colors.primary, "--knob": ctx.preset.colors.onPrimary, "--off": ctx.preset.colors.textMuted } as CSSProperties} />
          <span>{props.label || (ctx.selecting ? "Unlabelled" : "")}</span>
        </label>
      );
    case "badge": return <span {...base} className="pv-badge" style={css}>{props.text}</span>;
    case "alert": return <div {...base} role={props.tone === "danger" ? "alert" : "status"} className="pv-alert" style={css}>{props.text}</div>;
    case "image":
      return (
        <div {...base} role="img" aria-label={props.alt} className="pv-image" style={{ ...css, background: css.background ?? ctx.preset.colors.muted, color: ctx.preset.colors.text }}>
          <span aria-hidden="true">{props.alt || "Image without alt text"}</span>
        </div>
      );
    case "avatar": return <span {...base} role="img" aria-label={props.label} className="pv-avatar" style={css}>{initials(props.label ?? "") || "?"}</span>;
    case "divider": return <hr {...base} style={{ ...css, border: 0, borderTop: `1px solid ${ctx.preset.colors.border}`, width: "100%" }} />;
    case "stat":
      return (
        <div {...base} style={css}>
          <p className="pv-stat-label">{props.label}</p>
          <p className="pv-stat-value">{props.value}</p>
          {props.helpText && <small>{props.helpText}</small>}
        </div>
      );
    case "progress":
      return (
        <label {...base} className="pv-field" style={css}>
          <span>{props.label}</span>
          <progress max={100} value={props.percent} style={{ accentColor: ctx.preset.colors.primary }} />
        </label>
      );
    case "list":
      return (
        <div {...base} style={css}>
          {errorMessage ?? stateMessage ?? <ul className="pv-list" aria-label={props.label}>{props.items?.map((item, i) => <li key={i}>{item}</li>)}</ul>}
        </div>
      );
    case "table":
      return (
        <div {...base} className="pv-table" style={css}>
          {errorMessage ?? stateMessage ?? (
            <table aria-label={props.label}>
              <thead><tr>{props.headers?.map((head, i) => <th key={i} scope="col">{head}</th>)}</tr></thead>
              <tbody>{props.rows?.map((row, i) => <tr key={i} style={{ borderTop: `1px solid ${ctx.preset.colors.border}` }}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
            </table>
          )}
        </div>
      );
  }
}

export function Preview({ doc, selecting, selectedId, onSelect, device, dataState }: {
  doc: UIDoc;
  selecting: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  device: "desktop" | "mobile";
  dataState: DataState;
}) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState("");
  const preset = PRESETS[doc.preset];

  const onAction = (node: UINode) => {
    const { action } = node;
    if (action?.type === "toggle") {
      const target = action.target ?? "";
      const element = document.querySelector(`[data-preview] [data-node-id="${CSS.escape(target)}"]`);
      setVisibility((state) => ({ ...state, [target]: !element }));
      setNotice("");
    } else if (action?.type === "navigate") setNotice(`Would open ${action.target || "another screen"}`);
    else if (action?.type === "notify") setNotice(action.message || "Done");
    else setNotice(action?.message ? `Form submitted: ${action.message}` : "Form submitted. Nothing was sent.");
  };

  return (
    <div className="pv-frame" data-device={device}>
      <div
        data-preview
        className="pv-root"
        data-selecting={selecting || undefined}
        onClickCapture={selecting ? (event) => {
          event.preventDefault();
          event.stopPropagation();
          const id = (event.target as Element).closest("[data-node-id]")?.getAttribute("data-node-id");
          if (id) onSelect(id);
        } : undefined}
        onSubmitCapture={selecting ? (event) => { event.preventDefault(); event.stopPropagation(); } : undefined}
      >
        <Node node={doc.root} inherited={pageSurface(preset)} ctx={{ preset, selecting, selectedId, dataState, visibility, onAction }} />
      </div>
      <div className="pv-notice" role="status" data-show={Boolean(notice) && !selecting}>
        <span>{notice}</span>
        {notice && !selecting && <button type="button" onClick={() => setNotice("")}>Dismiss</button>}
      </div>
    </div>
  );
}
