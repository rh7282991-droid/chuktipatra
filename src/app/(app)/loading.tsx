/**
 * Shown instantly while a workspace page loads its data: the sidebar stays,
 * and the page area gets a quiet outline of a header, a figures row and a list.
 */
export default function Loading() {
  const bar = "rounded-md bg-paper-dark animate-pulse";
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="flex items-end justify-between gap-6 border-b border-line pb-6">
        <div className="space-y-3">
          <div className={`h-8 w-48 ${bar}`} />
          <div className={`h-4 w-80 max-w-full ${bar}`} />
        </div>
        <div className={`hidden h-9 w-32 sm:block ${bar}`} />
      </div>
      <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-3 bg-white px-5 py-4">
            <div className={`h-3 w-24 ${bar}`} />
            <div className={`h-7 w-32 ${bar}`} />
          </div>
        ))}
      </div>
      <div className="card space-y-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className={`h-4 flex-1 ${bar}`} />
            <div className={`h-4 w-24 ${bar}`} />
            <div className={`h-4 w-16 ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
