const BOROUGHS = ["Manhattan", "Bronx", "Brooklyn", "Queens", "Staten Island"];

/**
 * Lot numbers arrive as "3001747501", "3001747501.00000000", or as separate
 * borough, block and lot. Everything becomes ten digits: one for the borough,
 * five for the block, four for the lot.
 */
export function lotIdFromNumber(value: string | undefined) {
  const digits = value?.split(".")[0].trim();
  return digits && /^[1-5]\d{9}$/.test(digits) && !/^.0{5}/.test(digits) ? digits : undefined;
}

export function lotIdFromParts(borough: string, block?: string, lot?: string) {
  const code = /^[1-5]$/.test(borough)
    ? borough
    : String(BOROUGHS.findIndex((name) => name.toLowerCase() === borough.toLowerCase()) + 1);
  if (!block || !lot) return undefined;
  return lotIdFromNumber(code + block.trim().padStart(5, "0") + lot.trim().padStart(4, "0"));
}

export function splitLotId(lotId: string) {
  return {
    borough: lotId[0],
    block: String(Number(lotId.slice(1, 6))),
    lot: String(Number(lotId.slice(6))),
  };
}

export const boroughOf = (lotId: string) => BOROUGHS[Number(lotId[0]) - 1];
