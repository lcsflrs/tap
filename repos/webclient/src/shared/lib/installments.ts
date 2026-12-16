export function getInterestTax(installments: number): number {
  switch (installments) {
    case 1:
      return 0;
    case 2:
      return 0.025;
    case 3:
      return 0.05;
    default:
      return 0;
  }
}

export function getOurServiceTax(installments: number): number {
  void installments;
  return 0;
}

export function getTotalByInstallments(
  total: number,
  installments: number,
): number {
  return (
    ((total +
      total * getOurServiceTax(installments) +
      getInterestTax(installments) * total) /
      installments) *
    installments
  );
}

export function getInterestValue(total: number, installments: number): number {
  if (installments === 1) return 0;
  return getTotalByInstallments(total, installments) - total;
}
