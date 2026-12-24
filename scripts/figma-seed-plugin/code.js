// Local Figma Plugin: generates the Master Prototype Frame (`设计原型组件`)
// containing Tokens, Button (Component Set), Input, Card, and Icons,
// plus a linked demo screen (`设计稿示例`) using live instances.

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = Number.parseInt(clean, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function solidPaint(hex, opacity = 1) {
  return [{ type: "SOLID", color: hexToRgb(hex), opacity }];
}

async function loadFonts() {
  const candidates = [
    { family: "Inter", style: "Regular" },
    { family: "Inter", style: "Medium" },
    { family: "Inter", style: "Semi Bold" },
  ];
  const loaded = {};
  for (const font of candidates) {
    try {
      await figma.loadFontAsync(font);
      loaded[font.style] = font;
    } catch {
      // Fallback handled below
    }
  }
  if (!loaded.Regular) {
    const fallback = { family: "Roboto", style: "Regular" };
    await figma.loadFontAsync(fallback);
    loaded.Regular = fallback;
  }
  return {
    regular: loaded.Regular,
    medium: loaded.Medium || loaded.Regular,
    semibold: loaded["Semi Bold"] || loaded.Medium || loaded.Regular,
  };
}

function createText(content, font, size, colorHex) {
  const text = figma.createText();
  text.fontName = font;
  text.characters = content;
  text.fontSize = size;
  text.fills = solidPaint(colorHex);
  return text;
}

function createTokensArea(fonts) {
  const tokensFrame = figma.createFrame();
  tokensFrame.name = "Tokens";
  tokensFrame.layoutMode = "VERTICAL";
  tokensFrame.primaryAxisSizingMode = "AUTO";
  tokensFrame.counterAxisSizingMode = "AUTO";
  tokensFrame.itemSpacing = 16;
  tokensFrame.paddingTop = 20;
  tokensFrame.paddingRight = 20;
  tokensFrame.paddingBottom = 20;
  tokensFrame.paddingLeft = 20;
  tokensFrame.cornerRadius = 12;
  tokensFrame.fills = solidPaint("#FAF9F6");
  tokensFrame.strokes = solidPaint("#E7E4DC");
  tokensFrame.strokeWeight = 1;

  const modes = [
    {
      name: "light",
      swatches: [
        ["background", "#FAF9F6"],
        ["foreground", "#181715"],
        ["card", "#FFFFFF"],
        ["primary", "#1D39C4"],
        ["secondary", "#F3F1EC"],
        ["border", "#E7E4DC"],
        ["destructive", "#D9363E"],
      ],
    },
    {
      name: "dark",
      swatches: [
        ["background", "#11100E"],
        ["foreground", "#FAF9F6"],
        ["card", "#181715"],
        ["primary", "#2F54EB"],
        ["destructive", "#F05A5E"],
      ],
    },
  ];

  for (const mode of modes) {
    const modeFrame = figma.createFrame();
    modeFrame.name = mode.name;
    modeFrame.layoutMode = "HORIZONTAL";
    modeFrame.primaryAxisSizingMode = "AUTO";
    modeFrame.counterAxisSizingMode = "AUTO";
    modeFrame.counterAxisAlignItems = "CENTER";
    modeFrame.itemSpacing = 12;
    modeFrame.fills = [];

    const modeLabel = createText(
      mode.name.toUpperCase(),
      fonts.semibold,
      11,
      "#716D64",
    );
    modeLabel.name = "_label";
    modeFrame.appendChild(modeLabel);

    for (const [tokenName, hex] of mode.swatches) {
      const swatch = figma.createRectangle();
      swatch.name = tokenName;
      swatch.resize(56, 36);
      swatch.cornerRadius = 6;
      swatch.fills = solidPaint(hex);
      swatch.strokes = solidPaint("#D4CFC4");
      swatch.strokeWeight = 1;
      modeFrame.appendChild(swatch);
    }

    tokensFrame.appendChild(modeFrame);
  }

  return tokensFrame;
}

function createButtonSet(parent, fonts) {
  const variants = [
    {
      name: "Variant=default",
      bg: "#1D39C4",
      text: "#FFFFFF",
      stroke: null,
      px: 24,
    },
    {
      name: "Variant=outline",
      bg: "#FFFFFF",
      text: "#181715",
      stroke: "#E7E4DC",
      px: 24,
    },
    {
      name: "Variant=ghost",
      bg: null,
      text: "#181715",
      stroke: null,
      px: 16,
    },
  ];

  const components = variants.map((cfg) => {
    const comp = figma.createComponent();
    comp.name = cfg.name;
    comp.layoutMode = "HORIZONTAL";
    comp.primaryAxisAlignItems = "CENTER";
    comp.counterAxisAlignItems = "CENTER";
    comp.primaryAxisSizingMode = "AUTO";
    comp.counterAxisSizingMode = "FIXED";
    comp.resize(120, 40);
    comp.paddingLeft = cfg.px;
    comp.paddingRight = cfg.px;
    comp.itemSpacing = 8;
    comp.cornerRadius = 9999;
    comp.fills = cfg.bg ? solidPaint(cfg.bg) : [];
    if (cfg.stroke) {
      comp.strokes = solidPaint(cfg.stroke);
      comp.strokeWeight = 1;
    }

    const label = createText("Button", fonts.medium, 14, cfg.text);
    label.name = "Label";
    comp.appendChild(label);
    parent.appendChild(comp);
    return comp;
  });

  const buttonSet = figma.combineAsVariants(components, parent);
  buttonSet.name = "Button";
  buttonSet.layoutMode = "HORIZONTAL";
  buttonSet.primaryAxisSizingMode = "AUTO";
  buttonSet.counterAxisSizingMode = "AUTO";
  buttonSet.itemSpacing = 16;
  buttonSet.paddingTop = 20;
  buttonSet.paddingRight = 20;
  buttonSet.paddingBottom = 20;
  buttonSet.paddingLeft = 20;
  buttonSet.cornerRadius = 12;
  buttonSet.fills = [];
  buttonSet.strokes = solidPaint("#7B61FF", 0.5);
  buttonSet.dashPattern = [6, 4];
  buttonSet.strokeWeight = 1;

  return {
    buttonSet,
    defaultVariant: components[0],
    outlineVariant: components[1],
  };
}

function createInputComponent(fonts) {
  const input = figma.createComponent();
  input.name = "Input";
  input.layoutMode = "HORIZONTAL";
  input.counterAxisAlignItems = "CENTER";
  input.primaryAxisSizingMode = "FIXED";
  input.counterAxisSizingMode = "FIXED";
  input.resize(280, 36);
  input.paddingLeft = 12;
  input.paddingRight = 12;
  input.cornerRadius = 6;
  input.fills = solidPaint("#FFFFFF");
  input.strokes = solidPaint("#D4CFC4");
  input.strokeWeight = 1;

  const placeholder = createText(
    "搜索任务名称或负责人...",
    fonts.regular,
    13,
    "#716D64",
  );
  placeholder.name = "Placeholder";
  input.appendChild(placeholder);
  return input;
}

function createCardComponent(fonts) {
  const card = figma.createComponent();
  card.name = "Card";
  card.layoutMode = "VERTICAL";
  card.primaryAxisSizingMode = "AUTO";
  card.counterAxisSizingMode = "FIXED";
  card.resize(360, 120);
  card.itemSpacing = 8;
  card.paddingTop = 24;
  card.paddingRight = 24;
  card.paddingBottom = 24;
  card.paddingLeft = 24;
  card.cornerRadius = 12;
  card.fills = solidPaint("#FFFFFF");
  card.strokes = solidPaint("#E7E4DC");
  card.strokeWeight = 1;

  const title = createText("试点迭代卡片标题", fonts.semibold, 16, "#181715");
  title.name = "Title";
  const desc = createText(
    "视觉由 Figma 原型统一驱动，代码通过 nr figma:pull 同步。",
    fonts.regular,
    13,
    "#716D64",
  );
  desc.name = "Description";
  card.appendChild(title);
  card.appendChild(desc);
  desc.layoutSizingHorizontal = "FILL";
  return card;
}

function createIconsArea() {
  const iconsFrame = figma.createFrame();
  iconsFrame.name = "Icons";
  iconsFrame.layoutMode = "HORIZONTAL";
  iconsFrame.primaryAxisSizingMode = "AUTO";
  iconsFrame.counterAxisSizingMode = "AUTO";
  iconsFrame.itemSpacing = 20;
  iconsFrame.paddingTop = 20;
  iconsFrame.paddingRight = 20;
  iconsFrame.paddingBottom = 20;
  iconsFrame.paddingLeft = 20;
  iconsFrame.cornerRadius = 12;
  iconsFrame.fills = solidPaint("#FAF9F6");
  iconsFrame.strokes = solidPaint("#E7E4DC");
  iconsFrame.strokeWeight = 1;

  const iconSvgs = [
    [
      "alert-circle",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" stroke="#181715" stroke-width="2"/><line x1="12" x2="12" y1="8" y2="12" stroke="#181715" stroke-width="2" stroke-linecap="round"/><line x1="12" x2="12.01" y1="16" y2="16" stroke="#181715" stroke-width="2" stroke-linecap="round"/></svg>',
    ],
    [
      "arrow-right",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12H19" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 5L19 12L12 19" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
    [
      "arrow-up-right",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7 7H17V17" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 17L17 7" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
    [
      "external-link",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M15 3H21V9" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 14L21 3" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 13V19C18 20.1046 17.1046 21 16 21H5C3.89543 21 3 20.1046 3 19V8C3 6.89543 3.89543 6 5 6H11" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
    [
      "layers",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 17L12 22L22 17" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 12L12 17L22 12" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
    [
      "plus",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12H19" stroke="#181715" stroke-width="2" stroke-linecap="round"/><path d="M12 5V19" stroke="#181715" stroke-width="2" stroke-linecap="round"/></svg>',
    ],
    [
      "refresh-cw",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M21 12C21 16.9706 16.9706 21 12 21C9.5 21 7.2 20 5.6 18.3L3 16" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 12C3 7.02944 7.02944 3 12 3C14.5 3 16.8 4 18.4 5.7L21 8" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 3V8H16" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 21V16H8" stroke="#181715" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
    [
      "search",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="11" cy="11" r="8" stroke="#181715" stroke-width="2"/><path d="M21 21L16.65 16.65" stroke="#181715" stroke-width="2" stroke-linecap="round"/></svg>',
    ],
    [
      "color/pilot-badge",
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="2" width="20" height="20" rx="6" fill="#1D39C4"/><path d="M8 12.5L10.8 15.3L16.5 9.5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ],
  ];

  for (const [iconName, svg] of iconSvgs) {
    const parsed = figma.createNodeFromSvg(svg);
    const comp = figma.createComponent();
    comp.name = iconName;
    comp.resize(24, 24);
    comp.fills = [];
    while (parsed.children.length > 0) {
      comp.appendChild(parsed.children[0]);
    }
    parsed.remove();
    iconsFrame.appendChild(comp);
  }

  return iconsFrame;
}

async function run() {
  const fonts = await loadFonts();

  const masterFrame = figma.createFrame();
  masterFrame.name = "设计原型组件";
  masterFrame.layoutMode = "VERTICAL";
  masterFrame.primaryAxisSizingMode = "AUTO";
  masterFrame.counterAxisSizingMode = "AUTO";
  masterFrame.itemSpacing = 32;
  masterFrame.paddingTop = 40;
  masterFrame.paddingRight = 40;
  masterFrame.paddingBottom = 40;
  masterFrame.paddingLeft = 40;
  masterFrame.cornerRadius = 16;
  masterFrame.fills = solidPaint("#FFFFFF");
  masterFrame.strokes = solidPaint("#2F54EB");
  masterFrame.strokeWeight = 2;
  masterFrame.x = 0;
  masterFrame.y = 0;

  const tokensArea = createTokensArea(fonts);
  masterFrame.appendChild(tokensArea);

  const { defaultVariant, outlineVariant } = createButtonSet(
    masterFrame,
    fonts,
  );

  const inputComp = createInputComponent(fonts);
  masterFrame.appendChild(inputComp);

  const cardComp = createCardComponent(fonts);
  masterFrame.appendChild(cardComp);

  const iconsArea = createIconsArea();
  masterFrame.appendChild(iconsArea);

  // Create a linked demo screen below to show live component instance propagation
  const demoFrame = figma.createFrame();
  demoFrame.name = "设计稿示例";
  demoFrame.layoutMode = "VERTICAL";
  demoFrame.primaryAxisSizingMode = "AUTO";
  demoFrame.counterAxisSizingMode = "AUTO";
  demoFrame.itemSpacing = 20;
  demoFrame.paddingTop = 32;
  demoFrame.paddingRight = 32;
  demoFrame.paddingBottom = 32;
  demoFrame.paddingLeft = 32;
  demoFrame.cornerRadius = 16;
  demoFrame.fills = solidPaint("#FAF9F6");
  demoFrame.strokes = solidPaint("#F59E0B");
  demoFrame.strokeWeight = 2;
  demoFrame.x = 0;
  demoFrame.y = masterFrame.height + 80;

  demoFrame.appendChild(cardComp.createInstance());
  demoFrame.appendChild(inputComp.createInstance());

  const actionsRow = figma.createFrame();
  actionsRow.name = "Actions";
  actionsRow.layoutMode = "HORIZONTAL";
  actionsRow.primaryAxisSizingMode = "AUTO";
  actionsRow.counterAxisSizingMode = "AUTO";
  actionsRow.itemSpacing = 12;
  actionsRow.fills = [];
  actionsRow.appendChild(defaultVariant.createInstance());
  actionsRow.appendChild(outlineVariant.createInstance());
  demoFrame.appendChild(actionsRow);

  figma.currentPage.selection = [masterFrame];
  figma.viewport.scrollAndZoomIntoView([masterFrame, demoFrame]);

  figma.notify(
    `已生成「设计原型组件」(node-id: ${masterFrame.id})！右键蓝框 Copy link to selection 即可用 nr figma:pull 同步`,
    { timeout: 10000 },
  );
  figma.closePlugin();
}

run().catch((err) => {
  figma.notify(`生成失败: ${String(err)}`, { error: true, timeout: 6000 });
  figma.closePlugin();
});
