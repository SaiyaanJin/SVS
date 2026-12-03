import { Chart, Tooltip } from "chart.js";

// Shared Chart.js styling so every graph in the app looks consistent and
// follows the current light/dark theme (colours are read at build time).

const PALETTE = [
	"#3b82f6",
	"#ec4899",
	"#10b981",
	"#f59e0b",
	"#8b5cf6",
	"#06b6d4",
	"#ef4444",
	"#84cc16",
	"#f97316",
	"#6366f1",
];

const cssVar = (name, fallback) => {
	const v = getComputedStyle(document.documentElement)
		.getPropertyValue(name)
		.trim();
	return v || fallback;
};

/**
 * Entry transition shared by every graph: points/bars rise into place in a
 * left-to-right wave, series staggered. Runs on first draw (and whenever the
 * chart is rebuilt with new data); later updates such as legend toggles use a
 * plain, quick transition.
 */
const revealDelay = (ctx) => {
	if (ctx.type !== "data" || ctx.mode !== "default" || ctx.chart.$revealed) return 0;
	const n = ctx.chart.data.labels?.length || ctx.dataset?.data?.length || 1;
	if (n * (ctx.chart.data.datasets?.length || 1) > 12000) return 0; // very large: skip the wave
	return ctx.dataIndex * Math.min(900 / n, 45) + ctx.datasetIndex * 160;
};

export const REVEAL_ANIMATION = {
	duration: 850,
	easing: "easeOutQuart",
	delay: revealDelay,
	onComplete: ({ chart }) => {
		chart.$revealed = true;
	},
};

export const paletteColor = (i) => PALETTE[i % PALETTE.length];

export const seriesStyle = (i, overrides = {}) => ({
	borderColor: paletteColor(i),
	backgroundColor: paletteColor(i),
	borderWidth: 2,
	pointRadius: 0,
	pointHoverRadius: 5,
	pointHitRadius: 8,
	tension: 0.35,
	fill: false,
	...overrides,
});

export const zoomOptions = {
	zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: "xy" },
	pan: { enabled: true, mode: "xy" },
};

export function lineChartOptions({ xTitle, yTitle, y1Title } = {}) {
	const text = cssVar("--chart-text", "#42506f");
	const grid = cssVar("--chart-grid", "rgba(15,35,90,0.07)");
	const axis = (title, extra = {}) => ({
		title: title
			? { display: true, text: title, color: text, font: { weight: "600" } }
			: { display: false },
		ticks: { color: text, maxRotation: 0, autoSkipPadding: 16 },
		grid: { color: grid },
		border: { display: false },
		...extra,
	});
	const scales = {
		x: axis(xTitle, { grid: { display: false } }),
		y: axis(yTitle, { type: "linear", position: "left" }),
	};
	if (y1Title)
		scales.y1 = axis(y1Title, {
			type: "linear",
			position: "right",
			grid: { drawOnChartArea: false },
		});
	return {
		maintainAspectRatio: false,
		responsive: true,
		interaction: { mode: "index", intersect: false },
		animation: REVEAL_ANIMATION,
		normalized: true,
		plugins: {
			zoom: zoomOptions,
			legend: {
				position: "top",
				align: "start",
				labels: {
					color: text,
					usePointStyle: true,
					pointStyle: "circle",
					boxWidth: 8,
					padding: 16,
					font: { weight: "600" },
				},
			},
			tooltip: { enabled: false, external: externalTooltip, animation: false },
		},
		scales,
	};
}

/* ------------------------------------------------------------------ */
/* HTML tooltip rendered in <body>, so it is never clipped by the
   canvas. Label callbacks may return an array: the first line is the
   headline, the remaining lines are shown as a compact multi-column
   list (e.g. tie-line names). */

const esc = (v) =>
	String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const MAX_ITEMS = 60;
const OFFSET = 16; // gap between cursor/point and tooltip
const PAD = 12; // keep this far from the viewport edge
const FOLLOW = 0.3; // 0..1 per frame: how quickly the tooltip catches up

// One tooltip element shared by every chart, animated with a single
// requestAnimationFrame loop: it eases towards its target position instead
// of jumping, appears in place (fade + scale) instead of flying in from the
// last spot, and only flips sides when it truly no longer fits.
const tip = {
	el: null,
	inner: null,
	html: "",
	visible: false,
	side: 1, // 1 = right of cursor, -1 = left
	x: 0,
	y: 0,
	tx: 0,
	ty: 0,
	raf: 0,
};

function ensureTip() {
	if (tip.el) return tip.el;
	const el = document.createElement("div");
	el.id = "chart-tip";
	el.className = "chart-tip";
	el.setAttribute("role", "tooltip");
	const inner = document.createElement("div");
	inner.className = "ct-in";
	el.appendChild(inner);
	document.body.appendChild(el);
	tip.el = el;
	tip.inner = inner;
	window.addEventListener("scroll", hideTip, { passive: true, capture: true });
	return el;
}

