import { itemById } from "../data";
import { availability, totals, usd } from "../commerce";
import { Header, Icon, ItemRow } from "../components/ui";
import { useStore } from "../store";
import "../commerce.css";

export function Bag() {
  const { bag, removeFromBag, purchased, heldForMe } = useStore();
  const entries = bag.flatMap((id) => itemById(id) ?? []);
  const checks = entries.map((e) => ({
    ...e,
    av: availability(e.outfit, e.item, purchased, heldForMe),
  }));
  const buyable = checks.filter((c) => c.av.ok);
  const blocked = checks.filter((c) => !c.av.ok);
  const { groups, subtotal, shipping, total } = totals(buyable);

  if (entries.length === 0) {
    return (
      <>
        <Header title="Shopping bag" />
        <main className="detail placeholder">
          <h1>Your bag is empty.</h1>
          <p>Every piece is bought on its own, so add only what you love.</p>
          <a className="btn btn-primary" href="#/">
            Discover outfits
          </a>
          <a className="text-btn" href="#/orders">
            View purchase history
          </a>
        </main>
      </>
    );
  }

  return (
    <>
      <Header title="Shopping bag" />
      <main className="detail narrow bag-page">
        <h1 className="page-title">
          Your bag <span className="count">({bag.length})</span>
        </h1>

        {blocked.length > 0 && (
          <div className="notice" role="alert">
            <strong>
              {blocked.length === 1 ? "1 piece is" : `${blocked.length} pieces are`} no longer
              available.
            </strong>
            <p>
              {blocked.length === 1 ? "It is" : "They are"} left out of your total. Remove{" "}
              {blocked.length === 1 ? "it" : "them"} below to tidy your bag.
            </p>
          </div>
        )}

        {groups.map((g) => (
          <section key={g.outfitId} className="seller-group">
            <div className="seller-group-head">
              <a href={`#/outfit/${g.outfitId}`}>
                <strong>{g.seller}</strong>
              </a>
              <span className="item-meta">Ships within 2 business days</span>
            </div>
            <div className="item-list">
              {g.entries.map(({ outfit, item }) => (
                <ItemRow key={item.id} outfit={outfit} item={item}>
                  <button
                    className="quick-add"
                    type="button"
                    onClick={() => removeFromBag(item.id)}
                    aria-label={`Remove ${item.name} from bag`}
                  >
                    Remove
                  </button>
                </ItemRow>
              ))}
            </div>
            <div className="group-shipping">
              <span>Shipping from {g.seller}</span>
              <b>{g.shipping ? usd(g.shipping) : "Free"}</b>
            </div>
            {g.shipping > 0 && (
              <p className="field-hint">
                Add {usd(g.toFree)} more from {g.seller} for free shipping.
              </p>
            )}
          </section>
        ))}

        {blocked.length > 0 && (
          <section className="seller-group is-unavailable">
            <div className="seller-group-head">
              <strong>Unavailable</strong>
            </div>
            <div className="item-list">
              {blocked.map(({ outfit, item, av }) => (
                <div key={item.id} className="unavailable-row">
                  <ItemRow outfit={outfit} item={item}>
                    <button
                      className="quick-add"
                      type="button"
                      onClick={() => removeFromBag(item.id)}
                      aria-label={`Remove ${item.name} from bag`}
                    >
                      Remove
                    </button>
                  </ItemRow>
                  <p className="unavailable-reason">{av.reason}. This piece can't be purchased.</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {buyable.length > 0 ? (
          <>
            <dl className="totals">
              <div>
                <dt>
                  Subtotal ({buyable.length} {buyable.length === 1 ? "piece" : "pieces"})
                </dt>
                <dd>{usd(subtotal)}</dd>
              </div>
              <div>
                <dt>Estimated shipping</dt>
                <dd>{shipping ? usd(shipping) : "Free"}</dd>
              </div>
              <div className="total">
                <dt>Total</dt>
                <dd>{usd(total)}</dd>
              </div>
            </dl>
            <p className="trust">
              <Icon.Shield /> Covered by OOTDed Buyer Protection. Your payment is held until you
              confirm delivery.
            </p>
            <a className="btn btn-primary" href="#/checkout">
              Checkout · {usd(total)}
            </a>
          </>
        ) : (
          <a className="btn btn-outline" href="#/">
            Keep discovering
          </a>
        )}
        <a className="text-btn center" href="#/">
          Continue shopping
        </a>
      </main>
    </>
  );
}
