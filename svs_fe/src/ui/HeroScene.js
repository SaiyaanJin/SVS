import React from "react";

/**
 * Decorative sunset landscape with transmission towers and animated
 * "energy pulses" running along the conductors. Pure SVG, no images.
 */

const TOWERS = [
	{ x: 560, base: 330, h: 150 },
	{ x: 720, base: 335, h: 210 },
	{ x: 930, base: 345, h: 280 },
	{ x: 1180, base: 330, h: 190 },
	{ x: 1350, base: 320, h: 130 },
];

// Cross-arm heights (fraction of tower height) and half-widths (px per unit h)
const ARMS = [
	{ y: 0.58, w: 0.34 },
	{ y: 0.74, w: 0.26 },
	{ y: 0.88, w: 0.18 },
];

function Tower({ x, base, h }) {
	const w = h * 0.3;
	const top = base - h;
	const waist = base - h * 0.62;
	const lines = [];
	// legs
	lines.push(`M${x - w / 2},${base} L${x - w * 0.12},${waist} L${x - w * 0.08},${top + h * 0.08} L${x},${top}`);
	lines.push(`M${x + w / 2},${base} L${x + w * 0.12},${waist} L${x + w * 0.08},${top + h * 0.08} L${x},${top}`);
	// lattice bracing on lower body
	const steps = 5;
	for (let i = 0; i < steps; i++) {
		const y1 = base - ((base - waist) * i) / steps;
		const y2 = base - ((base - waist) * (i + 1)) / steps;
		const hw1 = w / 2 - ((w / 2 - w * 0.12) * i) / steps;
		const hw2 = w / 2 - ((w / 2 - w * 0.12) * (i + 1)) / steps;
		lines.push(`M${x - hw1},${y1} L${x + hw2},${y2} M${x + hw1},${y1} L${x - hw2},${y2}`);
		lines.push(`M${x - hw2},${y2} L${x + hw2},${y2}`);
	}
	// cross arms
	ARMS.forEach((a) => {
		const y = base - h * a.y;
		const aw = h * a.w;
		lines.push(`M${x - aw},${y} L${x + aw},${y} M${x - aw},${y} L${x - w * 0.1},${y - h * 0.05} M${x + aw},${y} L${x + w * 0.1},${y - h * 0.05}`);
		lines.push(`M${x - aw},${y} l0,8 M${x + aw},${y} l0,8`);
	});
	return <path d={lines.join(" ")} />;
}

function wires() {
	const paths = [];
	for (let i = 0; i < TOWERS.length - 1; i++) {
		const a = TOWERS[i];
		const b = TOWERS[i + 1];
		ARMS.forEach((arm) => {
			[-1, 1].forEach((side) => {
				const x1 = a.x + side * a.h * arm.w;
				const y1 = a.base - a.h * arm.y + 8;
				const x2 = b.x + side * b.h * arm.w;
				const y2 = b.base - b.h * arm.y + 8;
				const mx = (x1 + x2) / 2;
				const my = Math.max(y1, y2) + 22;
				paths.push(`M${x1},${y1} Q${mx},${my} ${x2},${y2}`);
			});
		});
	}
	return paths;
}

const WIRES = wires();

export default function HeroScene() {
	return (
		<svg
			className="hero-scene"
			viewBox="0 0 1440 400"
			preserveAspectRatio="xMidYMid slice"
			aria-hidden="true"
		>
			<defs>
				<linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="var(--hero-sky-1)" />
					<stop offset="0.55" stopColor="var(--hero-sky-2)" />
					<stop offset="0.82" stopColor="var(--hero-sky-3)" />
					<stop offset="1" stopColor="var(--hero-sky-4)" />
				</linearGradient>
				<radialGradient id="hs-sun" cx="0.5" cy="0.5" r="0.5">
					<stop offset="0" stopColor="#fff7d6" />
					<stop offset="0.25" stopColor="#ffd27a" stopOpacity="0.95" />
					<stop offset="0.6" stopColor="#ff9a3d" stopOpacity="0.35" />
					<stop offset="1" stopColor="#ff7a18" stopOpacity="0" />
				</radialGradient>
				<linearGradient id="hs-fade" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0" stopColor="var(--hero-sky-1)" stopOpacity="1" />
					<stop offset="0.38" stopColor="var(--hero-sky-1)" stopOpacity="0.85" />
					<stop offset="0.62" stopColor="var(--hero-sky-1)" stopOpacity="0" />
				</linearGradient>
			</defs>

			<rect width="1440" height="400" fill="url(#hs-sky)" />
			<circle className="hs-sun" cx="1080" cy="300" r="190" fill="url(#hs-sun)" />

			{/* far hills */}
			<path
				className="hs-hill-far"
				d="M0,330 C160,300 300,318 460,306 C640,292 760,318 920,300 C1080,284 1240,312 1440,292 L1440,400 L0,400 Z"
			/>

			<g className="hs-wires">
				{WIRES.map((d, i) => (
					<path key={i} d={d} />
				))}
			</g>
			<g className="hs-pulses">
				{WIRES.map((d, i) => (
					<path key={i} d={d} style={{ animationDelay: `${(i % 6) * 0.55}s` }} />
				))}
			</g>
			<g className="hs-towers">
				{TOWERS.map((t, i) => (
					<Tower key={i} {...t} />
				))}
			</g>

			{/* near hills / trees */}
			<path
				className="hs-hill-near"
				d="M0,372 C120,352 220,366 340,356 C470,346 560,370 700,362 C860,352 980,374 1120,360 C1260,348 1360,366 1440,356 L1440,400 L0,400 Z"
			/>

			<rect width="1440" height="400" fill="url(#hs-fade)" />
		</svg>
	);
}
