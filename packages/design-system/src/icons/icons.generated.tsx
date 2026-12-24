/* AUTO-GENERATED FILE — DO NOT EDIT MANUALLY. */
/* Source: packages/design-system/figma/icons/*.svg */
/* Run `nr figma:sync-icons` or `nr figma:pull-icons` after updating Figma Icons. */

import type * as React from "react";

export const DS_ICON_NAMES = [
  "alert-circle",
  "arrow-left",
  "arrow-right",
  "arrow-up-right",
  "external-link",
  "file-text",
  "highlighter",
  "history",
  "languages",
  "layers",
  "plus",
  "refresh-cw",
  "search",
] as const;

export type DsIconName = (typeof DS_ICON_NAMES)[number];

export interface DsIconDefinition {
  viewBox: string;
  fill: string;
  stroke?: string;
  strokeWidth?: string;
  strokeLinecap?: "butt" | "round" | "square" | "inherit";
  strokeLinejoin?: "miter" | "round" | "bevel" | "inherit";
  render: () => React.ReactNode;
}

export const DS_ICON_DEFINITIONS: Record<DsIconName, DsIconDefinition> = {
  "alert-circle": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
          strokeWidth="2"
          stroke="currentColor"
        />
        <path
          d="M12 8V12"
          strokeWidth="2"
          strokeLinecap="round"
          stroke="currentColor"
        />
        <path
          d="M12 16H12.01"
          strokeWidth="2"
          strokeLinecap="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  "arrow-left": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M19 12H5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M12 19L5 12L12 5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  "arrow-right": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M5 12H19M12 19L19 12L12 5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  "arrow-up-right": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M7 7H17V17"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M7 17L17 7"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  "external-link": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M15 3H21V9"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M10 14L21 3"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M18 13V19C18 20.1046 17.1046 21 16 21H5C3.89543 21 3 20.1046 3 19V8C3 6.89543 3.89543 6 5 6H11"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  "file-text": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M15 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V7L15 2Z"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M14 2V8H20"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M10 13H8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M16 17H8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M16 13H14"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  highlighter: {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M9 11L15 17"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M22 12L17.4 16.6C16.6 17.4 15.4 17.4 14.6 16.6L7.39999 9.4C6.59999 8.6 6.59999 7.4 7.39999 6.6L12 2"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M7 10L4 13V17L7 20H11L14 17"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M2 22H10"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  history: {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C8.6 3 5.6 4.9 4.1 7.7L3 9"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M3 3V9H9"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M12 7V12L16 14"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  languages: {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M5 8L11 14"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M4 14L10 8L12 5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M2 5H14"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M7 2H8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M22 22L17 12L12 22"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M14 18H20"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  layers: {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M2 12C1.99953 12.1913 2.05392 12.3786 2.15672 12.5399C2.25952 12.7012 2.40642 12.8297 2.58 12.91L11.18 16.82C11.4392 16.9374 11.7205 16.9981 12.005 16.9981C12.2895 16.9981 12.5708 16.9374 12.83 16.82L21.41 12.92C21.587 12.8404 21.737 12.7111 21.8418 12.5477C21.9466 12.3844 22.0015 12.1941 22 12M2 17C1.99953 17.1913 2.05392 17.3786 2.15672 17.5399C2.25952 17.7012 2.40642 17.8297 2.58 17.91L11.18 21.82C11.4392 21.9374 11.7205 21.9981 12.005 21.9981C12.2895 21.9981 12.5708 21.9374 12.83 21.82L21.41 17.92C21.587 17.8404 21.737 17.7111 21.8418 17.5477C21.9466 17.3844 22.0015 17.1941 22 17M12.83 2.17999C12.5694 2.06114 12.2864 1.99963 12 1.99963C11.7136 1.99963 11.4306 2.06114 11.17 2.17999L2.6 6.07999C2.42255 6.15823 2.27168 6.28639 2.16577 6.44885C2.05985 6.61131 2.00346 6.80106 2.00346 6.99499C2.00346 7.18893 2.05985 7.37868 2.16577 7.54113C2.27168 7.70359 2.42255 7.83175 2.6 7.90999L11.18 11.82C11.4406 11.9388 11.7236 12.0003 12.01 12.0003C12.2964 12.0003 12.5794 11.9388 12.84 11.82L21.42 7.91999C21.5975 7.84175 21.7483 7.71359 21.8542 7.55113C21.9602 7.38868 22.0165 7.19893 22.0165 7.00499C22.0165 6.81106 21.9602 6.6213 21.8542 6.45885C21.7483 6.29639 21.5975 6.16823 21.42 6.08999L12.83 2.17999Z"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  plus: {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M5 12H19M12 5V19"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  "refresh-cw": {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M21 12C21 16.9706 16.9706 21 12 21C9.5 21 7.2 20 5.6 18.3L3 16"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M3 12C3 7.02944 7.02944 3 12 3C14.5 3 16.8 4 18.4 5.7L21 8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M21 3V8H16"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
        <path
          d="M3 21V16H8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
  search: {
    viewBox: "0 0 24 24",
    fill: "none",
    render: () => (
      <>
        <path
          d="M21 21L16.66 16.66M19 11C19 15.4183 15.4183 19 11 19C6.58172 19 3 15.4183 3 11C3 6.58172 6.58172 3 11 3C15.4183 3 19 6.58172 19 11Z"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="currentColor"
        />
      </>
    ),
  },
};
