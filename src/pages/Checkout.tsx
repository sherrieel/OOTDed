import { useEffect, useState } from "react";
import { itemById } from "../data";
import {
  PAYMENT_METHODS,
  availability,
  etaRange,
  newOrderNumber,
  shipByDate,
  totals,
  usd,
  validateAddress,
  type Address,
  type Order,
} from "../commerce";
import { Header, Icon, ItemCrop } from "../components/ui";
import { useStore } from "../store";
import "../commerce.css";

const STEPS = ["Shipping", "Payment", "Review"] as const;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Input({
  label,
  name,
  value,
  error,
  onChange,
  ...rest
}: {
  label: string;
  name: keyof Address;
  value: string;
  error?: string;
  onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "name">) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        name={name}
        value={value}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

export function Checkout({ itemId }: { itemId?: string }) {
  const {
    bag,
    purchased,
    address: saved,
    setAddress,
    paymentId,
    setPaymentId,
    placeOrder,
    heldForMe,
  } = useStore();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Address>(saved);
  const [errors, setErrors] = useState<ReturnType<typeof validateAddress>>({});
  const [processing, setProcessing] = useState(false);
  const [failure, setFailure] = useState(false);
  const [raced, setRaced] = useState(false);
  const [placed, setPlaced] = useState<Order | null>(null);

  // Leave once the order is stored, so the confirmation page reads it from saved state.
  useEffect(() => {
    if (!placed) return;
    const t = setTimeout(() => {
      window.location.hash = `#/order/${placed.id}`;
    }, 80);
    return () => clearTimeout(t);
  }, [placed]);

  const ids = itemId ? [itemId] : bag;
  const checks = ids
    .flatMap((id) => itemById(id) ?? [])
    .map((e) => ({ ...e, av: availability(e.outfit, e.item, purchased, heldForMe) }));
  const buyable = checks.filter((c) => c.av.ok);
  const blocked = checks.filter((c) => !c.av.ok);
  const { groups, subtotal, shipping, total } = totals(buyable);
  const method = PAYMENT_METHODS.find((m) => m.id === paymentId) ?? PAYMENT_METHODS[0];
  const set = (k: keyof Address) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  if (placed) {
    return (
      <>
        <Header title="Checkout" />
        <main className="detail placeholder">
          <h1>Order placed.</h1>
          <p>Taking you to your confirmation…</p>
        </main>
      </>
    );
  }

  if (buyable.length === 0) {
    return (
      <>
        <Header title="Checkout" />
        <main className="detail placeholder">
          <h1>{checks.length ? "No longer available." : "Nothing to check out."}</h1>
          {blocked.length > 0 ? (
            <ul className="blocked-list">
              {blocked.map(({ outfit, item, av }) => (
                <li key={item.id}>
                  <ItemCrop outfit={outfit} item={item} className="piece-thumb" />
                  <div>
                    <strong>{item.name}</strong>
                    <span className="item-meta">{av.reason}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>Your bag is empty. Add a piece to start checkout.</p>
          )}
          <a className="btn btn-primary" href="#/">
            Keep discovering
          </a>
          {bag.length > 0 && (
            <a className="text-btn" href="#/bag">
              Back to bag
            </a>
          )}
        </main>
      </>
    );
  }

  function toPayment() {
    const e = validateAddress(form);
    setErrors(e);
    if (Object.keys(e).length) {
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    setAddress(form);
    setStep(2);
    window.scrollTo(0, 0);
  }

  async function place() {
    setProcessing(true);
    setFailure(false);
    setRaced(false);
    await sleep(1500); // simulated payment authorisation
    const stillAvailable = buyable.filter(
      (c) => availability(c.outfit, c.item, purchased, heldForMe).ok,
    );
    if (stillAvailable.length !== buyable.length) {
      setRaced(true);
      setProcessing(false);
      return;
    }
    if (!method.approves) {
      setFailure(true);
      setProcessing(false);
      window.scrollTo(0, 0);
      return;
    }
    const order: Order = {
      id: `o${Date.now().toString(36)}`,
      number: newOrderNumber(),
      placedAt: new Date().toISOString(),
      lines: buyable.map(({ outfit, item }) => ({
        id: item.id,
        name: item.name,
        brand: item.brand,
        size: item.size,
        price: item.price,
        seller: outfit.seller,
      })),
      subtotal,
      shipping,
      total,
      address: form,
      payment: `${method.label}`,
    };
    placeOrder(order);
    setPlaced(order);
  }

  const summary = (
    <aside className="order-summary" aria-label="Order summary">
      <h2>Order summary</h2>
      <ul>
        {buyable.map(({ outfit, item }) => (
          <li key={item.id}>
            <ItemCrop outfit={outfit} item={item} className="piece-thumb" />
            <div>
              <strong>{item.name}</strong>
              <span className="item-meta">
                {item.brand} · Size {item.size}
              </span>
              <span className="item-meta">{outfit.seller}</span>
            </div>
            <b>{usd(item.price)}</b>
          </li>
        ))}
      </ul>
      <dl className="totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{usd(subtotal)}</dd>
        </div>
        <div>
          <dt>
            Shipping ({groups.length} {groups.length === 1 ? "shipment" : "shipments"})
          </dt>
          <dd>{shipping ? usd(shipping) : "Free"}</dd>
        </div>
        <div className="total">
          <dt>Total</dt>
          <dd>{usd(total)}</dd>
        </div>
      </dl>
    </aside>
  );

  return (
    <>
      <Header title="Checkout" onBack={step > 1 ? () => setStep(step - 1) : undefined} />
      <main className="detail checkout-page">
        <div className="progress" aria-label={`Step ${step} of 3: ${STEPS[step - 1]}`}>
          <div className="progress-bars">
            {STEPS.map((s, n) => (
              <button
                key={s}
                type="button"
                disabled={n + 1 >= step}
                className={n + 1 <= step ? "is-done" : ""}
                aria-label={`Go to ${s}`}
                onClick={() => setStep(n + 1)}
              />
            ))}
          </div>
          <span>
            Step {step} of 3 · {STEPS[step - 1]}
          </span>
        </div>

        {blocked.length > 0 && (
          <div className="notice" role="alert">
            <strong>
              {blocked.length === 1 ? "1 piece was" : `${blocked.length} pieces were`} left out.
            </strong>
            <p>{blocked.map((b) => `${b.item.name} (${b.av.reason.toLowerCase()})`).join(", ")}.</p>
          </div>
        )}
        {raced && (
          <div className="notice" role="alert">
            <strong>A piece just became unavailable.</strong>
            <p>
              Someone else bought or reserved it while you were checking out. You have not been
              charged. Review your updated order below.
            </p>
          </div>
        )}
        {failure && (
          <div className="notice error" role="alert">
            <strong>Payment declined.</strong>
            <p>
              {method.label} was declined. You have not been charged and your pieces are still in
              your bag. Try another payment method.
            </p>
            <button
              type="button"
              className="text-btn left"
              onClick={() => {
                setFailure(false);
                setStep(2);
              }}
            >
              Change payment method
            </button>
          </div>
        )}

        <div className="checkout-layout">
          <div className="checkout-main">
            {step === 1 && (
              <>
                <h1 className="sell-title">Where should we send it?</h1>
                <p className="sell-sub">
                  Your details are used only for delivery and order updates.
                </p>
                <div className="form">
                  <Input
                    label="Full name"
                    name="name"
                    value={form.name}
                    error={errors.name}
                    onChange={set("name")}
                    autoComplete="name"
                  />
                  <Input
                    label="Email"
                    name="email"
                    type="email"
                    value={form.email}
                    error={errors.email}
                    onChange={set("email")}
                    autoComplete="email"
                    inputMode="email"
                  />
                  <Input
                    label="Street address"
                    name="line1"
                    value={form.line1}
                    error={errors.line1}
                    onChange={set("line1")}
                    autoComplete="address-line1"
                  />
                  <Input
                    label="Apartment, suite (optional)"
                    name="line2"
                    value={form.line2}
                    onChange={set("line2")}
                    autoComplete="address-line2"
                  />
                  <div className="two">
                    <Input
                      label="City"
                      name="city"
                      value={form.city}
                      error={errors.city}
                      onChange={set("city")}
                      autoComplete="address-level2"
                    />
                    <Input
                      label="State"
                      name="state"
                      value={form.state}
                      error={errors.state}
                      onChange={set("state")}
                      autoComplete="address-level1"
                    />
                  </div>
                  <div className="two">
                    <Input
                      label="ZIP code"
                      name="zip"
                      value={form.zip}
                      error={errors.zip}
                      onChange={set("zip")}
                      autoComplete="postal-code"
                      inputMode="numeric"
                      maxLength={5}
                    />
                    <Input
                      label="Phone (optional)"
                      name="phone"
                      type="tel"
                      value={form.phone}
                      onChange={set("phone")}
                      autoComplete="tel"
                    />
                  </div>
                  <div className="ship-method">
                    <strong>Standard shipping</strong>
                    <span>Arrives {etaRange(new Date())}</span>
                    <span className="field-hint">
                      Each seller ships separately within 2 business days with tracking.
                    </span>
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="sell-title">How would you like to pay?</h1>
                <div className="ai-notice" role="note">
                  <em className="ai-badge">Demo</em>
                  <p>
                    Payments are simulated. We never ask for card numbers or any real financial
                    details. Pick a test method below.
                  </p>
                </div>
                <div className="radio-list" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={paymentId === m.id}
                      className={`radio ${paymentId === m.id ? "is-on" : ""}`}
                      onClick={() => setPaymentId(m.id)}
                    >
                      <strong>{m.label}</strong>
                      <span>{m.detail}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h1 className="sell-title">Review your order.</h1>
                <section className="review-block">
                  <div>
                    <h2>Ship to</h2>
                    <button type="button" className="text-btn" onClick={() => setStep(1)}>
                      Edit
                    </button>
                  </div>
                  <p>
                    {form.name}
                    <br />
                    {form.line1}
                    {form.line2 && `, ${form.line2}`}
                    <br />
                    {form.city}, {form.state} {form.zip}
                    <br />
                    {form.email}
                  </p>
                </section>
                <section className="review-block">
                  <div>
                    <h2>Payment</h2>
                    <button type="button" className="text-btn" onClick={() => setStep(2)}>
                      Edit
                    </button>
                  </div>
                  <p>
                    {method.label}
                    <br />
                    <span className="item-meta">{method.detail} · simulated</span>
                  </p>
                </section>
                <section className="review-block">
                  <div>
                    <h2>Delivery</h2>
                  </div>
                  {groups.map((g) => (
                    <p key={g.outfitId}>
                      <b>{g.seller}</b> · {g.entries.length}{" "}
                      {g.entries.length === 1 ? "piece" : "pieces"} · ships by{" "}
                      {shipByDate(new Date())}
                      <br />
                      <span className="item-meta">
                        Arrives {etaRange(new Date())} · shipping{" "}
                        {g.shipping ? usd(g.shipping) : "free"}
                      </span>
                    </p>
                  ))}
                </section>
                <p className="trust">
                  <Icon.Shield /> OOTDed Buyer Protection: your payment is held until you confirm
                  delivery, with a full refund if an item isn't as described.
                </p>
              </>
            )}
          </div>
          {summary}
        </div>

        <div className="sell-actions">
          {processing && (
            <p className="why" role="status">
              Processing payment securely…
            </p>
          )}
          <div className="sell-actions-row">
            {step > 1 && (
              <button
                className="btn btn-outline back"
                type="button"
                disabled={processing}
                onClick={() => setStep(step - 1)}
              >
                Back
              </button>
            )}
            {step === 1 && (
              <button className="btn btn-primary" type="button" onClick={toPayment}>
                Continue to payment
              </button>
            )}
            {step === 2 && (
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  setStep(3);
                  window.scrollTo(0, 0);
                }}
              >
                Review order
              </button>
            )}
            {step === 3 && (
              <button
                className="btn btn-primary"
                type="button"
                disabled={processing}
                onClick={place}
              >
                {processing ? "Placing order…" : `Place order · ${usd(total)}`}
              </button>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
