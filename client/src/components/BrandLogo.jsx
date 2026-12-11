export default function BrandLogo({ compact = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 via-teal-500 to-emerald-500 shadow-lg shadow-cyan-500/20">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          className="h-6 w-6 text-slate-950"
          aria-hidden="true"
        >
          <path
            d="M7 14.5C13.2 8.5 22.8 8.5 29 14.5"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M11 19C14.9 15.2 21.1 15.2 25 19"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M14.5 23.5H21.5C23.15 23.5 24.5 24.85 24.5 26.5C24.5 28.15 23.15 29.5 21.5 29.5H15L11.5 31.5V26.5C11.5 24.85 12.85 23.5 14.5 23.5Z"
            fill="currentColor"
          />
        </svg>
        <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-950 bg-emerald-400" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-base font-extrabold tracking-tight text-white">
              LintasJB
            </span>
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300 border border-cyan-500/30">
              Group
            </span>
          </div>
          <p className="text-[11px] font-medium text-slate-400">
            Multi-WA &amp; AI CS Hub
          </p>
        </div>
      )}
    </div>
  );
}
