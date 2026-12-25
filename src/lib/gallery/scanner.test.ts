import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import {
  ALL_ALBUM_ID,
  buildAlbumSummaries,
  distributeMasonryColumns,
  filterGalleryItems,
  isValidExternalMediaUrl,
  parseImageDimensions,
  sortGalleryItems,
} from "./media-utils";
import { scanGalleryDirectories } from "./scanner";

// Minimal 12x8 PNG header (8-byte signature + IHDR chunk)
function makeFakePngHeader(width: number, height: number): Buffer {
  const buf = Buffer.alloc(24);
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

describe("scanGalleryDirectories", () => {
  let rootDir = "";

  before(() => {
    rootDir = mkdtempSync(join(tmpdir(), "gallery-scanner-test-"));
    mkdirSync(join(rootDir, "gallery", "travel"), { recursive: true });
    mkdirSync(join(rootDir, "gallery", "clips", "posters"), {
      recursive: true,
    });
    mkdirSync(join(rootDir, "images", "nested", "album"), { recursive: true });

    writeFileSync(
      join(rootDir, "gallery", "root-photo.png"),
      makeFakePngHeader(640, 480),
    );
    writeFileSync(
      join(rootDir, "gallery", "travel", "02-sunset.png"),
      makeFakePngHeader(1200, 1600),
    );
    writeFileSync(
      join(rootDir, "gallery", "travel", "10-night.png"),
      makeFakePngHeader(800, 600),
    );
    writeFileSync(
      join(rootDir, "gallery", "travel", ".DS_Store"),
      Buffer.from("ignored"),
    );
    writeFileSync(
      join(rootDir, "gallery", "clips", "demo clip.mp4"),
      Buffer.from("fake-mp4"),
    );
    writeFileSync(
      join(rootDir, "gallery", "clips", "posters", "demo clip.png"),
      makeFakePngHeader(720, 1280),
    );
    writeFileSync(
      join(rootDir, "images", "nested", "album", "01-frame.webp"),
      Buffer.from("not-a-real-webp"),
    );
    writeFileSync(
      join(rootDir, "images", "notes.txt"),
      Buffer.from("ignored text"),
    );
  });

  after(() => {
    if (rootDir) rmSync(rootDir, { recursive: true, force: true });
  });

  it("scans image files, groups by subdirectory, and ignores videos/dotfiles/non-media", () => {
    const items = scanGalleryDirectories([
      {
        dirPath: join(rootDir, "gallery"),
        urlPrefix: "/gallery",
        rootAlbumId: "默认相册",
      },
      {
        dirPath: join(rootDir, "images"),
        urlPrefix: "/images",
        rootAlbumId: "默认图片",
      },
    ]);

    assert.equal(items.length, 4);
    assert.equal(
      items.some((i) => i.kind === "video"),
      false,
    );

    const travelItems = items.filter((i) => i.album === "travel");
    assert.deepEqual(
      travelItems.map((i) => i.title),
      ["02-sunset", "10-night"],
    );
    assert.equal(travelItems[0].width, 1200);
    assert.equal(travelItems[0].height, 1600);

    const nested = items.find((i) => i.album === "nested/album");
    assert.ok(nested);
    assert.equal(nested.albumLabel, "nested / album");
    assert.equal(nested.src, "/images/nested/album/01-frame.webp");
  });
});

describe("media-utils", () => {
  it("parses PNG dimensions from header bytes", () => {
    assert.deepEqual(parseImageDimensions(makeFakePngHeader(1920, 1080)), {
      width: 1920,
      height: 1080,
    });
  });

  it("validates http and https external URLs only", () => {
    assert.equal(isValidExternalMediaUrl("https://example.com/a.webp"), true);
    assert.equal(isValidExternalMediaUrl("http://example.com/v.mp4"), true);
    assert.equal(isValidExternalMediaUrl("javascript:alert(1)"), false);
    assert.equal(isValidExternalMediaUrl("not-a-url"), false);
  });

  it("builds album summaries and filters items accurately", () => {
    const items = [
      {
        id: "1",
        title: "alpha",
        album: "trip",
        albumLabel: "trip",
        kind: "image" as const,
        source: "static" as const,
        src: "/gallery/trip/alpha.jpg",
        width: 1000,
        height: 1500,
      },
      {
        id: "2",
        title: "beta",
        album: "trip",
        albumLabel: "trip",
        kind: "video" as const,
        source: "static" as const,
        src: "/gallery/trip/beta.mp4",
      },
      {
        id: "3",
        title: "gamma",
        album: "studio",
        albumLabel: "studio",
        kind: "image" as const,
        source: "external-url" as const,
        src: "https://example.com/gamma.png",
        width: 1600,
        height: 900,
      },
    ];

    const albums = buildAlbumSummaries(items);
    assert.equal(albums.length, 2);
    assert.equal(albums[0].id, "studio");
    assert.equal(albums[1].count, 2);
    assert.equal(albums[1].videoCount, 1);

    assert.equal(
      filterGalleryItems(items, { album: ALL_ALBUM_ID, typeFilter: "video" })
        .length,
      1,
    );
    assert.equal(
      filterGalleryItems(items, { album: "trip", typeFilter: "image" }).length,
      1,
    );

    const cols = distributeMasonryColumns(items, 2);
    assert.equal(cols.length, 2);
    assert.equal(cols[0].length + cols[1].length, 3);
    // Tall item #1 goes to col 0, shorter video #2 goes to col 1, then #3 goes to col 1 (still shorter than col 0).
    assert.equal(cols[0][0].item.id, "1");
    assert.equal(cols[1][0].item.id, "2");
    assert.equal(cols[1][1].item.id, "3");
  });

  it("sorts gallery items by resolution descending with unknown dimensions last", () => {
    const items = [
      {
        id: "unknown",
        title: "unknown",
        album: "x",
        albumLabel: "x",
        kind: "image" as const,
        source: "static" as const,
        src: "/images/x/unknown.webp",
      },
      {
        id: "small",
        title: "small",
        album: "x",
        albumLabel: "x",
        kind: "image" as const,
        source: "static" as const,
        src: "/images/x/small.webp",
        width: 800,
        height: 600,
      },
      {
        id: "4k",
        title: "4k",
        album: "x",
        albumLabel: "x",
        kind: "image" as const,
        source: "static" as const,
        src: "/images/x/4k.webp",
        width: 3840,
        height: 2160,
      },
      {
        id: "hd-square",
        title: "hd-square",
        album: "x",
        albumLabel: "x",
        kind: "image" as const,
        source: "static" as const,
        src: "/images/x/hd-square.webp",
        width: 1200,
        height: 1200,
      },
      {
        id: "hd-wide",
        title: "hd-wide",
        album: "x",
        albumLabel: "x",
        kind: "image" as const,
        source: "static" as const,
        src: "/images/x/hd-wide.webp",
        width: 1600,
        height: 900,
      },
    ];

    assert.deepEqual(
      sortGalleryItems(items, "resolution").map((item) => item.id),
      ["4k", "hd-wide", "hd-square", "small", "unknown"],
    );
    assert.deepEqual(
      sortGalleryItems(items, "default").map((item) => item.id),
      ["unknown", "small", "4k", "hd-square", "hd-wide"],
    );
  });
});
