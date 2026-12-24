"use client";

import {
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTitle,
  CollapsibleTrigger,
} from "@landing-page/design-system";
import type * as React from "react";

interface CollapsibleListProps {
  title: React.ReactNode;
  items: string[];
  defaultExpanded?: boolean;
  className?: string;
}

export function CollapsibleList({
  title,
  items,
  defaultExpanded = false,
  className,
}: CollapsibleListProps) {
  return (
    <Collapsible defaultOpen={defaultExpanded} className={className}>
      <CollapsibleTrigger variant="default" className="mb-2">
        <CollapsibleTitle className="text-sm font-semibold">
          {title}
        </CollapsibleTitle>
        <CollapsibleChevron />
      </CollapsibleTrigger>
      <CollapsibleContent variant="collapse">
        <ul className="list-inside list-disc space-y-1 px-2 pb-1 text-sm text-muted-foreground">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
