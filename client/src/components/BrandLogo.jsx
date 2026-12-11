export default function BrandLogo({ compact = false, size = 'md' }) {
  const isLg = size === 'lg';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative flex shrink-0 items-center justify-center rounded-xl bg-white/95 shadow-md ring-1 ring-white/25 ${
          isLg ? 'px-2.5 py-2' : 'px-2 py-1.5'
        }`}
      >
        <img
          src="/logo-ljb.png"
          alt="Logo LINTASJB GROUP"
          className={`w-auto object-contain ${isLg ? 'h-9' : 'h-7'}`}
        />
        <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-slate-900 bg-emerald-400" />
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={`font-extrabold tracking-wide text-white ${
              isLg ? 'text-lg' : 'text-sm'
            }`}
          >
            LINTASJB <span className="text-emerald-400">GROUP</span>
          </div>
          <p className={`font-medium text-slate-300 ${isLg ? 'text-xs' : 'text-[11px]'}`}>
            Multi-WA &amp; AI CS Hub
          </p>
        </div>
      )}
    </div>
  );
}
