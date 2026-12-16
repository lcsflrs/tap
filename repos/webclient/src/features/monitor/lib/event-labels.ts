const EVENT_LABELS: Record<string, string> = {
  "order.created": "Pedido criado",
  "order.inventory-reservation-requested": "Saga: reservar estoque",
  "order.payment-requested": "Saga: processar pagamento",
  "order.inventory-confirmation-requested": "Saga: confirmar estoque",
  "order.inventory-release-requested": "Saga: liberar estoque (compensação)",
  "order.completed": "Pedido concluído",
  "order.failed": "Pedido falhou",
  "inventory.reserved": "Estoque reservado",
  "inventory.failed": "Falha na reserva",
  "inventory.confirmed": "Estoque confirmado",
  "inventory.released": "Estoque liberado",
  "payment.approved": "Pagamento aprovado",
  "payment.failed": "Pagamento recusado",
};

const EVENT_COLORS: Record<string, string> = {
  "order.created": "monitor-event-type--order",
  "order.completed": "monitor-event-type--success",
  "order.failed": "monitor-event-type--error",
  "inventory.failed": "monitor-event-type--error",
  "payment.failed": "monitor-event-type--error",
  "inventory.released": "monitor-event-type--warn",
  "order.inventory-release-requested": "monitor-event-type--warn",
};

export function eventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? eventType;
}

export function eventColorClass(eventType: string): string {
  return EVENT_COLORS[eventType] ?? "";
}

export function orderStatusLabel(status: string): string {
  switch (status) {
    case "PROCESSING":
      return "Em processamento";
    case "COMPLETED":
      return "Concluído";
    case "FAILED":
      return "Falhou";
    default:
      return status;
  }
}
