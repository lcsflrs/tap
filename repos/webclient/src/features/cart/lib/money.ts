/** Parses catalog `valor` strings like `R$5,50` / `R$ 12,00` into cents. */
export function parseBrlToCents(valor: string): number {
  const normalized = valor.replace(/[^\d,]/g, "").replace(",", ".");
  const reais = Number.parseFloat(normalized);
  if (!Number.isFinite(reais)) return 0;
  return Math.round(reais * 100);
}

export function formatCentsToBrl(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
