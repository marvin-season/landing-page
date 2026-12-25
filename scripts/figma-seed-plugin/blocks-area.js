// Figma Desktop Local Plugin Script:
// Creates a dedicated `Blocks` area inside Master Prototype Frame (2003:2)
// composed from real Atom component instances (Button, Input, Label, Icons)
// and strictly bound to local Colors / Radius / Sizing Variables.

async function run() {
  const page = await figma.getNodeByIdAsync("0:1");
  if (!page || page.type !== "PAGE") throw new Error("Page 0:1 not found");
  await figma.setCurrentPageAsync(page);

  const master = await figma.getNodeByIdAsync("2003:2");
  if (!master || master.type !== "FRAME") {
    throw new Error("Master frame 2003:2 not found");
  }

  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const allVars = await figma.variables.getLocalVariablesAsync();
  const varByName = new Map(allVars.map((v) => [v.name, v]));
  const V = {
    bg: varByName.get("background"),
    fg: varByName.get("foreground"),
    card: varByName.get("card"),
    primary: varByName.get("primary"),
    primaryFg: varByName.get("primary-foreground"),
    muted: varByName.get("muted"),
    mutedFg: varByName.get("muted-foreground"),
    border: varByName.get("border"),
    input: varByName.get("input"),
    rSm: varByName.get("radius/sm"),
    rMd: varByName.get("radius/md"),
    rLg: varByName.get("radius/lg"),
    rFull: varByName.get("radius/full"),
    sp1: varByName.get("space/1"),
    sp2: varByName.get("space/2"),
    sp3: varByName.get("space/3"),
    sp6: varByName.get("space/6"),
    textXs: varByName.get("text/xs"),
    textSm: varByName.get("text/sm"),
  };

  function resolvedRgb(colorVar) {
    const firstMode = Object.keys(colorVar.valuesByMode)[0];
    const val = colorVar.valuesByMode[firstMode];
    return val && typeof val === "object" && "r" in val
      ? { r: val.r, g: val.g, b: val.b }
      : { r: 0, g: 0, b: 0 };
  }
  function solidBound(colorVar) {
    return [
      figma.variables.setBoundVariableForPaint(
        { type: "SOLID", color: resolvedRgb(colorVar) },
        "color",
        colorVar,
      ),
    ];
  }
  function bindRadius(node, rVar) {
    for (const p of [
      "topLeftRadius",
      "topRightRadius",
      "bottomLeftRadius",
      "bottomRightRadius",
    ]) {
      node.setBoundVariable(p, rVar);
    }
  }

  const btnDefault = await figma.getNodeByIdAsync("2005:20");
  const inputDefault = await figma.getNodeByIdAsync("2009:3");
  const labelAtom = await figma.getNodeByIdAsync("2048:16");
  const iconsFrame = await figma.getNodeByIdAsync("2005:24");
  const findIcon = (name) =>
    iconsFrame && "children" in iconsFrame
      ? iconsFrame.children.find(
          (c) => c.type === "COMPONENT" && c.name === name,
        )
      : null;

  const existingBlocks = master.children.find((c) => c.name === "Blocks");
  if (existingBlocks) existingBlocks.remove();

  const maxBottom = Math.max(...master.children.map((c) => c.y + c.height));
  const blocksFrame = figma.createFrame();
  blocksFrame.name = "Blocks";
  blocksFrame.fills = solidBound(V.bg);
  blocksFrame.strokes = solidBound(V.border);
  blocksFrame.strokeWeight = 1;
  blocksFrame.dashPattern = [6, 4];
  bindRadius(blocksFrame, V.rLg);
  master.appendChild(blocksFrame);
  blocksFrame.x = 40;
  blocksFrame.y = Math.ceil(maxBottom + 48);

  // 1. Pagination
  const pagination = figma.createComponent();
  pagination.name = "Pagination";
  pagination.layoutMode = "HORIZONTAL";
  pagination.primaryAxisSizingMode = "AUTO";
  pagination.counterAxisSizingMode = "AUTO";
  pagination.counterAxisAlignItems = "CENTER";
  pagination.itemSpacing = 4;
  pagination.setBoundVariable("itemSpacing", V.sp1);
  pagination.fills = [];
  const makePageBtn = (label, active, iconName) => {
    const f = figma.createFrame();
    f.layoutMode = "HORIZONTAL";
    f.primaryAxisAlignItems = "CENTER";
    f.counterAxisAlignItems = "CENTER";
    f.resize(36, 36);
    f.fills = solidBound(active ? V.primary : V.bg);
    if (!active) {
      f.strokes = solidBound(V.border);
      f.strokeWeight = 1;
    }
    bindRadius(f, V.rMd);
    const icon = iconName ? findIcon(iconName) : null;
    if (icon) {
      const inst = icon.createInstance();
      inst.resize(16, 16);
      f.appendChild(inst);
    } else {
      const t = figma.createText();
      t.fontName = { family: "Inter", style: "Medium" };
      t.characters = label;
      t.fontSize = 12;
      t.setBoundVariable("fontSize", V.textXs);
      t.fills = solidBound(active ? V.primaryFg : V.fg);
      f.appendChild(t);
    }
    return f;
  };
  for (const spec of [
    ["", false, "chevron-left"],
    ["1", false, null],
    ["2", true, null],
    ["3", false, null],
    ["...", false, null],
    ["12", false, null],
    ["", false, "chevron-right"],
  ]) {
    pagination.appendChild(makePageBtn(spec[0], spec[1], spec[2]));
  }
  blocksFrame.appendChild(pagination);
  pagination.x = 24;
  pagination.y = 24;

  // 2. SearchInput
  const searchInput = figma.createComponent();
  searchInput.name = "SearchInput";
  searchInput.layoutMode = "HORIZONTAL";
  searchInput.primaryAxisSizingMode = "FIXED";
  searchInput.counterAxisSizingMode = "FIXED";
  searchInput.counterAxisAlignItems = "CENTER";
  searchInput.resize(280, 36);
  searchInput.paddingLeft = 12;
  searchInput.paddingRight = 12;
  searchInput.itemSpacing = 8;
  searchInput.setBoundVariable("paddingLeft", V.sp3);
  searchInput.setBoundVariable("paddingRight", V.sp3);
  searchInput.setBoundVariable("itemSpacing", V.sp2);
  searchInput.fills = solidBound(V.bg);
  searchInput.strokes = solidBound(V.input);
  searchInput.strokeWeight = 1;
  bindRadius(searchInput, V.rSm);
  const sIcon = findIcon("search");
  if (sIcon) {
    const inst = sIcon.createInstance();
    inst.resize(16, 16);
    searchInput.appendChild(inst);
  }
  const searchText = figma.createText();
  searchText.fontName = { family: "Inter", style: "Regular" };
  searchText.characters = "Search items...";
  searchText.fontSize = 14;
  searchText.setBoundVariable("fontSize", V.textSm);
  searchText.fills = solidBound(V.mutedFg);
  searchInput.appendChild(searchText);
  searchText.layoutGrow = 1;
  const xIcon = findIcon("x");
  if (xIcon) {
    const inst = xIcon.createInstance();
    inst.resize(14, 14);
    searchInput.appendChild(inst);
  }
  blocksFrame.appendChild(searchInput);
  searchInput.x = Math.ceil(pagination.x + pagination.width + 32);
  searchInput.y = 24;

  // 3. Field
  const field = figma.createComponent();
  field.name = "Field";
  field.layoutMode = "VERTICAL";
  field.primaryAxisSizingMode = "AUTO";
  field.counterAxisSizingMode = "AUTO";
  field.itemSpacing = 6;
  field.fills = [];
  if (labelAtom && labelAtom.type === "COMPONENT") {
    field.appendChild(labelAtom.createInstance());
  }
  if (inputDefault && inputDefault.type === "COMPONENT") {
    field.appendChild(inputDefault.createInstance());
  }
  const helper = figma.createText();
  helper.fontName = { family: "Inter", style: "Regular" };
  helper.characters = "Helper or validation message";
  helper.fontSize = 12;
  helper.setBoundVariable("fontSize", V.textXs);
  helper.fills = solidBound(V.mutedFg);
  field.appendChild(helper);
  blocksFrame.appendChild(field);
  field.x = 24;
  field.y = 92;

  // 4. EmptyState
  const emptyState = figma.createComponent();
  emptyState.name = "EmptyState";
  emptyState.layoutMode = "VERTICAL";
  emptyState.primaryAxisSizingMode = "AUTO";
  emptyState.counterAxisSizingMode = "FIXED";
  emptyState.primaryAxisAlignItems = "CENTER";
  emptyState.counterAxisAlignItems = "CENTER";
  emptyState.resize(320, 180);
  emptyState.paddingTop = 24;
  emptyState.paddingBottom = 24;
  emptyState.paddingLeft = 24;
  emptyState.paddingRight = 24;
  emptyState.itemSpacing = 12;
  for (const p of [
    "paddingTop",
    "paddingBottom",
    "paddingLeft",
    "paddingRight",
  ]) {
    emptyState.setBoundVariable(p, V.sp6);
  }
  emptyState.setBoundVariable("itemSpacing", V.sp3);
  emptyState.fills = solidBound(V.card);
  emptyState.strokes = solidBound(V.border);
  emptyState.strokeWeight = 1;
  emptyState.dashPattern = [4, 4];
  bindRadius(emptyState, V.rLg);

  const emptyTitle = figma.createText();
  emptyTitle.fontName = { family: "Inter", style: "Semi Bold" };
  emptyTitle.characters = "No items yet";
  emptyTitle.fontSize = 14;
  emptyTitle.setBoundVariable("fontSize", V.textSm);
  emptyTitle.fills = solidBound(V.fg);
  emptyState.appendChild(emptyTitle);

  const emptyDesc = figma.createText();
  emptyDesc.fontName = { family: "Inter", style: "Regular" };
  emptyDesc.characters = "Create your first item or adjust filters.";
  emptyDesc.fontSize = 12;
  emptyDesc.setBoundVariable("fontSize", V.textXs);
  emptyDesc.fills = solidBound(V.mutedFg);
  emptyState.appendChild(emptyDesc);

  if (btnDefault && btnDefault.type === "COMPONENT") {
    emptyState.appendChild(btnDefault.createInstance());
  }
  blocksFrame.appendChild(emptyState);
  emptyState.x = Math.ceil(field.x + field.width + 32);
  emptyState.y = 92;

  const maxBlockR = Math.max(...blocksFrame.children.map((c) => c.x + c.width));
  const maxBlockB = Math.max(
    ...blocksFrame.children.map((c) => c.y + c.height),
  );
  blocksFrame.resize(Math.ceil(maxBlockR + 24), Math.ceil(maxBlockB + 24));
  const newMasterB = Math.max(...master.children.map((c) => c.y + c.height));
  master.resize(
    Math.max(master.width, Math.ceil(blocksFrame.x + blocksFrame.width + 40)),
    Math.ceil(newMasterB + 48),
  );
  figma.closePlugin(
    "Created Blocks area with Pagination, SearchInput, Field, and EmptyState.",
  );
}

void run();
