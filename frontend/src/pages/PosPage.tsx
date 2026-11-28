import { useState } from "react";
import { Minus, Package, Plus, Search, Send, ShoppingBag, Trash2, Utensils } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductImage } from "@/components/ui/ProductImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { productLook, TABLES } from "@/config/presentation";
import { canAddOne, cartTotal, cartUnits, consumption, packagingIdOf } from "@/domain/calculations";
import { destinationLabel, money } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import type { OrderMode, ProductCategory } from "@/types/domain";

type CatalogFilter = "todos" | ProductCategory;
const filters: { id: CatalogFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "platos", label: "Platos de la casa" },
  { id: "bebidas", label: "Bebidas" },
];

export function PosPage() {
  const { state, actions } = useApp();
  const { notify } = useUi();
  const { products, stock } = state;
  const packagingId = packagingIdOf(stock);
  const [filter, setFilter] = useState<CatalogFilter>("todos");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<OrderMode>("mesa");
  const [table, setTable] = useState(TABLES[1]);
  const [customerName, setCustomerName] = useState("");
  const [customerNit, setCustomerNit] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canAdd = (productId: string) =>
    canAddOne(cart, productId, mode, products, stock, packagingId);
  const setQty = (id: string, delta: number) =>
    setCart((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      const { [id]: _, ...rest } = prev;
      return next ? { ...rest, [id]: next } : rest;
    });

  const total = cartTotal(cart, products);
  const units = cartUnits(cart);
  const packaging = packagingId
    ? consumption(cart, mode, products, packagingId)[packagingId] || 0
    : 0;
  const nitValid = customerNit === "" || /^\d{1,13}$/.test(customerNit);
  const visible = products.filter(
    (p) =>
      (filter === "todos" || p.category === filter) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  async function confirm() {
    setSubmitting(true);
    const receipt = await actions.createOrder({
      mode,
      table: mode === "mesa" ? table : null,
      customerName: customerName.trim() || undefined,
      customerNit: customerNit ? Number(customerNit) : null,
      items: cart,
    });
    setSubmitting(false);
    if (receipt) {
      setCart({});
      setCustomerName("");
      setCustomerNit("");
      const stations = receipt.areas.map((s) => (s === "cocina" ? "Cocina" : "Barra")).join(" y ");
      notify(
        `Pedido #${receipt.id} (${destinationLabel(receipt.mode, receipt.table)}) enviado a ${stations}.`,
      );
    }
  }

  return (
    <>
      <SectionHeading
        title="Un buen pedido empieza aquí."
        subtitle="De la mesa a cocina y barra, sin perder ningún detalle."
        actions={
          <Badge tone="cream">
            <i className="dot" />
            Turno abierto
          </Badge>
        }
      />
      <div className="pos-layout">
        <section>
          <div className="catalog-toolbar">
            <div className="tabs" role="tablist" aria-label="Categorías">
              {filters.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={filter === f.id}
                  className={filter === f.id ? "active" : ""}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="search">
              <Search size={17} />
              <input
                aria-label="Buscar producto"
                placeholder="Buscar un antojo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="product-grid">
            {visible.map((p) => {
              const available = canAddOne({}, p.id, mode, products, stock, packagingId);
              const addable = canAdd(p.id);
              const look = productLook(p);
              return (
                <article className="product-card" key={p.id}>
                  <div className={`product-photo ${look.slug}`}>
                    <ProductImage product={p} large />
                    <Badge tone={available ? "green" : "red"}>
                      {available ? "Disponible" : "Agotado"}
                    </Badge>
                  </div>
                  <div className="product-info">
                    <small>{p.area === "cocina" ? "DE NUESTRA COCINA" : "DE NUESTRA BARRA"}</small>
                    <h3>{p.name}</h3>
                    <p>{look.description}</p>
                    <div>
                      <b>Bs {money(p.price)}</b>
                      <button
                        className="add-product"
                        aria-label={`Agregar ${p.name}`}
                        title={addable ? undefined : "Insumos insuficientes para otra unidad"}
                        disabled={!addable}
                        onClick={() => setQty(p.id, 1)}
                      >
                        <Plus size={19} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {!visible.length && (
              <EmptyState
                text={
                  products.length
                    ? "No hay productos que coincidan con la búsqueda."
                    : "No hay productos registrados en el catálogo."
                }
              />
            )}
          </div>
        </section>

        <aside className="card order-panel">
          <div className="card-heading">
            <h2>Nuevo pedido</h2>
            <ShoppingBag size={20} />
          </div>
          <span className="field-label" id="mode-label">
            Modalidad del pedido
          </span>
          <div className="tabs mode-toggle" role="radiogroup" aria-labelledby="mode-label">
            {(
              [
                { id: "mesa", label: "En mesa", icon: <Utensils size={14} /> },
                { id: "para_llevar", label: "Para llevar", icon: <Package size={14} /> },
              ] as const
            ).map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={mode === o.id}
                className={mode === o.id ? "active" : ""}
                onClick={() => setMode(o.id)}
              >
                {o.icon}
                {o.label}
              </button>
            ))}
          </div>
          {mode === "mesa" && (
            <>
              <label className="field-label" htmlFor="pos-table">
                ¿En qué mesa lo servimos?
              </label>
              <select
                id="pos-table"
                className="input"
                value={table}
                onChange={(e) => setTable(e.target.value)}
              >
                {TABLES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </>
          )}
          <div className="customer-fields">
            <label>
              <span className="field-label">Cliente (opcional)</span>
              <input
                className="input"
                maxLength={20}
                placeholder="S/N"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </label>
            <label>
              <span className="field-label">NIT / CI (opcional)</span>
              <input
                className="input"
                inputMode="numeric"
                placeholder="0"
                aria-invalid={!nitValid}
                value={customerNit}
                onChange={(e) => setCustomerNit(e.target.value.replace(/\s/g, ""))}
              />
            </label>
          </div>
          {!nitValid && (
            <p className="field-error">El NIT/CI solo admite números (hasta 13 dígitos).</p>
          )}

          <div className="order-items">
            {products
              .filter((p) => cart[p.id] > 0)
              .map((p) => (
                <div className="cart-item" key={p.id}>
                  <div>
                    <b>{p.name}</b>
                    <span>
                      {cart[p.id]} × Bs {money(p.price)} = Bs {money(p.price * cart[p.id])}
                    </span>
                  </div>
                  <div className="quantity">
                    <button aria-label={`Quitar ${p.name}`} onClick={() => setQty(p.id, -1)}>
                      <Minus size={13} />
                    </button>
                    <span aria-live="polite">{cart[p.id]}</span>
                    <button
                      aria-label={`Sumar ${p.name}`}
                      disabled={!canAdd(p.id)}
                      onClick={() => setQty(p.id, 1)}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              ))}
            {!units && <EmptyState text="Elige los favoritos de tu cliente para empezar." />}
          </div>
          {units > 0 && (
            <button className="text-btn clear-cart" onClick={() => setCart({})}>
              <Trash2 size={14} />
              Vaciar pedido
            </button>
          )}
          {mode === "para_llevar" && (
            <div className="inline-notice">
              <Package size={16} />
              <span>{packaging} envases · Solo para platos, sin recargo al cliente</span>
            </div>
          )}
          <div className="order-total">
            <span>
              Total del pedido{units ? ` · ${units} ${units === 1 ? "producto" : "productos"}` : ""}
            </span>
            <strong>Bs {money(total)}</strong>
          </div>
          <button
            className="btn primary full"
            disabled={!units || submitting || !nitValid}
            onClick={confirm}
          >
            <Send size={17} />
            {submitting ? "Enviando..." : "Confirmar y enviar pedido"}
          </button>
          <p className="fine-print">
            El inventario se descuenta al confirmar.
            <br />
            Platos a Cocina · Bebidas a Barra
          </p>
        </aside>
      </div>
    </>
  );
}
