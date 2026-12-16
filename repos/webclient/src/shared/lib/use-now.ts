import { useEffect, useState } from "react";

/**
 * Relógio reativo: retorna `Date.now()` mas atualiza em intervalo regular,
 * forçando re-render dos componentes que usam esse valor (ex.: para mostrar
 * "há Xs atrás"). Evita chamar `Date.now()` direto durante render — que é
 * impuro e proibido pelo plugin `react-hooks/purity`.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