function hideTip() {
	if (!tip.el || !tip.visible) return;
	tip.visible = false;
	tip.el.classList.remove("show");
	cancelAnimationFrame(tip.raf);
	tip.raf = 0;
}

const place = () => {
	tip.el.style.transform = `translate3d(${tip.x.toFixed(1)}px, ${tip.y.toFixed(1)}px, 0)`;
};

function step() {
	const dx = tip.tx - tip.x;
	const dy = tip.ty - tip.y;
	if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
		tip.x = tip.tx;
		tip.y = tip.ty;
		place();
		tip.raf = 0;
		return;
	}
	tip.x += dx * FOLLOW;
	tip.y += dy * FOLLOW;
	place();
	tip.raf = requestAnimationFrame(step);
}

// Solid colour for the legend dot. Gradient fills (bars) are CanvasGradient
// objects, so fall back to the dataset's solid hover/border colour.
function swatch(tooltip, i) {
	const lc = tooltip.labelColors?.[i] || {};
	const ds = tooltip.dataPoints?.[i]?.dataset || {};
	const isColor = (v) => typeof v === "string" && v && !/^rgba\(0,\s*0,\s*0,\s*0\.1\)$/.test(v);
	const isLine = (ds.type || tooltip.chart?.config?.type) === "line";
	const order = isLine
		? [ds.borderColor, lc.borderColor, lc.backgroundColor]
		: [ds.hoverBackgroundColor, lc.backgroundColor, lc.borderColor, ds.borderColor];
	return order.find(isColor) || "#94a3b8";
}

function buildHtml(tooltip) {
	let html = "";
	if (tooltip.title?.length)
		html += `<div class="ct-title">${tooltip.title.map(esc).join(" ")}</div>`;
	(tooltip.body || []).forEach((b, i) => {
		const [head, ...rest] = b.lines;
		const color = swatch(tooltip, i);
		html += `<div class="ct-row"><i style="background:${esc(color)}"></i><span>${esc(
			String(head || "").trim()
		)}</span></div>`;
		if (rest.length) {
			const shown = rest.slice(0, MAX_ITEMS);
			const cols = shown.length > 30 ? 3 : shown.length > 8 ? 2 : 1;
			html += `<ul class="ct-list" style="grid-template-columns:repeat(${cols}, max-content)">${shown
				.map((n) => `<li>${esc(n)}</li>`)
				.join("")}</ul>`;
			if (rest.length > MAX_ITEMS)
				html += `<div class="ct-more">+ ${rest.length - MAX_ITEMS} more</div>`;
		}
	});
	return html;
}

export function externalTooltip(context) {
	const { chart, tooltip } = context;
	const el = ensureTip();

	if (tooltip.opacity === 0 || !tooltip.body?.length) {
		hideTip();
		return;
	}

	// Only touch the DOM when the content actually changes
	const html = buildHtml(tooltip);
	if (html !== tip.html) {
		tip.inner.innerHTML = html;
		tip.html = html;
	}

	const rect = chart.canvas.getBoundingClientRect();
	// Follow the data point horizontally and the pointer vertically, so the
	// tooltip does not bounce up and down between bars of different heights
	const ev = chart._lastEvent;
	const cx = rect.left + tooltip.caretX;
	const cy = rect.top + (ev && typeof ev.y === "number" ? ev.y : tooltip.caretY);
	const w = el.offsetWidth;
	const h = el.offsetHeight;
	const vw = window.innerWidth;
	const vh = window.innerHeight;

	const fitsRight = cx + OFFSET + w <= vw - PAD;
	const fitsLeft = cx - OFFSET - w >= PAD;
	if (!tip.visible) tip.side = fitsRight || !fitsLeft ? 1 : -1;
	else if (tip.side === 1 && !fitsRight && fitsLeft) tip.side = -1;
	else if (tip.side === -1 && !fitsLeft && fitsRight) tip.side = 1;

	let x = tip.side === 1 ? cx + OFFSET : cx - OFFSET - w;
	x = Math.max(PAD, Math.min(x, vw - w - PAD));
	let y = cy - h / 2;
	y = Math.max(PAD, Math.min(y, vh - h - PAD));
	tip.tx = x;
	tip.ty = y;

	if (!tip.visible) {
		// Appear exactly where it belongs, then fade/scale in
		tip.x = x;
		tip.y = y;
		place();
		el.dataset.side = tip.side === 1 ? "right" : "left";
		el.getBoundingClientRect(); // commit start state so the transition runs
		el.classList.add("show");
		tip.visible = true;
		return;
	}
	el.dataset.side = tip.side === 1 ? "right" : "left";
	if (!tip.raf) tip.raf = requestAnimationFrame(step);
}

// Every chart in the app uses the HTML tooltip above. Chart.js' own tooltip
// animation is turned off so it does not fight with the follow animation.
Chart.register(Tooltip); // creates the tooltip defaults before we change them
Chart.defaults.plugins.tooltip.enabled = false;
Chart.defaults.plugins.tooltip.external = externalTooltip;
Chart.defaults.plugins.tooltip.animation = false;
