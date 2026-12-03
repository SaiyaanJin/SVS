import React, { useEffect, useState } from "react";

/**
 * "Tie-line health" card: an animated ring gauge (within limit vs with
 * difference), two summary tiles and the most-affected constituents.
 */

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/** 0 → 1 progress that replays whenever `key` changes. */
function useProgress(key, duration = 1200) {
	const [p, setP] = useState(0);
	useEffect(() => {
		const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		if (reduce) {
			setP(1);
			return;
		}
		let raf;
		const start = performance.now();
		const tick = (now) => {
			const t = Math.min((now - start) / duration, 1);
			setP(easeOut(t));
			if (t < 1) raf = requestAnimationFrame(tick);
		};
		setP(0);
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [key, duration]);
	return p;
}

/** Status chip for the panel header. */
export function HealthStatus({ total, ok }) {
	if (!total) return null;
	const pct = Math.round((ok / total) * 100);
	const tone = pct >= 90 ? "good" : pct >= 75 ? "warn" : "bad";
	const label = { good: "Healthy", warn: "Needs attention", bad: "Critical" }[tone];
	return (
		<em className={`hc-status ${tone}`}>
			<i className="pi pi-circle-fill" /> {label}
		</em>
	);
}

const R = 82;
const STROKE = 14;
const C = 2 * Math.PI * R;
const GAP = 6; // px gap between the two arcs

export default function HealthCard({ total, ok, withDiff, constituents = [] }) {
	const p = useProgress(`${total}-${ok}-${withDiff}`);
	const okFrac = total ? ok / total : 0;
	const diffFrac = total ? withDiff / total : 0;
	const pct = Math.round(okFrac * 100);

	const gap = okFrac > 0 && diffFrac > 0 ? GAP : 0;
	const okLen = Math.max(C * okFrac * p - gap, 0);
	const diffLen = Math.max(C * diffFrac * p - gap, 0);
	const maxPct = Math.max(...constituents.map((c) => c.pct), 1);

	return (
		<div className="hc">
			<div className="hc-ring">
				<svg viewBox="0 0 200 200" role="img" aria-label={`${pct}% of tie-lines within limit`}>
					<defs>
						<linearGradient id="hc-ok" x1="0" y1="0" x2="1" y2="1">
							<stop offset="0" stopColor="#34d399" />
							<stop offset="1" stopColor="#059669" />
						</linearGradient>
						<linearGradient id="hc-diff" x1="0" y1="0" x2="1" y2="1">
							<stop offset="0" stopColor="#fb7185" />
							<stop offset="1" stopColor="#e11d48" />
						</linearGradient>
					</defs>
					<circle className="hc-track" cx="100" cy="100" r={R} strokeWidth={STROKE} />
					<g transform="rotate(-90 100 100)">
						{okLen > 0 && (
							<circle
								cx="100"
								cy="100"
								r={R}
								fill="none"
								stroke="url(#hc-ok)"
								strokeWidth={STROKE}
								strokeLinecap="round"
								strokeDasharray={`${okLen} ${C}`}
								strokeDashoffset={-gap / 2}
							>
								<title>{`Within limit: ${ok}`}</title>
							</circle>
						)}
						{diffLen > 0 && (
							<circle
								cx="100"
								cy="100"
								r={R}
								fill="none"
								stroke="url(#hc-diff)"
								strokeWidth={STROKE}
								strokeLinecap="round"
								strokeDasharray={`${diffLen} ${C}`}
								strokeDashoffset={-(C * okFrac * p + gap / 2)}
							>
								<title>{`With difference: ${withDiff}`}</title>
							</circle>
						)}
					</g>
				</svg>
				<div className="hc-center">
					<strong>
						{Math.round(pct * p)}
						<small>%</small>
					</strong>
					<span>within limit</span>
					<span className="hc-of">of {total} tie-lines</span>
				</div>
			</div>

			<div className="hc-tiles">
				<div className="hc-tile ok">
					<span className="hc-tile-label">
						<i className="pi pi-check-circle" /> Within limit
					</span>
					<b>{Math.round(ok * p)}</b>
					<small>{total ? `${(okFrac * 100).toFixed(1)}%` : "—"}</small>
				</div>
				<div className="hc-tile diff">
					<span className="hc-tile-label">
						<i className="pi pi-exclamation-circle" /> With difference
					</span>
					<b>{Math.round(withDiff * p)}</b>
					<small>{total ? `${(diffFrac * 100).toFixed(1)}%` : "—"}</small>
				</div>
			</div>

			{constituents.length > 0 && (
				<div className="hc-top">
					<div className="hc-top-head">
						<span>Most affected</span>
						<small>% of tie-lines</small>
					</div>
					{constituents.map((c) => (
						<div className="hc-row" key={c.name} title={`${c.count} tie-lines with difference`}>
							<span className="hc-row-name">{c.name}</span>
							<span className="hc-bar">
								<span style={{ width: `${(c.pct / maxPct) * 100 * p}%` }} />
							</span>
							<b>{c.pct.toFixed(1)}%</b>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
