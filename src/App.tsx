import { useEffect } from "react";
import { BottomNav } from "./components/ui";
import { Search } from "./pages/Search";
import { Bag } from "./pages/Bag";
import { Checkout } from "./pages/Checkout";
import { OrderConfirmation, Orders } from "./pages/Orders";
import { Discover } from "./pages/Discover";
import { OutfitDetail } from "./pages/OutfitDetail";
import { ProductDetail } from "./pages/ProductDetail";
import { Profile } from "./pages/Profile";
import { SalePage } from "./pages/Sales";
import { Sell } from "./pages/Sell";
import { Saved } from "./pages/Saved";
import { useRoute } from "./router";
import { StoreProvider } from "./store";
import "./detail.css";

function Screen() {
  const route = useRoute();
  const active =
    route.name === "saved"
      ? "Saved"
      : route.name === "search"
        ? "Search"
        : route.name === "sell"
          ? "Sell"
          : route.name === "profile" ||
              route.name === "orders" ||
              route.name === "order" ||
              route.name === "sale"
            ? "Profile"
            : "Discover";

  useEffect(() => {
    const titles: Record<string, string> = {
      discover: "Discover",
      outfit: "Shop the look",
      product: "Product",
      bag: "Shopping bag",
      checkout: "Checkout",
      order: "Order confirmed",
      orders: "Purchase history",
      saved: "Saved",
      search: "Search",
      sell: "Sell your look",
      profile: "Profile",
      sale: "Sale",
    };
    document.documentElement.lang = "en";
    document.title = `${titles[route.name] ?? "Discover"} · OOTDed`;
  }, [route.name]);

  return (
    <div className="app-shell">
      {route.name === "discover" && <Discover />}
      {route.name === "outfit" && <OutfitDetail key={route.id} id={route.id} />}
      {route.name === "product" && <ProductDetail key={route.id} id={route.id} />}
      {route.name === "bag" && <Bag />}
      {route.name === "checkout" && <Checkout key={route.id ?? "bag"} itemId={route.id} />}
      {route.name === "order" && <OrderConfirmation id={route.id} />}
      {route.name === "orders" && <Orders />}
      {route.name === "saved" && <Saved />}
      {route.name === "search" && <Search />}
      {route.name === "sell" && <Sell />}
      {route.name === "profile" && <Profile key={route.id ?? "home"} tab={route.id} />}
      {route.name === "sale" && <SalePage id={route.id} />}
      <BottomNav active={active} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Screen />
    </StoreProvider>
  );
}
