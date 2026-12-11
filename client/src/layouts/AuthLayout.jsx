import { Link, Outlet } from 'react-router';
import { Logo } from '../components/ui/Icon.jsx';

const POINTS = [
  ['Track website intent', 'Visits, downloads and enquiries from each account, as they happen.'],
  ['Score every account', 'A 0–100 intent score with every point explained.'],
  ['Act first', 'Live alerts when an account turns hot, with leads and tasks in one place.'],
];

/** A preview of an account card, drawn for decoration only (no real data). */
function SignalPreview() {
  const signals = [
    ['Pricing page viewed', '+20'],
    ['Brochure downloaded', '+15'],
    ['Enquiry form sent', '+30'],
  ];
  return (
    <div
      aria-hidden="true"
      className="w-full max-w-sm rounded-2xl bg-white/[0.06] p-5 ring-1 ring-white/10 backdrop-blur"
    >
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 64 64" className="size-16 shrink-0">
          <circle cx="32" cy="32" r="26" fill="none" stroke="#ffffff1a" strokeWidth="7" />
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke="#f47230"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="139 164"
            transform="rotate(-90 32 32)"
          />
          <text
            x="32"
            y="37"
            textAnchor="middle"
            className="fill-white font-display text-[17px] font-bold"
          >
            85
          </text>
        </svg>
        <div>
          <p className="font-semibold text-white">Example account</p>
          <p className="mt-1 inline-flex rounded-full bg-accent-500/20 px-2 py-0.5 text-xs font-semibold text-orange-200">
            High intent
          </p>
        </div>
      </div>
      <ul className="mt-5 space-y-2.5">
        {signals.map(([label, points]) => (
          <li key={label} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2.5 text-slate-300">
              <span className="size-1.5 rounded-full bg-brand-400" />
              {label}
            </span>
            <span className="font-semibold text-white tabular-nums">{points}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Login and sign-up: a brand panel beside the form (above it on phones, in short). */
export function AuthLayout() {
  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative overflow-hidden bg-navy-950 px-6 py-6 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:px-14 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full bg-brand-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full bg-accent-500/10 blur-3xl"
        />

        <Link to="/login" aria-label="MarketPulse" className="relative inline-flex rounded-md">
          <Logo />
        </Link>

        <div className="relative hidden lg:block">
          <h2 className="max-w-md font-display text-4xl leading-tight font-semibold tracking-tight">
            Know which accounts are ready to buy.
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300">
            MarketPulse turns website activity into an intent score for every company, so your team
            calls the right account at the right time.
          </p>
          <div className="mt-8">
            <SignalPreview />
          </div>
          <ul className="mt-10 hidden max-w-md gap-5 [@media(min-height:960px)]:grid">
            {POINTS.map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-display text-sm font-semibold">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-slate-300">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-2 text-sm text-slate-300 lg:mt-0">
          Build. Analyze. Prioritize. Convert.
        </p>
      </aside>

      <main className="flex items-start justify-center px-4 py-10 sm:px-6 lg:items-center lg:py-12">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
