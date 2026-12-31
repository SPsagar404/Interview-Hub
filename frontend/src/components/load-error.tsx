export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="panel flex flex-wrap items-center justify-between gap-3 p-5">
      <p>{message}</p>
      <button type="button" onClick={retry} className="btn border border-control bg-surface hover:border-ink">Try again</button>
    </div>
  );
}
