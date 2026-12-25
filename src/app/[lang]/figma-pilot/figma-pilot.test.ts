import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buttonVariants } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import {
  auditComponentTokensPresetOnly,
  auditDesignSystemColors,
  auditDesignSystemVariants,
  auditViewSource,
} from "../../../../scripts/check-figma-pilot";
import {
  buildSnapshotsFromMasterFrame,
  type ComponentMapFile,
  diffSnapshots,
  extractVariantContractsFromSnapshots,
  type FigmaRawNode,
  parseFigmaFrameUrl,
  type SyncManifest,
} from "../../../../scripts/pull-figma-ds";
import {
  collectIconNodesFromArea,
  compileIconsModule,
  sanitizeFigmaSvg,
} from "../../../../scripts/sync-figma-icons";
import {
  compileFigmaTokensCss,
  type FigmaTokensSchema,
  resolveTokenValue,
} from "../../../../scripts/sync-figma-tokens";
import { loadDesignSystemCatalog } from "./_services/catalog-service";

describe("Figma token sync compiler", () => {
  const sampleSchema: FigmaTokensSchema = {
    meta: {
      source: "test",
      version: "1.0.0",
      scopeSelector: '[data-figma-tokens="synced"]',
    },
    primitives: {
      brand: {
        500: "#2f54eb",
      },
      white: "#ffffff",
      black: "#11100e",
    },
    semantic: {
      light: {
        primary: "{primitives.brand.500}",
        background: "{primitives.white}",
      },
      dark: {
        primary: "{primitives.brand.500}",
        background: "{primitives.black}",
      },
    },
  };

  it("resolves token aliases into scoped light and dark CSS blocks", () => {
    const css = compileFigmaTokensCss(sampleSchema);
    assert.match(css, /\[data-figma-tokens="synced"\] \{/);
    assert.match(css, /--primary: #2f54eb;/);
    assert.match(css, /--background: #ffffff;/);
    assert.match(
      css,
      /\.dark \[data-figma-tokens="synced"\],\n\[data-figma-tokens="synced"\]\.dark \{/,
    );
    assert.match(css, /--background: #11100e;/);
  });

  it("throws on missing token references", () => {
    assert.throws(
      () => resolveTokenValue("{primitives.brand.999}", sampleSchema),
      /Unresolved Figma token reference/,
    );
  });
});

describe("Figma pilot UI boundary gate", () => {
  it("flags logic imports, fetch calls, hardcoded colors, arbitrary px, and raw controls", () => {
    const badSource = [
      'import { useIterationBoard } from "../_hooks/use-iteration-board";',
      'import { useRouter } from "next/navigation";',
      'import { Search } from "lucide-react";',
      'const res = fetch("/api/tasks");',
      'const el = <button className="bg-[#ff0000] p-[13px]">Save</button>;',
    ].join("\n");

    const violations = auditViewSource("bad-view.tsx", badSource);
    const rules = new Set(violations.map((item) => item.rule));

    assert.ok(rules.has("no-logic-import"));
    assert.ok(rules.has("no-direct-fetch"));
    assert.ok(rules.has("no-hardcoded-color"));
    assert.ok(rules.has("no-arbitrary-px"));
    assert.ok(rules.has("use-design-system-controls"));
    assert.ok(violations.some((item) => item.message.includes("<DsIcon />")));
  });

  it("passes clean design-system presentational views", () => {
    const cleanSource = [
      'import { Button, Card } from "@landing-page/design-system";',
      'import type { IterationTask } from "../_types";',
      "export function CleanView({ task }: { task: IterationTask }) {",
      '  return <Card className="bg-card text-foreground p-6"><Button variant="default">{task.title}</Button></Card>;',
      "}",
    ].join("\n");

    assert.deepEqual(auditViewSource("clean-view.tsx", cleanSource), []);
  });

  it("blocks uncontrolled DS variants not defined in Figma prototype contract", () => {
    const contract = {
      nodeId: "2005:21",
      sourceFile: "packages/design-system/src/button.tsx",
      variantCount: 4,
      axes: {
        variant: ["default", "outline"],
        size: ["sm", "md"],
      },
    };

    const alignedCode = `
      const buttonVariants = cva("base", {
        variants: {
          variant: { default: "a", outline: "b" },
          size: { sm: "h-8", md: "h-10" },
        },
      });
    `;
    assert.deepEqual(
      auditDesignSystemVariants(
        "Button",
        "packages/design-system/src/button.tsx",
        alignedCode,
        contract,
      ),
      [],
    );

    const driftedCode = `
      const buttonVariants = cva("base", {
        variants: {
          variant: { default: "a", outline: "b", neon: "bg-pink-500" },
          size: { sm: "h-8", md: "h-10", xl: "h-14" },
        },
      });
    `;
    const violations = auditDesignSystemVariants(
      "Button",
      "packages/design-system/src/button.tsx",
      driftedCode,
      contract,
    );
    assert.equal(violations.length, 2);
    assert.ok(violations.every((v) => v.rule === "figma-variant-contract"));
    assert.ok(violations.some((v) => v.message.includes('"neon"')));
    assert.ok(violations.some((v) => v.message.includes('"xl"')));
  });

  it("enforces component color tokens only reference preset semantic color variables", () => {
    const validSchema: FigmaTokensSchema = {
      meta: { source: "test", version: "1.0.0", scopeSelector: ":root" },
      semantic: {
        light: { primary: "#1d39c4", "ds-button-bg": "var(--primary)" },
        dark: { primary: "#2f54eb", "ds-button-bg": "var(--primary)" },
      },
    };
    assert.deepEqual(auditComponentTokensPresetOnly(validSchema), []);

    const invalidSchema: FigmaTokensSchema = {
      meta: { source: "test", version: "1.0.0", scopeSelector: ":root" },
      semantic: {
        light: { primary: "#1d39c4", "ds-button-bg": "#ff383c" },
        dark: { primary: "#2f54eb", "ds-button-bg": "var(--unknown-color)" },
      },
    };
    const violations = auditComponentTokensPresetOnly(invalidSchema);
    assert.equal(violations.length, 2);
    assert.ok(violations.every((v) => v.rule === "figma-preset-color-only"));

    const dsColorViolations = auditDesignSystemColors(
      "packages/design-system/src/tag.tsx",
      'const bad = { bg: "#e8f5e9", text: "rgb(0,0,0)" };',
    );
    assert.equal(dsColorViolations.length, 1);
    assert.equal(dsColorViolations[0]?.rule, "no-ds-hardcoded-color");
  });

  it("merges custom ds-* spacing, radius, and font-size tokens without stripping foreground colors", () => {
    const defaultMd = cn(buttonVariants({ variant: "default", size: "md" }));
    assert.match(defaultMd, /\btext-ds-button-fg\b/);
    assert.match(defaultMd, /\btext-ds-button\b/);
    assert.doesNotMatch(defaultMd, /\btext-sm\b/);

    const overriddenBtn = cn(
      buttonVariants({ variant: "outline", size: "md" }),
      "h-auto flex-col gap-2 rounded-xl px-3 py-4",
    );
    assert.match(overriddenBtn, /\btext-ds-button-outline-fg\b/);
    assert.match(overriddenBtn, /\bh-auto\b/);
    assert.match(overriddenBtn, /\brounded-xl\b/);
    assert.match(overriddenBtn, /\bpx-3\b/);
    assert.doesNotMatch(overriddenBtn, /\bh-ds-button-h\b/);
    assert.doesNotMatch(overriddenBtn, /\bpx-ds-button-px\b/);
    assert.doesNotMatch(overriddenBtn, /\brounded-ds-button\b/);

    assert.equal(
      cn("h-ds-input-h px-ds-input-px rounded-ds-input", "h-8 rounded-lg"),
      "px-ds-input-px h-8 rounded-lg",
    );
    assert.equal(
      cn("p-ds-card-p rounded-ds-card", "p-4"),
      "rounded-ds-card p-4",
    );
  });
});

describe("Design system catalog loader", () => {
  it("loads live tokens, icons, and full 18/18 Figma-synced atomic component overview", () => {
    const catalog = loadDesignSystemCatalog();
    assert.ok(catalog.lightTokens.length > 0);
    assert.ok(catalog.darkTokens.length > 0);
    assert.ok(catalog.icons.length >= 8);
    assert.equal(catalog.components.length, 18);
    assert.equal(
      catalog.components.filter((item) => item.syncedFromFigma).length,
      18,
    );
    assert.equal(catalog.blocks.length, 4);
  });
});

describe("Single-frame Figma prototype pull and diff", () => {
  const componentMap: ComponentMapFile = {
    version: "1.1.0",
    package: "@landing-page/design-system",
    components: [
      {
        figmaName: "DS/Button",
        aliases: ["Button", "button"],
        exportName: "Button",
        sourceFile: "packages/design-system/src/button.tsx",
        importPath: "@landing-page/design-system",
      },
      {
        figmaName: "DS/Input",
        aliases: ["Input", "input"],
        exportName: "Input",
        sourceFile: "packages/design-system/src/input.tsx",
        importPath: "@landing-page/design-system",
      },
    ],
  };

  function makeMasterFrame(options: {
    buttonX: number;
    buttonRadius: number;
  }): FigmaRawNode {
    return {
      id: "1:2",
      name: "设计原型组件",
      type: "FRAME",
      children: [
        {
          id: "1:10",
          name: "Button",
          type: "COMPONENT_SET",
          absoluteBoundingBox: {
            x: options.buttonX,
            y: 40,
            width: 120,
            height: 40,
          },
          cornerRadius: options.buttonRadius,
          fills: [{ type: "SOLID", color: { r: 0.114, g: 0.224, b: 0.769 } }],
          componentPropertyDefinitions: {
            Variant: {
              type: "VARIANT",
              defaultValue: "default",
              variantOptions: ["default", "outline"],
            },
          },
        },
        {
          id: "1:20",
          name: "input",
          type: "COMPONENT",
          absoluteBoundingBox: { x: 20, y: 110, width: 260, height: 36 },
          cornerRadius: 6,
        },
        {
          id: "1:30",
          name: "Tokens",
          type: "FRAME",
          children: [
            {
              id: "1:31",
              name: "light/primary",
              type: "RECTANGLE",
              fills: [
                { type: "SOLID", color: { r: 0.114, g: 0.224, b: 0.769 } },
              ],
            },
          ],
        },
      ],
    };
  }

  it("parses Figma prototype frame URLs into fileKey and colon nodeId", () => {
    const parsed = parseFigmaFrameUrl(
      "https://www.figma.com/design/abcXYZ123/Pilot-DS?node-id=104-28&t=foo",
    );
    assert.deepEqual(parsed, { fileKey: "abcXYZ123", nodeId: "104:28" });
  });

  it("splits child areas, matches DS source files, ignores canvas x/y moves, and flags real style edits", () => {
    const initial = buildSnapshotsFromMasterFrame(
      makeMasterFrame({ buttonX: 20, buttonRadius: 9999 }),
      componentMap,
    );

    assert.equal(initial.snapshots.length, 3);
    assert.equal(
      initial.snapshots.find((item) => item.slug === "button")?.sourceFile,
      "packages/design-system/src/button.tsx",
    );
    assert.equal(
      initial.snapshots.find((item) => item.slug === "input")?.sourceFile,
      "packages/design-system/src/input.tsx",
    );
    assert.equal(initial.extractedTokens?.light.primary, "#1d39c4");

    const manifestAfterFirstPull: SyncManifest = {
      fileKey: "abcXYZ123",
      prototypeFrameId: "1:2",
      prototypeFrameName: "设计原型组件",
      syncedAt: "2026-12-24T00:00:00.000Z",
      items: diffSnapshots(
        initial.snapshots,
        null,
        "packages/design-system/figma/snapshots",
      ),
    };

    // Moving Button horizontally on canvas must NOT trigger a diff
    const moved = buildSnapshotsFromMasterFrame(
      makeMasterFrame({ buttonX: 480, buttonRadius: 9999 }),
      componentMap,
    );
    const movedDiff = diffSnapshots(
      moved.snapshots,
      manifestAfterFirstPull,
      "packages/design-system/figma/snapshots",
    );
    assert.equal(
      movedDiff.find((item) => item.slug === "button")?.status,
      "unchanged",
    );

    // Changing Button cornerRadius MUST flag only Button as modified
    const restyled = buildSnapshotsFromMasterFrame(
      makeMasterFrame({ buttonX: 480, buttonRadius: 8 }),
      componentMap,
    );
    const restyledDiff = diffSnapshots(
      restyled.snapshots,
      manifestAfterFirstPull,
      "packages/design-system/figma/snapshots",
    );
    assert.equal(
      restyledDiff.find((item) => item.slug === "button")?.status,
      "modified",
    );
    assert.equal(
      restyledDiff.find((item) => item.slug === "input")?.status,
      "unchanged",
    );

    const contracts = extractVariantContractsFromSnapshots(
      initial.snapshots,
      "abcXYZ123#1:2",
    );
    assert.equal(contracts.components.Button?.nodeId, "1:10");

    // Dedicated Blocks child area splits child block components with tier: "block"
    const withBlocks: FigmaRawNode = {
      id: "1:2",
      name: "设计原型组件",
      type: "FRAME",
      children: [
        {
          id: "1:50",
          name: "Blocks",
          type: "FRAME",
          children: [
            {
              id: "1:51",
              name: "Pagination",
              type: "COMPONENT",
              absoluteBoundingBox: { x: 0, y: 0, width: 260, height: 36 },
            },
          ],
        },
      ],
    };
    const blockPull = buildSnapshotsFromMasterFrame(withBlocks, {
      version: "1.1.0",
      package: "@landing-page/design-system",
      components: [
        {
          figmaName: "DS/Blocks/Pagination",
          aliases: ["Pagination"],
          exportName: "Pagination",
          sourceFile: "packages/design-system/src/pagination.tsx",
          importPath: "@landing-page/design-system",
          tier: "block",
        },
      ],
    });
    assert.equal(blockPull.snapshots.length, 1);
    assert.equal(blockPull.snapshots[0]?.tier, "block");
    assert.equal(blockPull.snapshots[0]?.matchedComponent, "Pagination");
  });
});

describe("Figma icon sync compiler", () => {
  it("strips fixed dimensions and normalizes monochrome stroke/fill to currentColor", () => {
    const raw =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 12h14" stroke="#181715" stroke-width="2" stroke-linecap="round"/></svg>';
    const clean = sanitizeFigmaSvg(raw);

    assert.doesNotMatch(clean, /<svg\b[^>]*\swidth=/);
    assert.doesNotMatch(clean, /<svg\b[^>]*\sheight=/);
    assert.match(clean, /stroke="currentColor"/);
    assert.match(clean, /fill="none"/);
  });

  it("preserves original colors for multicolor icons", () => {
    const raw =
      '<svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2f54eb"/></svg>';
    const clean = sanitizeFigmaSvg(raw, { multicolor: true });

    assert.match(clean, /fill="#2f54eb"/);
  });

  it("compiles SVGs to JSX definitions and collects icon nodes from a Figma Icons area", () => {
    const code = compileIconsModule([
      {
        slug: "plus",
        svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14" stroke-linejoin="round" /></svg>',
      },
    ]);

    assert.match(
      code,
      /export const DS_ICON_NAMES = \[\n {2}"plus",\n\] as const;/,
    );
    assert.match(code, /strokeWidth: "2"/);
    assert.match(code, /strokeLinejoin="round"/);

    const iconsArea: FigmaRawNode = {
      id: "2:0",
      name: "Icons",
      type: "FRAME",
      children: [
        { id: "2:1", name: "Icon/Search", type: "COMPONENT" },
        { id: "2:2", name: "color/BrandLogo", type: "COMPONENT" },
      ],
    };

    const collected = collectIconNodesFromArea(iconsArea);
    assert.deepEqual(collected, [
      { name: "Icon/Search", slug: "search", nodeId: "2:1", multicolor: false },
      {
        name: "color/BrandLogo",
        slug: "brand-logo",
        nodeId: "2:2",
        multicolor: true,
      },
    ]);
  });
});
