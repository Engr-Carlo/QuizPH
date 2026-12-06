export const FREE_MONTHLY_CREDIT_CENTAVOS = 10_000;
export const FREE_CREDIT_CAP_CENTAVOS = 30_000;

export function getManilaMonthKey(date = new Date()) {
  const manilaTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  return `${manilaTime.getUTCFullYear()}-${String(
    manilaTime.getUTCMonth() + 1,
  ).padStart(2, "0")}`;
}
