import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Button, Input } from "@landing-page/design-system";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState } from "./empty-state";
import { Field } from "./field";
import { SearchInput } from "./search-input";

describe("biz-ui reusable blocks", () => {
  it("renders EmptyState with icon, copy, and action slot", () => {
    const html = renderToStaticMarkup(
      createElement(EmptyState, {
        icon: "search",
        title: "No results",
        description: "Try a different keyword.",
        action: createElement(Button, { size: "sm" }, "Reset"),
      }),
    );
    assert.match(html, /data-slot="empty-state"/);
    assert.match(html, /No results/);
    assert.match(html, /Try a different keyword\./);
    assert.match(html, />Reset<\/button>/);
    assert.match(html, /<svg\b/);
  });

  it("renders SearchInput clear button only when value is non-empty", () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(SearchInput, {
        value: "",
        onValueChange: () => {},
        placeholder: "Search…",
      }),
    );
    assert.match(emptyHtml, /data-slot="search-input"/);
    assert.doesNotMatch(emptyHtml, /Clear search/);

    const filledHtml = renderToStaticMarkup(
      createElement(SearchInput, {
        value: "button",
        onValueChange: () => {},
        clearLabel: "清空搜索",
      }),
    );
    assert.match(filledHtml, /value="button"/);
    assert.match(filledHtml, /aria-label="清空搜索"/);
  });

  it("renders Field with label, required marker, description, and error priority", () => {
    const descHtml = renderToStaticMarkup(
      createElement(
        Field,
        {
          label: "Username",
          htmlFor: "u",
          required: true,
          description: "3-20 characters",
        },
        createElement(Input, { id: "u" }),
      ),
    );
    assert.match(descHtml, /data-slot="field"/);
    assert.match(descHtml, /for="u"/);
    assert.match(descHtml, />\*<\/span>/);
    assert.match(descHtml, /3-20 characters/);

    const errHtml = renderToStaticMarkup(
      createElement(
        Field,
        {
          label: "Username",
          htmlFor: "u",
          description: "3-20 characters",
          error: "Already taken",
        },
        createElement(Input, { id: "u" }),
      ),
    );
    assert.match(errHtml, /role="alert"[^>]*>Already taken<\/p>/);
    assert.doesNotMatch(errHtml, /3-20 characters/);
  });
});
