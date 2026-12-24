"use client";

import { useCatalogView } from "../_hooks/use-catalog-view";
import type { DesignSystemCatalogData } from "../_types";
import { DesignSystemOverviewView } from "../_views/design-system-overview-view";

export function DesignSystemOverviewContainer({
  catalog,
}: {
  catalog: DesignSystemCatalogData;
}) {
  const viewProps = useCatalogView(catalog);
  return <DesignSystemOverviewView {...viewProps} />;
}
