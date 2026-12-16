export function getMoneyFormatted(money: number, currency = "BRL"): string {
  const rounded = Math.ceil(money * 100) / 100;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
  }).format(rounded);
}

export function formatCents(cents: number): string {
  return getMoneyFormatted(cents / 100);
}
