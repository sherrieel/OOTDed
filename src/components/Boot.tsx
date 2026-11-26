/** Shown while the catalog loads from the database at startup. */
export function BootSplash() {
  return (
    <div className="boot" role="status" aria-live="polite">
      <span className="wordmark">OOTDed</span>
      <span className="boot-label">Loading looks…</span>
    </div>
  );
}

/** Shown when the catalog cannot be loaded; reuses the app's empty-state styles. */
export function BootError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="detail boot-error">
      <div className="no-results" role="alert">
        <h2>We couldn’t load the marketplace.</h2>
        <p>Check your internet connection and try again.</p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      </div>
    </main>
  );
}
