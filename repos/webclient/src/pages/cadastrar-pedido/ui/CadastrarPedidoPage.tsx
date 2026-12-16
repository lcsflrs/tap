import { useId, useState } from "react";
import { toast } from "@/shared/lib/toast";
import type { CreatedOrderDto, OrderFormPayload, OrderItemForm } from "@/entities/order/model/types";
import { orderStatusLabel } from "@/features/monitor/lib/event-labels";
import {
  buildRandomOrderPayload,
  mapOrderFormToCreateInput,
  useCreateOrder,
} from "@/features/order/create-order";
import "../cadastrar-pedido.css";

const RANDOM_ORDER_MAX = 500;

type CreateOrderOnceResult =
  | { ok: true; order: CreatedOrderDto }
  | { ok: false; message: string };

interface OrderItemDraft {
  productId: string;
  productName: string;
  priceInReais: string;
  quantity: string;
}

const emptyDraft = (): OrderItemDraft => ({
  productId: "",
  productName: "",
  priceInReais: "",
  quantity: "1",
});

function reaisToCents(value: string): number {
  return Math.round(parseFloat(value.replace(",", ".")) * 100);
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function validateDraft(draft: OrderItemDraft): string | null {
  if (!draft.productId.trim()) return "Informe o ID do produto.";
  if (!draft.productName.trim()) return "Informe o nome do produto.";
  const price = parseFloat(draft.priceInReais.replace(",", "."));
  if (isNaN(price) || price <= 0) return "Preço deve ser maior que R$ 0,00.";
  const qty = parseInt(draft.quantity, 10);
  if (isNaN(qty) || qty <= 0) return "Quantidade deve ser maior que 0.";
  return null;
}

export function CadastrarPedidoPage() {
  const formId = useId();
  const { createOrder, loading: submitting } = useCreateOrder();

  const [customerId, setCustomerId] = useState<string>("");
  const [shopId, setShopId] = useState<string>("");
  const [installments, setInstallments] = useState<1 | 2 | 3>(1);
  const [items, setItems] = useState<OrderItemForm[]>([]);
  const [draft, setDraft] = useState<OrderItemDraft>(emptyDraft());
  const [draftError, setDraftError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<CreatedOrderDto | null>(
    null,
  );
  const [randomOrderCount, setRandomOrderCount] = useState("1");
  const [randomSubmitting, setRandomSubmitting] = useState(false);

  const totalInCents = items.reduce(
    (sum, item) => sum + item.productPriceInCents * item.quantity,
    0,
  );

  function addItem() {
    const error = validateDraft(draft);
    if (error) {
      setDraftError(error);
      return;
    }
    setDraftError(null);

    const priceInCents = reaisToCents(draft.priceInReais);
    const sid = parseInt(shopId, 10);

    setItems((prev) => [
      ...prev,
      {
        shopProduct: {
          id: draft.productId.trim(),
          name: draft.productName.trim(),
          shopId: sid,
          priceInCents,
        },
        quantity: parseInt(draft.quantity, 10),
        productPriceInCents: priceInCents,
      },
    ]);

    setDraft(emptyDraft());
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function createOrderOnce(
    payload: OrderFormPayload,
  ): Promise<CreateOrderOnceResult> {
    const input = {
      ...mapOrderFormToCreateInput(payload),
      // Uma chave por pedido: se a mutation for reenviada, o backend devolve
      // o mesmo pedido em vez de criar outro.
      idempotencyKey: crypto.randomUUID(),
    };
    try {
      const result = await createOrder({ variables: { input } });
      if (result.error) {
        return { ok: false, message: result.error.message };
      }
      const order = result.data?.createOrder;
      if (order) {
        return { ok: true, order };
      }
      return { ok: false, message: "Resposta sem pedido." };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Não foi possível cadastrar o pedido.",
      };
    }
  }

  async function commitOrder(payload: OrderFormPayload) {
    setSubmitError(null);
    const outcome = await createOrderOnce(payload);
    if (!outcome.ok) {
      setSubmitError(outcome.message);
      return;
    }
    setCreatedOrder(outcome.order);
    setSubmitted(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!customerId || isNaN(Number(customerId))) {
      setSubmitError("Informe um ID de cliente válido.");
      return;
    }
    if (!shopId || isNaN(Number(shopId))) {
      setSubmitError("Informe um ID de loja válido.");
      return;
    }
    if (items.length === 0) {
      setSubmitError("Adicione ao menos um item ao pedido.");
      return;
    }

    const payload: OrderFormPayload = {
      customerId: parseInt(customerId, 10),
      shopId: parseInt(shopId, 10),
      items,
      installments,
    };

    await commitOrder(payload);
  }

  async function handleRandomOrder() {
    const parsed = parseInt(randomOrderCount, 10);
    const count = Number.isFinite(parsed) ? Math.max(1, parsed) : 1;
    if (count > RANDOM_ORDER_MAX) {
      toast.error(`No máximo ${RANDOM_ORDER_MAX} pedidos por vez.`);
      return;
    }

    setRandomSubmitting(true);
    try {
      for (let i = 0; i < count; i++) {
        const outcome = await createOrderOnce(buildRandomOrderPayload());
        if (!outcome.ok) {
          toast.error(outcome.message);
          return;
        }
      }
      toast.success(
        count === 1
          ? "Pedido aleatório cadastrado."
          : `${count} pedidos aleatórios cadastrados.`,
      );
    } finally {
      setRandomSubmitting(false);
    }
  }

  function resetForm() {
    setCustomerId("");
    setShopId("");
    setInstallments(1);
    setItems([]);
    setDraft(emptyDraft());
    setDraftError(null);
    setSubmitError(null);
    setSubmitted(false);
    setCreatedOrder(null);
  }

  if (submitted && createdOrder) {
    return (
      <div className="cp-page">
        <div className="cp-success">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="cp-success-icon"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="7 12.5 10.5 16 17 9" />
          </svg>
          <h2>Pedido cadastrado!</h2>
          <p className="cp-product-id">Pedido #{createdOrder.id}</p>
          <p>Status: {orderStatusLabel(createdOrder.status)}</p>
          <p>Total: {formatBRL(createdOrder.totalInCents)}</p>
          <p className="cp-product-id" title={createdOrder.correlationId}>
            correlationId: {createdOrder.correlationId.slice(0, 12)}…
          </p>
          <button type="button" className="cp-btn cp-btn--primary" onClick={resetForm}>
            Novo pedido
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cp-page">
      <header className="cp-page-header">
        <h1 className="cp-title">Cadastrar Pedido</h1>
        <div className="cp-header-actions">
          <div className="cp-field cp-field--compact">
            <label htmlFor={`${formId}-random-qty`}>Qtd.</label>
            <input
              id={`${formId}-random-qty`}
              type="number"
              min={1}
              max={RANDOM_ORDER_MAX}
              value={randomOrderCount}
              disabled={submitting || randomSubmitting}
              onChange={(e) => setRandomOrderCount(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="cp-btn cp-btn--secondary"
            disabled={submitting || randomSubmitting}
            onClick={() => void handleRandomOrder()}
          >
            {randomSubmitting ? "Enviando…" : "Inserir pedido aleatório"}
          </button>
        </div>
      </header>

      <form
        id={`${formId}-form`}
        className="cp-form"
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
      >
        <fieldset className="cp-fieldset">
          <legend className="cp-legend">Identificação</legend>
          <div className="cp-row">
            <div className="cp-field">
              <label htmlFor={`${formId}-customer`}>ID do Cliente</label>
              <input
                id={`${formId}-customer`}
                type="number"
                min={1}
                placeholder="ex: 42"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor={`${formId}-shop`}>ID da Loja</label>
              <input
                id={`${formId}-shop`}
                type="number"
                min={1}
                placeholder="ex: 7"
                value={shopId}
                onChange={(e) => setShopId(e.target.value)}
                required
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="cp-fieldset">
          <legend className="cp-legend">Itens do Pedido</legend>

          <div className="cp-item-draft">
            <div className="cp-row cp-row--4">
              <div className="cp-field">
                <label htmlFor={`${formId}-pid`}>ID do Produto</label>
                <input
                  id={`${formId}-pid`}
                  type="text"
                  placeholder="ex: prod-001"
                  value={draft.productId}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, productId: e.target.value }))
                  }
                />
              </div>
              <div className="cp-field">
                <label htmlFor={`${formId}-pname`}>Nome do Produto</label>
                <input
                  id={`${formId}-pname`}
                  type="text"
                  placeholder="ex: Camiseta G"
                  value={draft.productName}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, productName: e.target.value }))
                  }
                />
              </div>
              <div className="cp-field">
                <label htmlFor={`${formId}-price`}>Preço unitário (R$)</label>
                <input
                  id={`${formId}-price`}
                  type="text"
                  inputMode="decimal"
                  placeholder="ex: 49,90"
                  value={draft.priceInReais}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, priceInReais: e.target.value }))
                  }
                />
              </div>
              <div className="cp-field">
                <label htmlFor={`${formId}-qty`}>Qtd.</label>
                <input
                  id={`${formId}-qty`}
                  type="number"
                  min={1}
                  value={draft.quantity}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, quantity: e.target.value }))
                  }
                />
              </div>
            </div>

            {draftError && <p className="cp-error">{draftError}</p>}

            <button
              type="button"
              className="cp-btn cp-btn--secondary"
              onClick={addItem}
            >
              + Adicionar item
            </button>
          </div>

          {items.length > 0 && (
            <table className="cp-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Preço unit.</th>
                  <th>Qtd.</th>
                  <th>Subtotal</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={i}>
                    <td>
                      <span className="cp-product-name">
                        {item.shopProduct.name}
                      </span>
                      <span className="cp-product-id">
                        {item.shopProduct.id}
                      </span>
                    </td>
                    <td>{formatBRL(item.productPriceInCents)}</td>
                    <td>{item.quantity}</td>
                    <td>
                      {formatBRL(item.productPriceInCents * item.quantity)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cp-btn-remove"
                        onClick={() => removeItem(i)}
                        aria-label={`Remover ${item.shopProduct.name}`}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="cp-total-label">
                    Total
                  </td>
                  <td className="cp-total-value" colSpan={2}>
                    {formatBRL(totalInCents)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </fieldset>

        <fieldset className="cp-fieldset">
          <legend className="cp-legend">Pagamento</legend>
          <div className="cp-field cp-field--inline">
            <label htmlFor={`${formId}-installments`}>Parcelas</label>
            <div className="cp-installments">
              {([1, 2, 3] as const).map((n) => (
                <label key={n} className="cp-radio-label">
                  <input
                    type="radio"
                    name="installments"
                    value={n}
                    checked={installments === n}
                    onChange={() => setInstallments(n)}
                  />
                  {n}x{" "}
                  {totalInCents > 0 && (
                    <span className="cp-installment-value">
                      {formatBRL(Math.ceil(totalInCents / n))}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>
        </fieldset>

        {submitError && (
          <p className="cp-error cp-error--global">{submitError}</p>
        )}

        <div className="cp-actions">
          <button
            type="submit"
            className="cp-btn cp-btn--primary"
            disabled={submitting || randomSubmitting}
          >
            {submitting ? "Enviando…" : "Cadastrar pedido"}
          </button>
        </div>
      </form>
    </div>
  );
}
