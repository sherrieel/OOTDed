import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { fetchCatalog } from "./api/catalog";
import { BootError, BootSplash } from "./components/Boot";
import { replaceCatalog } from "./data";
import { isSupabaseConfigured } from "./lib/supabase";
import "./polish.css";
import "./index.css";

const root = ReactDOM.createRoot(document.getElementById("root")!);
const render = (node: React.ReactNode) => root.render(<React.StrictMode>{node}</React.StrictMode>);

/**
 * With Supabase configured, the marketplace catalog is loaded from the database before the app
 * renders. Without it (no .env.local), the app runs on its bundled demo data.
 */
async function start() {
  if (isSupabaseConfigured) {
    render(<BootSplash />);
    try {
      replaceCatalog(await fetchCatalog());
    } catch (error) {
      console.error(error);
      render(<BootError onRetry={start} />);
      return;
    }
  }
  render(<App />);
}

void start();
