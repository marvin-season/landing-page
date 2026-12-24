import type {
  NormalizedFigmaNode,
  PrototypeSnapshot,
  VariantContractEntry,
  VariantContractsManifest,
} from "./pull-figma-ds";

export function resolvePresetColorVar(
  rawColor: string,
  presetPalette: Record<string, string>,
  preferredOrder?: string[],
): string | null {
  const target = rawColor.trim().toLowerCase();
  const keys = preferredOrder
    ? [
        ...preferredOrder.filter((k) => k in presetPalette),
        ...Object.keys(presetPalette).filter(
          (k) => !preferredOrder.includes(k),
        ),
      ]
    : Object.keys(presetPalette);
  for (const name of keys) {
    if (name.startsWith("ds-") || name === "radius") continue;
    if (presetPalette[name]?.trim().toLowerCase() === target) {
      return `var(--${name})`;
    }
  }
  return null;
}

function requirePresetColorVar(
  label: string,
  rawColor: string,
  presetPalette: Record<string, string> | undefined,
  preferredOrder: string[],
): string {
  if (!presetPalette || Object.keys(presetPalette).length === 0) {
    return rawColor;
  }
  const mapped = resolvePresetColorVar(rawColor, presetPalette, preferredOrder);
  if (mapped) return mapped;
  throw new Error(
    `[figma:pull] ${label} "${rawColor}" is not in the preset Colors palette. Bind it to one of the preset Colors Variables in Figma.`,
  );
}

