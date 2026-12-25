import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Label } from "./label";
import { RadioGroup, RadioGroupItem } from "./radio-group";
import { Spinner } from "./spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

describe("Design system atomic primitives", () => {
  it("renders Label with htmlFor and data-slot", () => {
    const html = renderToStaticMarkup(
      createElement(Label, { htmlFor: "email" }, "Email"),
    );
    assert.match(html, /<label\b[^>]*data-slot="label"/);
    assert.match(html, /for="email"/);
    assert.match(html, />Email<\/label>/);
  });

  it("renders Spinner with DsIcon loader-circle and spin animation", () => {
    const html = renderToStaticMarkup(createElement(Spinner, { size: "sm" }));
    assert.match(html, /data-slot="spinner"/);
    assert.match(html, /animate-spin/);
    assert.match(html, /<svg\b/);
  });

  it("renders Tabs with active trigger and matching panel only", () => {
    const html = renderToStaticMarkup(
      createElement(
        Tabs,
        { defaultValue: "overview" },
        createElement(
          TabsList,
          null,
          createElement(TabsTrigger, { value: "overview" }, "Overview"),
          createElement(TabsTrigger, { value: "tokens" }, "Tokens"),
        ),
        createElement(TabsContent, { value: "overview" }, "Overview panel"),
        createElement(TabsContent, { value: "tokens" }, "Tokens panel"),
      ),
    );
    assert.match(html, /role="tablist"/);
    assert.match(html, /data-state="active"[^>]*aria-selected="true"/);
    assert.match(html, /Overview panel/);
    assert.doesNotMatch(html, /Tokens panel/);
  });

  it("renders RadioGroup with checked state and disabled propagation", () => {
    const html = renderToStaticMarkup(
      createElement(
        RadioGroup,
        { defaultValue: "light", disabled: true },
        createElement(RadioGroupItem, { value: "light" }, "Light"),
        createElement(RadioGroupItem, { value: "dark" }, "Dark"),
      ),
    );
    assert.match(html, /role="radiogroup"/);
    assert.match(html, /aria-checked="true"[^>]*data-state="checked"/);
    assert.match(html, /aria-checked="false"[^>]*data-state="unchecked"/);
    assert.equal(html.match(/\bdisabled=""/g)?.length, 2);
  });
});
