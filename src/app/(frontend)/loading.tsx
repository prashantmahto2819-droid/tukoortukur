/** Shown instantly while the next page loads (feels like an app instead of a frozen screen). */
export default function Loading() {
  return (
    <div className="wrap grid-main" aria-busy="true" aria-label="Loading">
      <div>
        <div className="sk sk-hero" />
        <div className="sk-rows">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="sk-row">
              <div>
                <div className="sk sk-line" />
                <div className="sk sk-line short" />
              </div>
              <div className="sk sk-thumb" />
            </div>
          ))}
        </div>
      </div>
      <div className="aside hide-sm">
        <div className="sk sk-box" />
        <div className="sk sk-box" />
      </div>
    </div>
  )
}
