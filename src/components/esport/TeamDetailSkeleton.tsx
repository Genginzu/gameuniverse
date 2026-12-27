const BLOCK = "animate-pulse bg-white/[0.06]";

/** Loading state of the team detail page, matching its sections. */
export function TeamDetailSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="border-editorial-line bg-editorial-2 rounded-3xl border p-6 sm:p-8">
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
          <div className={`${BLOCK} h-32 w-32 rounded-3xl sm:h-40 sm:w-40`} />
          <div className="flex flex-1 flex-col items-center gap-3 sm:items-start">
            <div className={`${BLOCK} h-10 w-56 rounded`} />
            <div className={`${BLOCK} h-4 w-16 rounded`} />
            <div className="flex gap-2">
              <div className={`${BLOCK} h-6 w-20 rounded-full`} />
              <div className={`${BLOCK} h-6 w-14 rounded-full`} />
              <div className={`${BLOCK} h-6 w-20 rounded-full`} />
            </div>
          </div>
        </div>
      </div>

      <div className={`${BLOCK} mt-6 h-36 rounded-2xl`} />

      <div className="border-editorial-line bg-editorial-2 mt-6 rounded-2xl border p-5 sm:p-6">
        <div className={`${BLOCK} mb-4 h-5 w-28 rounded`} />
        <div className="xs:grid-cols-2 grid grid-cols-1 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={`${BLOCK} h-40 rounded-2xl`} />
          ))}
        </div>
      </div>

      <div className={`${BLOCK} mt-6 h-72 rounded-2xl`} />
    </div>
  );
}
