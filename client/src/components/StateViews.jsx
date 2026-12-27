import Icon from "./Icon.jsx";

export function LoadingView({ label = "Loading the diary…" }) {
  return (
    <div className="state-view" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorView({ message, onRetry }) {
  return (
    <div className="state-view state-error" role="alert">
      <Icon name="alert" size={26} />
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-quiet" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyView({ title, children }) {
  return (
    <div className="state-view">
      <Icon name="book" size={26} />
      <p className="state-title">{title}</p>
      {children && <p className="muted">{children}</p>}
    </div>
  );
}
