/** Fase da saga em que o pedido falhou — metadado para UI/monitor. */
export enum OrderFailurePhase {
  INVENTORY = 'INVENTORY',
  PAYMENT = 'PAYMENT',
}
