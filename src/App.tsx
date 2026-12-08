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
import { EditListing } from "./pages/EditListing";
import { BoardPage } from "./pages/BoardPage";
import { AuthScreen } from "./pages/Auth";
import { useRoute, type Route } from "./router";
import { StoreProvider, useStore } from "./store";
import { AuthProvider, requestSignIn, takeReturnTo, useAuth, type Gate } from "./auth";
import "./detail.css";

/** Screens that need an account. Guests can browse, search, view and use the (simulated) bag. */
const GATED: Partial<Record<Route["name"], Gate>> = {
  sell: "sell",
  saved: "saved",
  profile: "profile",
  sale: "profile",
  edit: "profile",
  board: "saved",
};

function Screen() {
  const route = useRoute();
  const { status, mode } = useAuth();
  const { syncError, clearSyncError } = useStore();
  const gate = status === "signedOut" ? GATED[route.name] : undefined;
  const authRoute = route.name === "login" || route.name === "signup";
  const active =
    route.name === "saved" || route.name === "board"
      ? "Saved"
      : route.name === "search"
        ? "Search"
        : route.name === "sell"
          ? "Sell"
          : route.name === "profile" ||
              route.name === "orders" ||
              route.name === "order" ||
              route.name === "sale" ||
              route.name === "edit" ||
              authRoute
            ? "Profile"
            : "Discover";

  // Once signed in, the log-in and sign-up screens hand back to where the person came from.
  // (Offline, the demo account is always signed in; the log-in screen explains that instead.)
  useEffect(() => {
    if (mode === "supabase" && authRoute && status === "signedIn")
      window.location.replace(takeReturnTo());
  }, [mode, authRoute, status]);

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
      edit: "Edit listing",
      board: "Moodboard",
      login: "Log in",
      signup: "Create account",
    };
    document.documentElement.lang = "en";
    document.title = `${gate ? "Log in" : (titles[route.name] ?? "Discover")} · OOTDed`;
  }, [route.name, gate]);

  return (
    <div className="app-shell">
      {gate ? (
        <AuthScreen key={`gate-${gate}`} gate={gate} />
      ) : (
        <>
          {route.name === "discover" && <Discover />}
          {route.name === "outfit" && <OutfitDetail key={route.id} id={route.id} />}
          {route.name === "product" && <ProductDetail key={route.id} id={route.id} />}
          {route.name === "bag" && <Bag />}
          {route.name === "checkout" && <Checkout key={route.id ?? "bag"} itemId={route.id} />}
          {route.name === "order" && <OrderConfirmation id={route.id} />}
          {route.name === "orders" && <Orders />}
          {route.name === "saved" && <Saved key={route.id ?? "saved"} tab={route.id} />}
          {route.name === "board" && (
            <BoardPage key={route.id} id={route.id} startEditing={route.edit} />
          )}
          {route.name === "search" && <Search />}
          {route.name === "sell" && <Sell />}
          {route.name === "profile" && <Profile key={route.id ?? "home"} tab={route.id} />}
          {route.name === "sale" && <SalePage id={route.id} />}
          {route.name === "edit" && <EditListing key={route.id} id={route.id} />}
          {authRoute && (
            <AuthScreen
              key={route.name}
              initialMode={route.name === "signup" ? "signup" : "login"}
            />
          )}
        </>
      )}
      {syncError && (
        <div className="notice error sync-toast" role="alert">
          <strong>That change wasn’t saved</strong>
          <p>{syncError}</p>
          <button type="button" className="text-btn left" onClick={clearSyncError}>
            Dismiss
          </button>
        </div>
      )}
      <BottomNav active={active} />
    </div>
  );
}

/** Each account (and guests) get their own browser-stored data; remount the store on switch. */
function AccountStore() {
  const { mode, account } = useAuth();
  const ns = mode === "local" ? "local" : (account?.userId ?? "guest");
  return (
    <StoreProvider key={ns} ns={ns} account={account} onAuthRequired={requestSignIn}>
      <Screen />
    </StoreProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AccountStore />
    </AuthProvider>
  );
}
