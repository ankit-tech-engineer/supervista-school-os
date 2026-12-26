export function LoadingView({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="card" role="status" aria-live="polite">
      <p className="muted" style={{ margin: 0 }}>
        {label}
      </p>
    </div>
  );
}

export function EmptyView({ title, message }: { title: string; message: string }) {
  return (
    <div className="card">
      <h3 style={{ marginTop: 0, marginBottom: '0.35rem' }}>{title}</h3>
      <p className="muted" style={{ margin: 0 }}>
        {message}
      </p>
    </div>
  );
}

export function ErrorView({ message }: { message: string }) {
  return (
    <div className="alert alert-error" role="alert">
      {message}
    </div>
  );
}
