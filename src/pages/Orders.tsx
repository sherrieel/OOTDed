import { itemById } from "../data";
import { etaRange, orderDate, usd, type Order } from "../commerce";
import { Header, Icon, ItemCrop } from "../components/ui";
import { useStore } from "../store";
import "../commerce.css";

function Thumbs({ order, max = 4 }: { order: Order; max?: number }) {
  return (
    <div className="thumb-row">
      {order.lines.slice(0, max).map((l) => {
        const found = itemById(l.id);
        return found ? (
          <ItemCrop key={l.id} outfit={found.outfit} item={found.item} className="piece-thumb" />
        ) : (
          <span key={l.id} className="piece-thumb" />
        );
      })}
    </div>
  );
}

const TIMELINE = ["Order placed", "Seller prepares", "Shipped", "Delivered"];

export function OrderConfirmation({ id }: { id: string }) {
  const { orders } = useStore();
  const order = orders.find((o) => o.id === id);

  if (!order) {
    return (
      <>
        <Header title="Order" />
        <main className="detail placeholder">
          <h1>We couldn't find that order.</h1>
          <a className="btn btn-outline" href="#/orders">
            Purchase history
          </a>
        </main>
      </>
    );
  }
  const placed = new Date(order.placedAt);
  return (
    <>
      <Header title="Order confirmed" />
      <main className="detail narrow order-page">
        <div className="order-hero">
          <span className="done-mark">
            <Icon.Check />
          </span>
          <h1 className="sell-title">Thank you. Your order is in.</h1>
          <p className="order-number">{order.number}</p>
          <p className="sell-sub">
            We sent a confirmation to {order.address.email}. Each seller will ship within 2 business
            days.
          </p>
        </div>

        <ol className="timeline" aria-label="Order progress">
          {TIMELINE.map((t, n) => (
            <li key={t} className={n === 0 ? "is-on" : ""}>
              {t}
            </li>
          ))}
        </ol>
        <p className="field-hint center-text">Estimated delivery {etaRange(placed)}</p>

        <section className="review-block">
          <div>
            <h2>{order.lines.length === 1 ? "Your piece" : "Your pieces"}</h2>
          </div>
          <ul className="order-lines">
            {order.lines.map((l) => {
              const found = itemById(l.id);
              return (
                <li key={l.id}>
                  {found && (
                    <ItemCrop outfit={found.outfit} item={found.item} className="piece-thumb" />
                  )}
                  <div>
                    <span className="item-brand">{l.brand}</span>
                    <strong>{l.name}</strong>
                    <span className="item-meta">
                      Size {l.size} · {l.seller}
                    </span>
                    <span className="status status-sold">
                      <i />
                      Sold to you
                    </span>
                  </div>
                  <b>{usd(l.price)}</b>
                </li>
              );
            })}
          </ul>
        </section>

        <dl className="totals">
          <div>
            <dt>Subtotal</dt>
            <dd>{usd(order.subtotal)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>{order.shipping ? usd(order.shipping) : "Free"}</dd>
          </div>
          <div className="total">
            <dt>Total paid</dt>
            <dd>{usd(order.total)}</dd>
          </div>
        </dl>

        <section className="review-block">
          <div>
            <h2>Shipping to</h2>
          </div>
          <p>
            {order.address.name}
            <br />
            {order.address.line1}
            {order.address.line2 && `, ${order.address.line2}`}
            <br />
            {order.address.city}, {order.address.state} {order.address.zip}
          </p>
        </section>
        <section className="review-block">
          <div>
            <h2>Payment</h2>
          </div>
          <p>
            {order.payment}
            <br />
            <span className="item-meta">
              Simulated payment · placed {orderDate(order.placedAt)}
            </span>
          </p>
        </section>
        <p className="trust">
          <Icon.Shield /> Protected by OOTDed Buyer Protection until you confirm delivery.
        </p>

        <div className="order-actions">
          <a className="btn btn-primary" href="#/orders">
            View purchase history
          </a>
          <a className="btn btn-outline" href="#/">
            Keep discovering
          </a>
        </div>
      </main>
    </>
  );
}

export function OrderList() {
  const { orders } = useStore();
  if (orders.length === 0) {
    return (
      <div className="no-results">
        <h2>No purchases yet.</h2>
        <p>When you buy a piece, your order will appear here.</p>
        <a className="btn btn-primary" href="#/">
          Discover outfits
        </a>
      </div>
    );
  }
  return (
    <ul className="order-list">
      {orders.map((o) => (
        <li key={o.id}>
          <a className="order-card" href={`#/order/${o.id}`}>
            <div className="order-card-top">
              <strong>{o.number}</strong>
              <span className="item-meta">{orderDate(o.placedAt)}</span>
            </div>
            <Thumbs order={o} />
            <p className="order-names">{o.lines.map((l) => l.name).join(", ")}</p>
            <div className="order-card-foot">
              <span className="status status-available">
                <i />
                Order placed
              </span>
              <b>{usd(o.total)}</b>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Orders() {
  return (
    <>
      <Header title="Purchases" />
      <main className="detail narrow">
        <h1 className="page-title">Purchase history</h1>
        <OrderList />
      </main>
    </>
  );
}
