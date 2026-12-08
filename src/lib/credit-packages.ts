export interface CreditPackage {
  id: string;
  label: string;
  amountCentavos: number;
  creditsCentavos: number;
}

export const CREDIT_PACKAGES: readonly CreditPackage[] = [
  { id: "credits-100", label: "₱100 credits", amountCentavos: 10_000, creditsCentavos: 10_000 },
  { id: "credits-300", label: "₱300 credits", amountCentavos: 30_000, creditsCentavos: 30_000 },
  { id: "credits-500", label: "₱500 credits", amountCentavos: 50_000, creditsCentavos: 50_000 },
  { id: "credits-1000", label: "₱1,000 credits", amountCentavos: 100_000, creditsCentavos: 100_000 },
  { id: "credits-2500", label: "₱2,500 credits", amountCentavos: 250_000, creditsCentavos: 250_000 },
];

export function getCreditPackage(packageId: string) {
  return CREDIT_PACKAGES.find((creditPackage) => creditPackage.id === packageId);
}