export function extractButtonTokensFromSpec(
  buttonSpec: NormalizedFigmaNode,
  presetPalette?: Record<string, string>,
): Record<string, string> {
  const variants =
    buttonSpec.type === "COMPONENT_SET"
      ? (buttonSpec.children ?? [])
      : [buttonSpec];
  const tokens: Record<string, string> = {};

  const parseVariantProps = (name: string): Record<string, string> => {
    const props: Record<string, string> = {};
    for (const part of name.split(",")) {
      const [rawKey, rawVal] = part.split("=").map((s) => s.trim());
      if (rawKey && rawVal) {
        props[rawKey.toLowerCase()] = rawVal.toLowerCase();
      }
    }
    return props;
  };

  const findCombo = (variantKey: string, sizeKey?: string) =>
    variants.find((child) => {
      const props = parseVariantProps(child.name);
      const vMatch =
        props.variant === variantKey ||
        props["property 1"] === variantKey ||
        child.name.trim().toLowerCase() === variantKey;
      if (!vMatch) return false;
      if (!sizeKey) return true;
      return props.size === sizeKey;
    });

  const getFirstTextColor = (node: NormalizedFigmaNode): string | undefined => {
    for (const child of node.children ?? []) {
      if (child.type === "TEXT") {
        const fills = child.style?.fills as string[] | undefined;
        if (fills?.[0]) return fills[0];
      }
      const nested = getFirstTextColor(child);
      if (nested) return nested;
    }
    return undefined;
  };

  const getFirstTextSize = (node: NormalizedFigmaNode): number | undefined => {
    for (const child of node.children ?? []) {
      if (child.type === "TEXT") {
        const fontSize = child.typography?.fontSize;
        if (typeof fontSize === "number") return Math.round(fontSize);
      }
      const nested = getFirstTextSize(child);
      if (nested !== undefined) return nested;
    }
    return undefined;
  };

  const defaultVariant =
    findCombo("default", "md") ?? findCombo("default") ?? variants[0];
  if (defaultVariant) {
    const fills = defaultVariant.style?.fills as string[] | undefined;
    if (fills?.[0]) {
      tokens["ds-button-bg"] = requirePresetColorVar(
        "Button default fill",
        fills[0],
        presetPalette,
        [
          "primary",
          "destructive",
          "secondary",
          "accent",
          "card",
          "background",
          "muted",
        ],
      );
    }
    const textColor = getFirstTextColor(defaultVariant);
    if (textColor) {
      tokens["ds-button-fg"] = requirePresetColorVar(
        "Button default text color",
        textColor,
        presetPalette,
        [
          "primary-foreground",
          "foreground",
          "secondary-foreground",
          "accent-foreground",
          "muted-foreground",
        ],
      );
    }
    const radius = defaultVariant.style?.radius as number | undefined;
    if (typeof radius === "number") {
      tokens["ds-button-radius"] = `${radius}px`;
    }
    if (typeof defaultVariant.size?.height === "number") {
      tokens["ds-button-height"] =
        `${Math.round(defaultVariant.size.height)}px`;
    }
    const pl = defaultVariant.layout?.pl;
    if (typeof pl === "number") {
      tokens["ds-button-px"] = `${Math.round(pl)}px`;
    }
    const fontSize = getFirstTextSize(defaultVariant);
    if (fontSize !== undefined) {
      tokens["ds-button-font-size"] = `${fontSize}px`;
    }
  }

  const baseH =
    typeof defaultVariant?.size?.height === "number"
      ? Math.round(defaultVariant.size.height)
      : undefined;
  const basePx =
    typeof defaultVariant?.layout?.pl === "number"
      ? Math.round(defaultVariant.layout.pl)
      : undefined;
  const baseFs = defaultVariant ? getFirstTextSize(defaultVariant) : undefined;

  const smVariant = findCombo("default", "sm");
  if (smVariant) {
    if (typeof smVariant.size?.height === "number") {
      tokens["ds-button-h-sm"] = `${Math.round(smVariant.size.height)}px`;
    }
    if (typeof smVariant.layout?.pl === "number") {
      tokens["ds-button-px-sm"] = `${Math.round(smVariant.layout.pl)}px`;
    }
    const fs = getFirstTextSize(smVariant);
    if (fs !== undefined) tokens["ds-button-text-sm"] = `${fs}px`;
  } else {
    if (baseH !== undefined)
      tokens["ds-button-h-sm"] = `${Math.max(24, baseH - 6)}px`;
    if (basePx !== undefined)
      tokens["ds-button-px-sm"] = `${Math.max(8, basePx - 8)}px`;
    if (baseFs !== undefined)
      tokens["ds-button-text-sm"] = `${Math.max(11, baseFs - 2)}px`;
  }

  const lgVariant = findCombo("default", "lg");
  if (lgVariant) {
    if (typeof lgVariant.size?.height === "number") {
      tokens["ds-button-h-lg"] = `${Math.round(lgVariant.size.height)}px`;
    }
    if (typeof lgVariant.layout?.pl === "number") {
      tokens["ds-button-px-lg"] = `${Math.round(lgVariant.layout.pl)}px`;
    }
    const fs = getFirstTextSize(lgVariant);
    if (fs !== undefined) tokens["ds-button-text-lg"] = `${fs}px`;
  } else {
    if (baseH !== undefined) tokens["ds-button-h-lg"] = `${baseH + 6}px`;
    if (basePx !== undefined) tokens["ds-button-px-lg"] = `${basePx + 8}px`;
    if (baseFs !== undefined) tokens["ds-button-text-lg"] = `${baseFs + 2}px`;
  }

  const iconVariant = findCombo("default", "icon");
  if (iconVariant && typeof iconVariant.size?.height === "number") {
    tokens["ds-button-h-icon"] = `${Math.round(iconVariant.size.height)}px`;
  } else if (baseH !== undefined) {
    tokens["ds-button-h-icon"] = `${baseH + 2}px`;
  }

  return tokens;
}

