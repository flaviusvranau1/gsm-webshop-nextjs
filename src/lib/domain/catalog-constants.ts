/** Product & stock vocabulary shared by storefront, admin and seeds. */

export const PRODUCT_STATUSES = ["DRAFT", "ACTIV", "ARHIVAT"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const CONDITIONS = ["NOU", "SWAP", "SH", "REFURBISHED"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const GRADES = ["A_PLUS", "A", "B", "C"] as const;
export type Grade = (typeof GRADES)[number];

export const STOCK_UNIT_STATUSES = ["IN_STOC", "REZERVAT", "VANDUT", "RETURNAT"] as const;
export type StockUnitStatus = (typeof STOCK_UNIT_STATUSES)[number];

export const CONDITION_LABELS: Record<Condition, string> = {
  NOU: "Nou",
  SWAP: "Swap (nou, fără accesorii)",
  SH: "Second-hand",
  REFURBISHED: "Refurbished",
};

export const GRADE_LABELS: Record<Grade, string> = {
  A_PLUS: "Grad A+ (ca nou)",
  A: "Grad A (excelent)",
  B: "Grad B (foarte bun)",
  C: "Grad C (bun)",
};

/** Short badge text for product cards. */
export function conditionBadge(condition: string, grade?: string | null): string | null {
  if (condition === "NOU") return null;
  if (condition === "SWAP") return "SWAP";
  if (condition === "SH" || condition === "REFURBISHED") {
    const g = grade ? ` ${grade.replace("_PLUS", "+")}` : "";
    // Badge must match the condition label ("Refurbished" / "Second-hand"),
    // not the different "resigilat" (open-box) claim.
    return condition === "SH" ? `SH${g}` : `REFURBISHED${g}`;
  }
  return null;
}
