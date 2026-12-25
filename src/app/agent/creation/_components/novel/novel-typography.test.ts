import assert from "node:assert/strict";
import { test } from "node:test";
import {
  defaultNovelTypography,
  editorProseClasses,
  estimateReadingMinutes,
  parseNovelTypography,
  readingProseClasses,
} from "./novel-typography";

test("parseNovelTypography falls back cleanly on invalid values", () => {
  assert.deepEqual(parseNovelTypography(null), defaultNovelTypography);
  assert.deepEqual(parseNovelTypography("not-json"), defaultNovelTypography);
  assert.deepEqual(
    parseNovelTypography(
      JSON.stringify({ size: "lg", leading: "normal", font: "sans" }),
    ),
    { size: "lg", leading: "normal", font: "sans" },
  );
  assert.deepEqual(
    parseNovelTypography(JSON.stringify({ size: "huge", font: "comic" })),
    defaultNovelTypography,
  );
});

test("typography classes and reading duration estimation are consistent", () => {
  assert.match(
    readingProseClasses({ size: "lg", leading: "relaxed", font: "book" }),
    /font-book/,
  );
  assert.match(
    editorProseClasses({ size: "sm", leading: "normal", font: "sans" }),
    /font-sans.*leading-7/,
  );
  assert.equal(estimateReadingMinutes(0), 0);
  assert.equal(estimateReadingMinutes(180), 1);
  assert.equal(estimateReadingMinutes(1800), 4);
});
