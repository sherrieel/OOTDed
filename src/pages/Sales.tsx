import { useEffect, useState } from "react";
import { cropStyle, photoUrl } from "../data";
import { usd } from "../commerce";
import { Header, Icon } from "../components/ui";
import {
  SALE_STATUS_LABEL,
  SALE_STEPS,
  advance,
  advanceLabel,
  eventTime,
  markShipped,
  saleEarnings,
  shipDeadline,
  type Sale,
  type SaleStatus,
} from "../sales";
import { useStore } from "../store";
import "../profile.css";

export function SaleThumb({ sale, className = "" }: { sale: Sale; className?: string }) {
  const l = sale.line;
  const style = l.photo
    ? {
        backgroundImage: `url("${l.photo}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : cropStyle(l.image, l.x, l.y, l.zoom);
  return <div className={`item-crop ${className}`} style={style} role="img" aria-label={l.name} />;
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return (
    <span className={`status sale-${status}`}>
      <i aria-hidden />
      {SALE_STATUS_LABEL[status]}
    </span>
  );
}

/** Sales tab: earnings summary, new-sale notifications and every sale. */
export function SalesSection() {
  const { sales, simulateSale } = useStore();
  const [none, setNone] = useState(false);
  const pending = sales
    .filter((s) => s.status !== "completed")
    .reduce((n, s) => n + saleEarnings(s).earn, 0);
  const paid = sales
    .filter((s) => s.status === "completed")
    .reduce((n, s) => n + saleEarnings(s).earn, 0);
  const fresh = sales.filter((s) => s.unread);

  return (
    <div className="sales-section">
      <dl className="earn-cards">
        <div>
          <dt>Pending earnings</dt>
          <dd>{usd(pending)}</dd>
        </div>
        <div>
          <dt>Paid out</dt>
          <dd>{usd(paid)}</dd>
        </div>
        <div>
          <dt>To ship</dt>
          <dd>{sales.filter((s) => s.status === "awaiting").length}</dd>
        </div>
      </dl>

      {fresh.length > 0 && (
        <div className="sale-notifications" aria-label="Sale notifications">
          {fresh.map((s) => (
            <a key={s.id} className="notice sale-notice" href={`#/sale/${s.id}`}>
              <strong>You made a sale!</strong>
              <p>
                {s.buyer.name} bought {s.line.name}. Ship by {shipDeadline(s).label} to earn{" "}
                {usd(saleEarnings(s).earn)}.
              </p>
            </a>
          ))}
        </div>
      )}

      {sales.length === 0 ? (
        <div className="no-results">
          <h2>No sales yet.</h2>
          <p>When someone buys one of your pieces, it will show up here.</p>
        </div>
      ) : (
        <ul className="sale-list">
          {sales.map((s) => {
            const d = shipDeadline(s);
            const e = saleEarnings(s);
            return (
              <li key={s.id}>
                <a className="sale-card" href={`#/sale/${s.id}`}>
                  <SaleThumb sale={s} className="sale-thumb" />
                  <div className="sale-card-body">
                    <div className="sale-card-top">
                      <strong>{s.number}</strong>
                      {s.unread && <em className="ai-badge">New</em>}
                      {s.sample && <em className="ai-badge muted">Sample</em>}
                    </div>
                    <span className="sale-name">{s.line.name}</span>
                    <span className="item-meta">Sold to {s.buyer.name}</span>
                    <SaleStatusBadge status={s.status} />
                    {s.status === "awaiting" && (
                      <span className={`deadline ${d.overdue ? "is-late" : ""}`}>
                        Ship by {d.label} · {d.note}
                      </span>
                    )}
                  </div>
                  <div className="sale-card-earn">
                    <span className="item-meta">You earn</span>
                    <b>{usd(e.earn)}</b>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}

      <div className="demo-box">
        <em className="ai-badge">Prototype</em>
        <p>
          Want to see fulfilment for one of your own listings? Simulate a buyer purchasing your next
          available piece.
        </p>
        <button className="btn btn-outline" type="button" onClick={() => setNone(!simulateSale())}>
          Simulate a sale on my listings
        </button>
        {none && (
          <p className="field-hint" role="status">
            You have no available listings yet. Publish a look from Sell, or use the sample sale
            above.
          </p>
        )}
      </div>
    </div>
  );
}

function Barcode({ code }: { code: string }) {
  const digits = code.replace(/\D/g, "");
  let x = 0;
  const bars = Array.from(digits).flatMap((d, i) => {
    const w = 1 + (Number(d) % 3);
    const out = i % 2 === 0 ? [<rect key={i} x={x} y={0} width={w} height={44} fill="#222" />] : [];
    x += w + 1;
    return out;
  });
  return (
    <svg viewBox={`0 0 ${x} 44`} preserveAspectRatio="none" className="barcode" aria-hidden>
      {bars}
    </svg>
  );
}

export function SalePage({ id }: { id: string }) {
  const { sales, updateSale, profile } = useStore();
  const sale = sales.find((s) => s.id === id);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (sale?.unread) updateSale(sale.id, (s) => ({ ...s, unread: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale?.id]);

  if (!sale) {
    return (
      <>
        <Header title="Sale" />
        <main className="detail placeholder">
          <h1>We couldn't find that sale.</h1>
          <a className="btn btn-outline" href="#/profile/sales">
            Back to sales
          </a>
        </main>
      </>
    );
  }

  const d = shipDeadline(sale);
  const e = saleEarnings(sale);
  const stepIndex = SALE_STEPS.indexOf(sale.status);
  const next = advanceLabel(sale);
  const from = profile.shipFrom.city
    ? `${profile.shipFrom.city}, ${profile.shipFrom.state} ${profile.shipFrom.zip}`
    : "Your ship-from address (add it in Settings)";

  async function copy() {
    try {
      await navigator.clipboard.writeText(sale!.tracking.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <>
      <Header title="Sale" />
      <main className="detail narrow sale-page">
        <div className="sale-head">
          <span className="order-number">{sale.number}</span>
          {sale.sample && <em className="ai-badge muted">Sample sale</em>}
        </div>
        <h1 className="sell-title">
          {sale.status === "awaiting" ? "You made a sale!" : SALE_STATUS_LABEL[sale.status]}
        </h1>
        <p className="sell-sub">
          {sale.status === "awaiting" &&
            `${sale.buyer.name} bought your piece. Pack it, attach the prepaid label and ship by ${d.label}.`}
          {sale.status === "shipped" &&
            "Your package is on its way. We will release your earnings once the buyer confirms delivery."}
          {sale.status === "delivered" &&
            "The package was delivered. Earnings are released once the buyer confirms, or automatically after 3 days."}
          {sale.status === "completed" &&
            "This sale is complete and your earnings have been released."}
        </p>

        <ol className="status-steps" aria-label="Order status">
          {SALE_STEPS.map((st, n) => (
            <li
              key={st}
              className={n < stepIndex ? "is-done" : n === stepIndex ? "is-now" : ""}
              aria-current={n === stepIndex ? "step" : undefined}
            >
              {SALE_STATUS_LABEL[st]}
            </li>
          ))}
        </ol>

        {sale.status === "awaiting" && (
          <div className={`ship-by ${d.overdue ? "is-late" : ""}`}>
            <span className="field-label">Ship by</span>
            <strong>{d.label}</strong>
            <span className="item-meta">{d.note}. Sellers have 2 business days to ship.</span>
          </div>
        )}

        <section className="review-block">
          <div>
            <h2>Item sold</h2>
          </div>
          <div className="sale-item">
            <SaleThumb sale={sale} className="sale-thumb" />
            <div>
              <span className="item-brand">{sale.line.brand}</span>
              <strong>{sale.line.name}</strong>
              <span className="item-meta">Size {sale.line.size}</span>
            </div>
          </div>
        </section>

        <section className="review-block">
          <div>
            <h2>Estimated earnings</h2>
          </div>
          <dl className="totals tight">
            <div>
              <dt>Sale price</dt>
              <dd>{usd(e.price)}</dd>
            </div>
            <div>
              <dt>OOTDed commission (10%)</dt>
              <dd>−{usd(e.fee)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>Prepaid by buyer</dd>
            </div>
            <div className="total">
              <dt>{sale.status === "completed" ? "Paid out" : "You will earn"}</dt>
              <dd>{usd(e.earn)}</dd>
            </div>
          </dl>
          <p className="field-hint">
            {sale.status === "completed"
              ? "Released to your balance when the buyer confirmed delivery."
              : "Held safely and released after the buyer confirms delivery."}
          </p>
        </section>

        <section className="review-block">
          <div>
            <h2>Ship to</h2>
          </div>
          <p>
            {sale.buyer.name}
            <br />
            {sale.buyer.line1}
            <br />
            {sale.buyer.city}, {sale.buyer.state} {sale.buyer.zip}
          </p>
        </section>

        <section className="review-block">
          <div>
            <h2>Prepaid shipping label</h2>
            <em className="ai-badge muted">Simulated</em>
          </div>
          <div className="label-card">
            <div className="label-top">
              <strong>OOTDed Ship</strong>
              <span>Prepaid · Ground</span>
            </div>
            <div className="label-addr">
              <div>
                <span>From</span>
                <p>
                  @{profile.username}
                  <br />
                  {from}
                </p>
              </div>
              <div>
                <span>To</span>
                <p>
                  {sale.buyer.name}
                  <br />
                  {sale.buyer.line1}
                  <br />
                  {sale.buyer.city}, {sale.buyer.state} {sale.buyer.zip}
                </p>
              </div>
            </div>
            <Barcode code={sale.tracking} />
            <p className="label-track">{sale.tracking}</p>
            <p className="label-foot">Prototype only. This label is not valid for shipping.</p>
          </div>
          <button type="button" className="text-btn left" onClick={copy}>
            {copied ? "Tracking number copied" : "Copy tracking number"}
          </button>
        </section>

        {sale.status !== "awaiting" && (
          <section className="review-block">
            <div>
              <h2>Delivery progress</h2>
            </div>
            <ol className="tracking">
              {[...sale.events].reverse().map((ev, n) => (
                <li key={ev.at + ev.label} className={n === 0 ? "is-latest" : ""}>
                  <strong>{ev.label}</strong>
                  <span className="item-meta">{eventTime(ev.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {sale.rating && (
          <section className="review-block">
            <div>
              <h2>Buyer review</h2>
            </div>
            <p>
              <Icon.Star /> {sale.rating.toFixed(1)} · Simulated 5-star review. “Exactly as
              described.”
            </p>
          </section>
        )}

        {next && (
          <div className="demo-box">
            <em className="ai-badge">Prototype control</em>
            <p>Real deliveries take days. Use this to move the simulated parcel forward.</p>
            <button
              className="btn btn-outline"
              type="button"
              onClick={() => updateSale(sale.id, advance)}
            >
              {next}
            </button>
          </div>
        )}

        <div className="sell-actions">
          <div className="sell-actions-row">
            {sale.status === "awaiting" ? (
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => updateSale(sale.id, markShipped)}
              >
                Mark as shipped
              </button>
            ) : (
              <a className="btn btn-outline" href="#/profile/sales">
                Back to all sales
              </a>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