export function extractVariantContractsFromSnapshots(
  snapshots: PrototypeSnapshot[],
  source: string,
): VariantContractsManifest {
  const components: Record<string, VariantContractEntry> = {};

  for (const snap of snapshots) {
    if (snap.spec.type !== "COMPONENT_SET") continue;
    const axes: Record<string, string[]> = {};
    const defs = snap.spec.componentProperties as
      | Record<string, { type?: string; variantOptions?: string[] }>
      | undefined;

    if (defs) {
      for (const [propName, def] of Object.entries(defs)) {
        if (def?.type === "VARIANT" && Array.isArray(def.variantOptions)) {
          axes[propName.trim().toLowerCase()] = def.variantOptions.map((v) =>
            v.trim(),
          );
        }
      }
    }

    if (Object.keys(axes).length === 0) {
      for (const child of snap.spec.children ?? []) {
        for (const part of child.name.split(",")) {
          const [rawKey, rawVal] = part.split("=").map((s) => s.trim());
          if (!rawKey || !rawVal) continue;
          const axisKey = rawKey.toLowerCase();
          axes[axisKey] ??= [];
          if (!axes[axisKey].includes(rawVal)) {
            axes[axisKey].push(rawVal);
          }
        }
      }
    }

    if (Object.keys(axes).length === 0) continue;
    const key = snap.matchedComponent ?? snap.name.replace(/^DS\//i, "").trim();
    components[key] = {
      nodeId: snap.nodeId,
      sourceFile: snap.sourceFile,
      variantCount: snap.spec.children?.length ?? 0,
      axes,
    };
  }

  return {
    source,
    syncedAt: new Date().toISOString(),
    components,
  };
}

export function extractComponentTokensFromSpec(
  slug: string,
  spec: NormalizedFigmaNode,
  presetPalette?: Record<string, string>,
): Record<string, string> {
  if (slug === "button") {
    return extractButtonTokensFromSpec(spec, presetPalette);
  }

  const variants =
    spec.type === "COMPONENT_SET" ? (spec.children ?? []) : [spec];
  const findVariant = (keyword: string) =>
    variants.find((child) => {
      const lower = child.name.toLowerCase();
      return (
        lower === keyword ||
        lower.endsWith(`=${keyword}`) ||
        lower.includes(`=${keyword},`)
      );
    });
  const tokens: Record<string, string> = {};

  // Surface/border colors follow semantic light/dark tokens (--card, --border, --input, --muted).
  // Single-mode component prototypes only drive mode-invariant radii, geometry, and preset color aliases.
  const radiusTokenBySlug: Record<string, string> = {
    input: "ds-input-radius",
    select: "ds-select-radius",
    card: "ds-card-radius",
    textarea: "ds-textarea-radius",
    alert: "ds-alert-radius",
    dialog: "ds-dialog-radius",
    tag: "ds-tag-radius",
    tooltip: "ds-tooltip-radius",
    sheet: "ds-sheet-radius",
    "dropdown-menu": "ds-dropdown-radius",
    "hover-card": "ds-hover-card-radius",
    toaster: "ds-toaster-radius",
    collapsible: "ds-collapsible-radius",
    pagination: "ds-pagination-radius",
    tabs: "ds-tabs-radius",
    "radio-group": "ds-radio-radius",
  };

  if (slug in radiusTokenBySlug) {
    const base =
      findVariant("default") ??
      findVariant("subtle") ??
      findVariant("normal") ??
      variants[0];
    const radius = base?.style?.radius as number | undefined;
    if (typeof radius === "number") {
      tokens[radiusTokenBySlug[slug]] = `${radius}px`;
    }
    if (slug === "input" || slug === "select") {
      if (typeof base?.size?.height === "number") {
        tokens[`ds-${slug}-height`] = `${Math.round(base.size.height)}px`;
      }
      const pl = base?.layout?.pl;
      if (typeof pl === "number") {
        tokens[`ds-${slug}-px`] = `${Math.round(pl)}px`;
      }
    }
    if (slug === "card") {
      const pt = base?.layout?.pt;
      if (typeof pt === "number") {
        tokens["ds-card-padding"] = `${Math.round(pt)}px`;
      }
    }
  } else if (slug === "switch") {
    const onVariant = findVariant("on") ?? variants[0];
    const onFill = (onVariant?.style?.fills as string[] | undefined)?.[0];
    if (onFill) {
      tokens["ds-switch-on-bg"] = requirePresetColorVar(
        "Switch active fill",
        onFill,
        presetPalette,
        ["primary", "accent", "destructive"],
      );
    }
  } else if (slug === "progress") {
    const base = variants[0];
    const indicator = base?.children?.[0];
    const trackFill = (base?.style?.fills as string[] | undefined)?.[0];
    const barFill = (indicator?.style?.fills as string[] | undefined)?.[0];
    if (trackFill) {
      tokens["ds-progress-track"] = requirePresetColorVar(
        "Progress track fill",
        trackFill,
        presetPalette,
        ["muted", "secondary", "accent", "border"],
      );
    }
    if (barFill) {
      tokens["ds-progress-bar"] = requirePresetColorVar(
        "Progress bar fill",
        barFill,
        presetPalette,
        ["primary", "destructive", "accent-foreground"],
      );
    }
  }

  return tokens;
}
