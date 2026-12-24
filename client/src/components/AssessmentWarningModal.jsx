import { FaExclamationTriangle } from "react-icons/fa";

export default function AssessmentWarningModal({
  mode,
  count,
  limit,
  message,
  open,
  terminated = false,
  onAcknowledge,
  onExit,
}) {
  if (!open && !terminated) return null;
  const title = terminated ? `Assessment terminated · Warning ${count} of ${limit}` : `Warning ${count} of ${limit}`;

  return <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 p-4" role="presentation">
    <section role="dialog" aria-modal="true" aria-labelledby="assessment-warning-title" aria-describedby="assessment-warning-message" className="w-full max-w-lg rounded-2xl border border-red-100 bg-white p-6 shadow-2xl sm:p-8">
      <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${terminated ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}><FaExclamationTriangle aria-hidden="true" /></div>
      <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{mode} assessment monitoring</p>
      <h2 id="assessment-warning-title" className={`mt-2 text-2xl font-bold ${terminated ? "text-red-800" : "text-gray-900"}`}>{title}</h2>
      <p id="assessment-warning-message" className="mt-4 leading-relaxed text-gray-700">{message}</p>
      {terminated ? <button type="button" onClick={onExit} className="mt-7 w-full rounded-xl bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800">View assessment result</button>
        : <button type="button" autoFocus onClick={onAcknowledge} className="mt-7 w-full rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800">I Understand &ndash; Continue</button>}
    </section>
  </div>;
}
