/** Shown while the catalog or the signed-in account loads at startup. */
export function BootSplash() {
  return (
    <div className="boot" role="status" aria-live="polite">
      <span className="wordmark">OOTDed</span>
      <span className="boot-label">Loading looks…</span>
    </div>
  );
}

/** Shown when startup data cannot be loaded; reuses the app's empty-state styles. */
export function BootError({
  message,
  onRetry,
  onSignOut,
}: {
  message?: string;
  onRetry: () => void;
  onSignOut?: () => void;
}) {
  return (
    <main className="detail boot-error">
      <div className="no-results" role="alert">
        <h2>We couldn’t load the marketplace.</h2>
        <p>{message ?? "Check your internet connection and try again."}</p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
        {onSignOut && (
          <button type="button" className="text-btn" onClick={onSignOut}>
            Log out
          </button>
        )}
      </div>
    </main>
  );
}
