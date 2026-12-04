"use client";

import React from "react";
import type {
  LandingPageSection,
  LandingPageTheme,
  PageElement,
} from "@calcart/stores/landing-page";
import type { ProductSummaryDTO } from "@calcart/products";
import { ElementRenderer } from "./element-renderer";
import { ElementSelectionContext } from "../motion";
import {
  RowStackingContext,
  SectionStackingContext,
  pickResponsive,
  usePreviewDevice,
} from "../responsive";
import { Plus } from "lucide-react";

export interface SectionElementsLayoutProps {
  section: LandingPageSection;
  storeSlug: string;
  storeName?: string;
  storeCurrency?: string;
  products?: ProductSummaryDTO[];
  collections?: Array<{ id: string; name: string; slug?: string; imageUrl?: string; productCount?: number }>;
  isPreview?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (sectionId: string, elementId: string) => void;
  onOpenAddElement?: (sectionId: string, parentElementId?: string) => void;
  onMoveElement?: (
    sectionId: string,
    sourceId: string,
    targetId: string,
    position: "before" | "after" | "inside" | "beside-left" | "beside-right",
  ) => void;
  onUpdateElement?: (element: PageElement) => void;
  theme?: LandingPageTheme;
}

export function SectionElementsLayout({
  section,
  storeSlug,
  storeName,
  storeCurrency = "USD",
  products = [],
  collections = [],
  isPreview = false,
  selectedElementId,
  onSelectElement,
  onOpenAddElement,
  onMoveElement,
  onUpdateElement,
  theme,
}: SectionElementsLayoutProps) {
  const elements = section.elements || [];
  const layout = section.layout || { mode: "auto", containerWidth: "standard", gap: "md" };
  const stackOnMobile = layout.stackOnMobile ?? true;
  const previewDevice = usePreviewDevice();
  const [isBottomDropOver, setIsBottomDropOver] = React.useState(false);

  // Container width classes (compact single-layer padding on mobile so content is not squeezed)
  const widthClasses: Record<string, string> = pickResponsive(
    previewDevice,
    {
      standard: "w-full px-3",
      narrow: "w-full px-3",
      wide: "w-full px-3",
      fullwidth: "w-full px-3",
    },
    {
      standard: "w-full max-w-[1536px] mx-auto px-6",
      narrow: "w-full max-w-5xl mx-auto px-5",
      wide: "w-full max-w-[1800px] mx-auto px-6",
      fullwidth: "w-full px-6",
    },
    {
      standard: "w-full max-w-[1536px] 2xl:max-w-[1720px] mx-auto px-3 sm:px-6 lg:px-10",
      narrow: "w-full max-w-5xl mx-auto px-3 sm:px-6",
      wide: "w-full max-w-[1800px] 2xl:max-w-[1920px] mx-auto px-3 sm:px-6 lg:px-10",
      fullwidth: "w-full px-3 sm:px-6 lg:px-10 xl:px-14 2xl:px-20",
    },
  );

  // Gap classes
  const gapClasses: Record<string, string> = pickResponsive(
    previewDevice,
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-3",
      md: "gap-4",
      lg: "gap-6",
      xl: "gap-8",
    },
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-4",
      md: "gap-6",
      lg: "gap-8",
      xl: "gap-10",
    },
    {
      none: "gap-0",
      xs: "gap-2",
      sm: "gap-4",
      md: "gap-6 sm:gap-8",
      lg: "gap-8 sm:gap-12",
      xl: "gap-12 sm:gap-16",
    },
  );

  const containerWidthClass = widthClasses[layout.containerWidth || "standard"] || widthClasses.standard;
  const gapClass = gapClasses[layout.gap || "md"] || gapClasses.md;

  // Alignment classes for stack/row
  const hAlignClasses: Record<string, string> = {
    left: "items-start justify-start text-left",
    center: "items-center justify-center text-center",
    right: "items-end justify-end text-right",
    "space-between": "justify-between",
  };

  const vAlignClasses: Record<string, string> = {
    top: "items-start",
    center: "items-center",
    bottom: "items-end",
    stretch: "items-stretch",
  };

  const mdVAlignClasses: Record<string, string> = {
    top: "md:items-start",
    center: "md:items-center",
    bottom: "md:items-end",
    stretch: "md:items-stretch",
  };

  const ratioSplit = (ratio: string): string => {
    if (previewDevice === "mobile") {
      if (stackOnMobile) return "grid-cols-1";
      const keepMap: Record<string, string> = {
        "50_50": "grid-cols-2",
        "60_40": "grid-cols-[3fr_2fr]",
        "40_60": "grid-cols-[2fr_3fr]",
        "70_30": "grid-cols-[7fr_3fr]",
        "30_70": "grid-cols-[3fr_7fr]",
        "33_33_33": "grid-cols-3",
      };
      return keepMap[ratio] || "grid-cols-2";
    }
    if (previewDevice === "tablet") {
      const tabMap: Record<string, string> = {
        "50_50": "grid-cols-2",
        "60_40": "grid-cols-[3fr_2fr]",
        "40_60": "grid-cols-[2fr_3fr]",
        "70_30": "grid-cols-[7fr_3fr]",
        "30_70": "grid-cols-[3fr_7fr]",
        "33_33_33": "grid-cols-3",
      };
      return tabMap[ratio] || "grid-cols-2";
    }
    if (!stackOnMobile) {
      const alwaysMap: Record<string, string> = {
        "50_50": "grid-cols-2",
        "60_40": "grid-cols-[3fr_2fr]",
        "40_60": "grid-cols-[2fr_3fr]",
        "70_30": "grid-cols-[7fr_3fr]",
        "30_70": "grid-cols-[3fr_7fr]",
        "33_33_33": "grid-cols-3",
      };
      return alwaysMap[ratio] || "grid-cols-2";
    }
    const desktopMap: Record<string, string> = {
      "50_50": "grid-cols-1 md:grid-cols-2",
      "60_40": "grid-cols-1 md:grid-cols-[3fr_2fr]",
      "40_60": "grid-cols-1 md:grid-cols-[2fr_3fr]",
      "70_30": "grid-cols-1 md:grid-cols-[7fr_3fr]",
      "30_70": "grid-cols-1 md:grid-cols-[3fr_7fr]",
      "33_33_33": "grid-cols-1 md:grid-cols-3",
    };
    return desktopMap[ratio] || "grid-cols-1 md:grid-cols-2";
  };

  // Empty State Dropzone
  if (elements.length === 0) {
    if (isPreview) {
      return (
        <div className={`w-full ${containerWidthClass} py-8`}>
          <div
            onClick={(e) => {
              e.stopPropagation();
              if (onOpenAddElement) {
                onOpenAddElement(section.id);
              }
            }}
            className="w-full py-12 px-6 rounded-none border-2 border-dashed border-primary/30 hover:border-primary/70 bg-primary/5 hover:bg-primary/10 transition-all cursor-pointer flex flex-col items-center justify-center text-center space-y-3 group"
          >
            <div className="w-10 h-10 rounded-full bg-primary/10 group-hover:bg-primary/20 flex items-center justify-center text-primary transition-transform group-hover:scale-110">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Container is empty</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Click here or use the inspector to add your first element
              </p>
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  // Helper to group consecutive inline elements (e.g. multiple buttons) into a horizontal row
  const renderElementsGrouped = (elems: PageElement[]) => {
    const groups: PageElement[][] = [];
    let currentGroup: PageElement[] = [];
    let currentIsButton = false;

    for (const el of elems) {
      const isInlineBtn =
        el.type === "button" &&
        el.style?.width !== "full" &&
        (el.content as Record<string, unknown>)?.isFullWidth !== true;

      if (isInlineBtn) {
        if (!currentIsButton) {
          if (currentGroup.length > 0) groups.push(currentGroup);
          currentGroup = [el];
          currentIsButton = true;
        } else {
          currentGroup.push(el);
        }
      } else {
        if (currentIsButton) {
          groups.push(currentGroup);
          currentGroup = [el];
          currentIsButton = false;
        } else {
          currentGroup.push(el);
        }
      }
    }
    if (currentGroup.length > 0) groups.push(currentGroup);

    return groups.map((grp, gIdx) => {
      if (grp.length > 1 && grp.every((el) => el.type === "button")) {
        return (
          <div key={`btn-row-${gIdx}`} className="flex flex-wrap items-center gap-3 w-full">
            {grp.map((el) => (
              <ElementRenderer
                key={el.id}
                element={el}
                storeSlug={storeSlug}
                storeName={storeName}
                storeCurrency={storeCurrency}
                products={products}
                collections={collections}
                isPreview={isPreview}
                isSelected={isPreview && selectedElementId === el.id}
                onSelect={(elemId) => onSelectElement?.(section.id, elemId)}
                onOpenAddElement={onOpenAddElement}
                onMoveElement={onMoveElement}
                onUpdateElement={onUpdateElement}
                theme={theme}
                sectionId={section.id}
              />
            ))}
          </div>
        );
      }
      return grp.map((el) => (
        <ElementRenderer
          key={el.id}
          element={el}
          storeSlug={storeSlug}
          storeName={storeName}
          storeCurrency={storeCurrency}
          products={products}
          collections={collections}
          isPreview={isPreview}
          isSelected={isPreview && selectedElementId === el.id}
          onSelect={(elemId) => onSelectElement?.(section.id, elemId)}
          onOpenAddElement={onOpenAddElement}
          onMoveElement={onMoveElement}
          onUpdateElement={onUpdateElement}
          theme={theme}
          sectionId={section.id}
        />
      ));
    });
  };

  const renderElement = (el: PageElement) => (
    <ElementRenderer
      key={el.id}
      element={el}
      storeSlug={storeSlug}
      storeName={storeName}
      storeCurrency={storeCurrency}
      products={products}
      collections={collections}
      isPreview={isPreview}
      isSelected={isPreview && selectedElementId === el.id}
      onSelect={(elemId) => onSelectElement?.(section.id, elemId)}
      onOpenAddElement={onOpenAddElement}
      onMoveElement={onMoveElement}
      onUpdateElement={onUpdateElement}
      theme={theme}
      sectionId={section.id}
    />
  );

  // Layout mode implementation
  const renderLayoutContent = () => {
    switch (layout.mode) {
      case "auto": {
        const mediaElements = elements.filter((el) => el.type === "image" || el.type === "video");
        const contentElements = elements.filter((el) => el.type !== "image" && el.type !== "video");

        // Case 1: Mixed Media and Content elements (e.g. Hero, Brand Story, Editorial)
        if (mediaElements.length > 0 && contentElements.length > 0) {
          const firstMediaIdx = elements.findIndex((el) => el.type === "image" || el.type === "video");
          const firstContentIdx = elements.findIndex((el) => el.type !== "image" && el.type !== "video");
          const mediaIsFirst = firstMediaIdx !== -1 && firstContentIdx !== -1 && firstMediaIdx < firstContentIdx;

          const ratio = layout.columnsRatio || "50_50";
          const vAlignClass = vAlignClasses[layout.verticalAlignment || "center"] || "items-center";

          const contentOrderClass = layout.reverseOnMobile
            ? previewDevice === "mobile"
              ? "order-2"
              : "order-2 md:order-none"
            : "";
          const mediaOrderClass = layout.reverseOnMobile
            ? previewDevice === "mobile"
              ? "order-1"
              : "order-1 md:order-none"
            : "";

          const contentCol = (
            <div
              key="content-col"
              className={`flex flex-col w-full min-w-0 ${gapClass} ${
                hAlignClasses[layout.horizontalAlignment || "left"] || "items-start"
              } ${contentOrderClass}`}
            >
              {renderElementsGrouped(contentElements)}
            </div>
          );

          const mediaCol = (
            <div
              key="media-col"
              className={`flex flex-col w-full min-w-0 justify-center items-center ${mediaOrderClass}`}
            >
              {mediaElements.map(renderElement)}
            </div>
          );

          return (
            <div
              className={`w-full grid ${ratioSplit(ratio)} ${gapClass} ${vAlignClass}`}
            >
              {mediaIsFirst ? [mediaCol, contentCol] : [contentCol, mediaCol]}
            </div>
          );
        }

        // Case 2: Elements with explicit fractional widths (e.g. half, third, two_thirds)
        const hasFractionalWidth = elements.some(
          (el) => el.style?.width && el.style.width !== "full" && el.style.width !== "auto",
        );
        if (hasFractionalWidth) {
          const getColSpan = (width?: string, alignSelf?: string) => {
            const isCenter = alignSelf === "center";
            const isEnd = alignSelf === "end";

            if (previewDevice === "mobile") {
              if (!stackOnMobile) {
                if (width === "half") return "col-span-6";
                if (width === "third") return "col-span-4";
                if (width === "two_thirds") return "col-span-8";
                if (width === "auto") return "col-auto";
              }
              return "col-span-12";
            }

            if (previewDevice === "tablet") {
              switch (width) {
                case "half":
                  return isCenter ? "col-span-6 col-start-4" : isEnd ? "col-span-6 col-start-7" : "col-span-6";
                case "third":
                  return isCenter ? "col-span-4 col-start-5" : isEnd ? "col-span-4 col-start-9" : "col-span-4";
                case "two_thirds":
                  return isCenter ? "col-span-8 col-start-3" : isEnd ? "col-span-8 col-start-5" : "col-span-8";
                case "auto":
                  return "col-auto";
                case "full":
                default:
                  return "col-span-12";
              }
            }

            if (!stackOnMobile) {
              switch (width) {
                case "half":
                  return isCenter ? "col-span-6 col-start-4" : isEnd ? "col-span-6 col-start-7" : "col-span-6";
                case "third":
                  return isCenter ? "col-span-4 col-start-5" : isEnd ? "col-span-4 col-start-9" : "col-span-4";
                case "two_thirds":
                  return isCenter ? "col-span-8 col-start-3" : isEnd ? "col-span-8 col-start-5" : "col-span-8";
                case "auto":
                  return "col-auto";
                case "full":
                default:
                  return "col-span-12";
              }
            }

            switch (width) {
              case "half":
                if (isCenter) return "col-span-12 md:col-span-6 md:col-start-4";
                if (isEnd) return "col-span-12 md:col-span-6 md:col-start-7";
                return "col-span-12 md:col-span-6";
              case "third":
                if (isCenter) return "col-span-12 sm:col-span-6 md:col-span-4 md:col-start-5";
                if (isEnd) return "col-span-12 sm:col-span-6 md:col-span-4 md:col-start-9";
                return "col-span-12 sm:col-span-6 md:col-span-4";
              case "two_thirds":
                if (isCenter) return "col-span-12 md:col-span-8 md:col-start-3";
                if (isEnd) return "col-span-12 md:col-span-8 md:col-start-5";
                return "col-span-12 md:col-span-8";
              case "auto":
                return "col-span-12 md:col-auto";
              case "full":
              default:
                return "col-span-12";
            }
          };

          return (
            <div
              className={`w-full grid grid-cols-12 ${gapClass} ${
                vAlignClasses[layout.verticalAlignment || "center"] || ""
              }`}
            >
              {elements.map((el) => (
                <div key={el.id} className={`min-w-0 ${getColSpan(el.style?.width, el.style?.alignSelf)}`}>
                  <ElementRenderer
                    element={{
                      ...el,
                      style: {
                        ...el.style,
                        width: "full",
                      },
                    }}
                    storeSlug={storeSlug}
                    storeName={storeName}
                    storeCurrency={storeCurrency}
                    products={products}
                    collections={collections}
                    isPreview={isPreview}
                    isSelected={isPreview && selectedElementId === el.id}
                    onSelect={(elemId) => onSelectElement?.(section.id, elemId)}
                    onOpenAddElement={onOpenAddElement}
                    onMoveElement={onMoveElement}
                    onUpdateElement={onUpdateElement}
                    theme={theme}
                    sectionId={section.id}
                  />
                </div>
              ))}
            </div>
          );
        }

        // Case 3: Default clean vertical flow
        return (
          <div
            className={`flex flex-col w-full min-w-0 ${gapClass} ${
              hAlignClasses[layout.horizontalAlignment || "left"] || "items-start"
            }`}
          >
            {renderElementsGrouped(elements)}
          </div>
        );
      }

      case "row": {
        const rowDirClass =
          previewDevice === "mobile"
            ? stackOnMobile
              ? "flex-col items-stretch"
              : "flex-row"
            : previewDevice === "tablet"
              ? "flex-row"
              : stackOnMobile
                ? `flex-col md:flex-row items-stretch ${mdVAlignClasses[layout.verticalAlignment || "center"] || "md:items-center"}`
                : `flex-row ${vAlignClasses[layout.verticalAlignment || "center"] || "items-center"}`;
        const rowVAlign =
          previewDevice === "mobile"
            ? stackOnMobile
              ? ""
              : vAlignClasses[layout.verticalAlignment || "center"] || ""
            : previewDevice === "tablet"
              ? vAlignClasses[layout.verticalAlignment || "center"] || ""
              : "";
        return (
          <RowStackingContext.Provider value={stackOnMobile ? "stack-column" : "keep-row"}>
            <div
              className={`flex flex-wrap w-full min-w-0 ${gapClass} ${rowDirClass} ${
                hAlignClasses[layout.horizontalAlignment || "left"] || ""
              } ${rowVAlign}`}
            >
              {elements.map(renderElement)}
            </div>
          </RowStackingContext.Provider>
        );
      }

      case "columns-2": {
        const ratio = layout.columnsRatio || "50_50";
        const mediaElements = elements.filter((el) => el.type === "image" || el.type === "video");
        const contentElements = elements.filter((el) => el.type !== "image" && el.type !== "video");

        if (mediaElements.length > 0 && contentElements.length > 0) {
          const firstMediaIdx = elements.findIndex((el) => el.type === "image" || el.type === "video");
          const firstContentIdx = elements.findIndex((el) => el.type !== "image" && el.type !== "video");
          const mediaIsFirst = firstMediaIdx !== -1 && firstContentIdx !== -1 && firstMediaIdx < firstContentIdx;

          const contentOrderClass = layout.reverseOnMobile
            ? previewDevice === "mobile"
              ? "order-2"
              : "order-2 md:order-none"
            : "";
          const mediaOrderClass = layout.reverseOnMobile
            ? previewDevice === "mobile"
              ? "order-1"
              : "order-1 md:order-none"
            : "";

          const contentCol = (
            <div
              key="content-col"
              className={`flex flex-col w-full min-w-0 ${gapClass} ${
                hAlignClasses[layout.horizontalAlignment || "left"] || "items-start"
              } ${contentOrderClass}`}
            >
              {renderElementsGrouped(contentElements)}
            </div>
          );

          const mediaCol = (
            <div
              key="media-col"
              className={`flex flex-col w-full min-w-0 justify-center items-center ${mediaOrderClass}`}
            >
              {mediaElements.map(renderElement)}
            </div>
          );

          return (
            <div
              className={`grid w-full min-w-0 ${ratioSplit(ratio)} ${gapClass} ${
                vAlignClasses[layout.verticalAlignment || "center"] || "items-center"
              }`}
            >
              {mediaIsFirst ? [mediaCol, contentCol] : [contentCol, mediaCol]}
            </div>
          );
        }

        return (
          <div
            className={`grid w-full min-w-0 ${ratioSplit(ratio)} ${gapClass} ${
              vAlignClasses[layout.verticalAlignment || "top"] || "items-start"
            }`}
          >
            {elements.map(renderElement)}
          </div>
        );
      }

      case "columns-3": {
        const cols3Class =
          previewDevice === "mobile"
            ? stackOnMobile
              ? "grid-cols-1"
              : "grid-cols-3"
            : previewDevice === "tablet"
              ? "grid-cols-2"
              : stackOnMobile
                ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                : "grid-cols-3";
        return (
          <div
            className={`grid w-full min-w-0 ${cols3Class} ${gapClass} ${
              vAlignClasses[layout.verticalAlignment || "top"] || "items-start"
            }`}
          >
            {elements.map(renderElement)}
          </div>
        );
      }

      case "grid": {
        const cols = layout.gridColumns || 3;
        const gridColsClass = (() => {
          if (previewDevice === "mobile") {
            if (stackOnMobile || cols === 1) return "grid-cols-1";
            return cols === 2 ? "grid-cols-2" : cols === 4 ? "grid-cols-2" : "grid-cols-2";
          }
          if (previewDevice === "tablet") {
            return cols === 1 ? "grid-cols-1" : "grid-cols-2";
          }
          if (!stackOnMobile) {
            return cols === 1
              ? "grid-cols-1"
              : cols === 2
                ? "grid-cols-2"
                : cols === 4
                  ? "grid-cols-2 lg:grid-cols-4"
                  : "grid-cols-2 lg:grid-cols-3";
          }
          return cols === 1
            ? "grid-cols-1"
            : cols === 2
              ? "grid-cols-1 md:grid-cols-2"
              : cols === 4
                ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-4"
                : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
        })();
        return (
          <div className={`grid w-full min-w-0 ${gridColsClass} ${gapClass}`}>
            {elements.map(renderElement)}
          </div>
        );
      }

      case "stack":
      default:
        return (
          <div
            className={`flex flex-col w-full min-w-0 ${gapClass} ${
              hAlignClasses[layout.horizontalAlignment || "left"] || "items-start"
            }`}
          >
            {elements.map(renderElement)}
          </div>
        );
    }
  };

  return (
    <SectionStackingContext.Provider value={layout.stackOnMobile}>
    <ElementSelectionContext.Provider value={isPreview ? (selectedElementId ?? null) : null}>
    <div className={`w-full min-w-0 ${containerWidthClass}`}>
      {renderLayoutContent()}
      {isPreview && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setIsBottomDropOver(true);
          }}
          onDragLeave={() => setIsBottomDropOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsBottomDropOver(false);
            try {
              const raw = e.dataTransfer.getData("application/calcart-element");
              if (!raw) return;
              const data = JSON.parse(raw);
              if (data.elementId && onMoveElement) {
                const lastEl = elements[elements.length - 1];
                if (lastEl && lastEl.id !== data.elementId) {
                  onMoveElement(section.id, data.elementId, lastEl.id, "after");
                }
              }
            } catch {
              // Ignore invalid drag data
            }
          }}
          className={`w-full transition-all flex items-center justify-center my-2 ${
            isBottomDropOver
              ? "h-12 border-2 border-dashed border-primary bg-primary/10 rounded-none"
              : "h-3 hover:h-6 opacity-0 hover:opacity-100"
          }`}
        >
          {isBottomDropOver && (
            <span className="text-xs text-primary font-semibold">Drop here to place at bottom</span>
          )}
        </div>
      )}
    </div>
    </ElementSelectionContext.Provider>
    </SectionStackingContext.Provider>
  );
}
