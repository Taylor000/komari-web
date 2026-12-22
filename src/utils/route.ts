export type Carrier = "telecom" | "unicom" | "mobile";
export type RouteMap = Partial<{ [carrier in Carrier]: string }>;

export const CARRIERS: Carrier[] = ["telecom", "unicom", "mobile"];

const PREMIUM_LABELS = ["CN2 GIA", "CN2 GT", "CTGNet", "9929", "CMIN2"];

/** 可手动选择的线路，前半为优质线路 */
export const ROUTE_LABELS = [
  ...PREMIUM_LABELS,
  "163",
  "4837",
  "CUG",
  "CMI",
  "CMNET",
];

/** 取某运营商的回程线路：手动优先，其次自动探测 */
export function resolveRoute(
  carrier: Carrier,
  auto?: RouteMap,
  manual?: RouteMap,
) {
  const label = manual?.[carrier] || auto?.[carrier];
  if (!label) return null;
  return {
    label,
    short: label.replace(/^CN2 /, ""),
    premium: PREMIUM_LABELS.includes(label),
    manual: Boolean(manual?.[carrier]),
  };
}
