import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import moment from "moment";
import { Button } from "primereact/button";
import { Chart } from "primereact/chart";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { Skeleton } from "primereact/skeleton";
import { ConfirmDialog, confirmDialog } from "primereact/confirmdialog";
import { Chart as ChartJS, registerables } from "chart.js";
import zoomPlugin from "chartjs-plugin-zoom";
import "primereact/resources/primereact.min.css";
import "primeflex/primeflex.css";
import "primeicons/primeicons.css";

import HeroScene from "../ui/HeroScene";
import HealthCard, { HealthStatus } from "../ui/HealthCard";
import { Loader, Panel } from "../ui/PageHeader";
import { useTheme } from "../ui/ThemeContext";
import { greeting } from "../ui/nav";
import { REVEAL_ANIMATION, externalTooltip } from "../ui/chartTheme";

ChartJS.register(...registerables, zoomPlugin);


const CHART_LABELS = [
	"BIHAR",
	"DVC",
	"ODISHA",
	"JHARKHAND",
	"SIKKIM",
	"WEST-BENGAL",
	"NTPC ER1",
	"NTPC ODISHA",
	"PG ER1",
	"PG ER2",
	"PG ODISHA PROJECT",
];
const CHART_KEYS = [
	"BH",
	"DV",
	"GR",
	"JH",
	"SI",
	"WB",
	"NTPC_ER_1",
	"NTPC_ODISHA",
	"PG_ER1",
	"PG_ER2",
	"PG_odisha_project",
];
const CHART_DIVISORS = [85, 32, 52, 35, 4, 52, 2, 0, 144, 76, 64];

const css = (name) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const alpha = (hex, a) => {
	const h = hex.replace("#", "");
	if (h.length !== 6) return hex;
	const n = parseInt(h, 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

const relDays = (ddmmyyyy) => {
	if (!ddmmyyyy || ddmmyyyy === "-") return "";
	const d = moment(ddmmyyyy, "DD-MM-YYYY");
	if (!d.isValid()) return "";
	return d.fromNow();
};

/** Shared Chart.js options for the combo (bar + line) charts. */
function comboOptions({ text, grid, xTitle, tooltipLabel, tooltipTitle, maxTicks, showAllTicks }) {
	const muted = { size: 11, weight: "600" };
	return {
		maintainAspectRatio: false,
		responsive: true,
		interaction: { mode: "index", intersect: false },
		layout: { padding: { top: 6, right: 4 } },
		plugins: {
			legend: {
				position: "top",
				align: "start",
				labels: {
					color: text,
					usePointStyle: true,
					pointStyle: "rectRounded",
					boxWidth: 10,
					boxHeight: 10,
					padding: 16,
					font: { size: 12, weight: "600" },
				},
			},
			tooltip: {
				enabled: false,
				external: externalTooltip,
				animation: false,
				callbacks: tooltipTitle
					? { label: tooltipLabel, title: tooltipTitle }
					: { label: tooltipLabel },
			},
			zoom: {
				zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: "x" },
				pan: { enabled: true, mode: "x" },
			},
		},
		animation: REVEAL_ANIMATION,
		normalized: true,
		scales: {
			x: {
				title: { display: !!xTitle, text: xTitle, color: text, font: muted },
				ticks: {
					color: text,
					font: muted,
					autoSkip: !showAllTicks,
					maxRotation: showAllTicks ? 35 : 0,
					maxTicksLimit: maxTicks,
				},
				grid: { display: false },
				border: { color: grid },
			},
			y: {
				title: { display: true, text: "Tie-lines", color: text, font: muted },
				beginAtZero: true,
				grace: "8%",
				ticks: { color: text, precision: 0, font: muted, padding: 6 },
				grid: { color: grid, drawTicks: false },
				border: { display: false, dash: [4, 4] },
			},
			y1: {
				position: "right",
				beginAtZero: true,
				grace: "8%",
				title: { display: true, text: "% difference", color: text, font: muted },
				ticks: { color: text, callback: (v) => v + "%", font: muted, padding: 6 },
				grid: { drawOnChartArea: false, drawTicks: false },
				border: { display: false },
			},
		},
		elements: {
			bar: { borderRadius: 6, borderSkipped: "bottom" },
			line: { tension: 0.4, cubicInterpolationMode: "monotone" },
			point: { radius: 3, hoverRadius: 6, borderWidth: 2 },
		},
	};
}

const barGradient = (color) => (ctx) => {
	const { chart } = ctx;
	const { ctx: c, chartArea } = chart;
	if (!chartArea) return alpha(color, 0.85);
	const g = c.createLinearGradient(0, chartArea.bottom, 0, chartArea.top);
	g.addColorStop(0, alpha(color, 0.55));
	g.addColorStop(1, alpha(color, 0.95));
	return g;
};

const lineGradient = (color) => (ctx) => {
	const { chart } = ctx;
	const { ctx: c, chartArea } = chart;
	if (!chartArea) return alpha(color, 0.15);
	const g = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
	g.addColorStop(0, alpha(color, 0.32));
	g.addColorStop(1, alpha(color, 0));
	return g;
};

function Dashboard(params) {
	const { themeVersion } = useTheme();
	const { user } = params;
	const Person_Name = user?.name;
	const User_id = user?.id;
	const Department = user?.dept;

	const [meter_date, setmeter_date] = useState();
	const [scada_db_date, setscada_db_date] = useState();
	const [meter_folder_date, setmeter_folder_date] = useState();
	const [loading, setLoading] = useState(false);
	const [loadingLabel, setLoadingLabel] = useState("Loading data…");
	const [now, setNow] = useState(new Date());

	const [maxdate, setMaxdate] = useState(null);
	const [dates, setDates] = useState(null);
	const [error_percent, seterror_percent] = useState(3);
	const [blocks, setblocks] = useState(70);
	const [onedate, setOnedate] = useState(null);
	const [one_error, setOneError] = useState(3);

	const [rangeData, setRangeData] = useState(null);
	const [dayData, setDayData] = useState(null);

	useEffect(() => {
		const t = setInterval(() => setNow(new Date()), 30000);
		return () => clearInterval(t);
	}, []);

	useEffect(() => {
		const fetchDashboardData = async () => {
			try {
				const { data } = await axios.post("/dashboard");
				if (data) {
					const meterDateRaw = data[0]?.meter_date?.[0]?.date;
					const scadaDateRaw = data[0]?.scada_db_date?.[0]?.Date;
					setmeter_date({
						date: meterDateRaw ? moment(meterDateRaw).format("DD-MM-YYYY") : "-",
					});
					setscada_db_date({
						Date: scadaDateRaw ? moment(scadaDateRaw).format("DD-MM-YYYY") : "-",
					});
					setmeter_folder_date(data[0]?.meter_folder_date || []);
					const meterDate = meterDateRaw ? new Date(meterDateRaw) : null;
					const scadaDate = scadaDateRaw ? new Date(scadaDateRaw) : null;
					if (meterDate && scadaDate) {
						const minDate = meterDate < scadaDate ? meterDate : scadaDate;
						const sixDaysAgo = new Date(minDate);
						sixDaysAgo.setDate(minDate.getDate() - 6);
						setDates([sixDaysAgo, minDate]);
						setMaxdate(minDate);
						setOnedate(minDate);
					}
				}
			} catch {}
		};

		fetchDashboardData();
	}, []);

	// Constituent-wise summary over a date range
	useEffect(() => {
		if (dates && dates.length === 2 && dates[0] && dates[1]) {
			const [startDate, endDate] = dates;
			setRangeData(null);
			(async () => {
				try {
					const { data } = await axios.post(
						`/dashboard_names?startDate=${moment(startDate).format(
							"YYYY-MM-DD"
						)}&endDate=${moment(endDate).format(
							"YYYY-MM-DD"
						)}&blocks=${blocks}&error_percent=${error_percent}`,
						{}
					);
					if (data) setRangeData(data);
				} catch (error) {
					console.error(error);
				}
			})();
		}
	}, [dates, blocks, error_percent]);

	// Block-wise analysis for a single day
	useEffect(() => {
		if (!onedate) return;
		setLoadingLabel("Analysing block-wise differences…");
		setLoading(true);
		(async () => {
			try {
				const { data } = await axios.post(
					`/dashboard_names_daywise?date=${moment(onedate).format(
						"YYYY-MM-DD"
					)}&blocks=${blocks}&error_percent=${one_error}`,
					{}
				);
				if (data) setDayData(data);
			} catch (error) {
				console.error(error);
			} finally {
				setLoading(false);
			}
		})();
	}, [onedate, blocks, one_error]);

	/* --------------------------------------------- derived chart models */
	const summary = useMemo(() => {
		if (!rangeData) return null;
		const s = {};
		const names = {};
		for (const [k, v] of Object.entries(rangeData)) {
			if (k === "total_count") continue;
			s[k] = [
				v.length,
				v.filter((i) => i[1] === 0).length,
				v.filter((i) => i[1] === 1).length,
			];
			const map = {};
			for (const [name, val] of v) {
				map[name] = map[name] || new Set();
				map[name].add(val);
			}
			names[k] = [
				Object.entries(map)
					.filter(([, set]) => set.has(0))
					.map(([name]) => `${name} To End`),
				Object.entries(map)
					.filter(([, set]) => set.has(1))
					.map(([name]) => `${name} Far End`),
			];
		}
		const withDiff = rangeData.total_count?.[0] || 0;
		const total = rangeData.total_count?.[1] || 0;
		return { s, names, withDiff, total, ok: Math.max(total - withDiff, 0) };
	}, [rangeData]);

	const topConstituents = useMemo(() => {
		if (!summary) return [];
		return CHART_KEYS.map((k, i) => ({
			name: CHART_LABELS[i],
			count: summary.s[k]?.[0] || 0,
			pct: CHART_DIVISORS[i] ? ((summary.s[k]?.[0] || 0) / CHART_DIVISORS[i]) * 100 : 0,
		}))
			.filter((c) => c.pct > 0)
			.sort((x, y) => y.pct - x.pct)
			.slice(0, 4);
	}, [summary]);

	const constituentChart = useMemo(() => {
		if (!summary) return null;
		const { s, names } = summary;
		const c1 = css("--chart-1"),
			c2 = css("--chart-2"),
			c4 = css("--chart-4");
		const text = css("--chart-text");
		const grid = css("--chart-grid");
		const surface = css("--surface") || "#fff";
		return {
			data: {
				labels: CHART_LABELS,
				datasets: [
					{
						type: "line",
						label: "% of tie-lines with difference",
						borderColor: c4,
						backgroundColor: c4,
						pointBackgroundColor: surface,
						pointBorderColor: c4,
						pointRadius: 4,
						borderWidth: 2.5,
						fill: false,
						data: CHART_KEYS.map((k, i) =>
							CHART_DIVISORS[i]
								? (((s[k]?.[0] || 0) / CHART_DIVISORS[i]) * 100).toFixed(2)
								: 0
						),
						yAxisID: "y1",
						order: 0,
					},
					{
						type: "bar",
						label: "To-end with difference",
						backgroundColor: barGradient(c2),
						hoverBackgroundColor: c2,
						data: CHART_KEYS.map((k) => s[k]?.[1] || 0),
						barPercentage: 0.9,
						categoryPercentage: 0.6,
						maxBarThickness: 26,
						order: 1,
					},
					{
						type: "bar",
						label: "Far-end with difference",
						backgroundColor: barGradient(c1),
						hoverBackgroundColor: c1,
						data: CHART_KEYS.map((k) => s[k]?.[2] || 0),
						barPercentage: 0.9,
						categoryPercentage: 0.6,
						maxBarThickness: 26,
						order: 1,
					},
				],
			},
			options: comboOptions({
				text,
				grid,
				showAllTicks: true,
				tooltipLabel: (context) => {
					const idx = context.dataIndex;
					const key = CHART_KEYS[idx];
					if (context.dataset.type === "line")
						return `${context.dataset.label}: ${context.parsed.y}%`;
					const list =
						context.datasetIndex === 1
							? names[key]?.[0] || []
							: names[key]?.[1] || [];
					return [`${context.dataset.label}: ${context.parsed.y}`, ...list];
				},
			}),
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [summary, themeVersion]);

	const blockChart = useMemo(() => {
		if (!dayData) return null;
		const c1 = css("--chart-1"),
			c4 = css("--chart-4");
		const text = css("--chart-text");
		const grid = css("--chart-grid");
		return {
			data: {
				labels: dayData[2],
				datasets: [
					{
						type: "line",
						label: "Max % difference",
						borderColor: c4,
						backgroundColor: lineGradient(c4),
						pointRadius: 0,
						pointHoverRadius: 5,
						pointBackgroundColor: c4,
						borderWidth: 2,
						fill: true,
						data: dayData[3],
						yAxisID: "y1",
						order: 0,
					},
					{
						type: "bar",
						label: "Tie-lines with difference",
						backgroundColor: barGradient(c1),
						hoverBackgroundColor: c1,
						data: dayData[1],
						barPercentage: 0.85,
						categoryPercentage: 0.9,
						borderRadius: 4,
						order: 1,
					},
				],
			},
			options: comboOptions({
				text,
				grid,
				xTitle: "Time block",
				maxTicks: 24,
				tooltipTitle: (items) => `Time block ${items[0]?.label ?? ""}`,
				tooltipLabel: (context) => {
					if (context.dataset.type === "line")
						return `Max difference: ${context.parsed.y}%`;
					const idx = Number(context.label);
					const list = dayData[0]?.[idx - 1] || [];
					return [`${context.parsed.y} tie-lines with difference`, ...list];
				},
			}),
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [dayData, themeVersion]);

	const worst = useMemo(() => {
		if (!summary) return null;
		let best = null;
		CHART_KEYS.forEach((k, i) => {
			if (!CHART_DIVISORS[i]) return;
			const pct = ((summary.s[k]?.[0] || 0) / CHART_DIVISORS[i]) * 100;
			if (!best || pct > best.pct) best = { name: CHART_LABELS[i], pct };
		});
		return best ? { ...best, pct: best.pct.toFixed(1) } : null;
	}, [summary]);

	const blockStats = useMemo(() => {
		if (!dayData) return null;
		const counts = (dayData[1] || []).map(Number);
		const maxes = (dayData[3] || []).map(Number);
		const affected = counts.filter((c) => c > 0).length;
		const peak = counts.length ? Math.max(...counts) : 0;
		const peakBlock = counts.indexOf(peak);
		return {
			affected,
			blocks: counts.length,
			peak,
			peakBlock: peakBlock >= 0 ? dayData[2]?.[peakBlock] : "-",
			maxPct: maxes.length ? Math.max(...maxes.filter((n) => !isNaN(n))) : 0,
		};
	}, [dayData]);

	const folder_delete = () => {
		setLoadingLabel("Deleting folder files…");
		setLoading(true);
		axios
			.post("/folder_delete")
			.then((response) => alert(response.data))
			.catch(() => {})
			.finally(() => setLoading(false));
	};

	const askDelete = () =>
		confirmDialog({
			header: "Delete meter folder files?",
			message:
				"This removes the meter files stored in the upload folder. This cannot be undone.",
			icon: "pi pi-exclamation-triangle",
			acceptClassName: "p-button-danger",
			acceptLabel: "Delete",
			rejectLabel: "Cancel",
			accept: folder_delete,
		});

	const healthPct =
		summary && summary.total ? Math.round((summary.ok / summary.total) * 100) : 0;
	const folderDate =
		meter_folder_date && meter_folder_date.length > 0
			? meter_folder_date[0].meter_folder_date
			: "-";

	/* -------------------------------------------------------------- UI */
	const stats = [
		{
			label: "SCADA DB up to",
			value: scada_db_date?.Date,
			icon: "pi pi-database",
			tone: "blue",
		},
		{
			label: "Meter DB up to",
			value: meter_date?.date,
			icon: "pi pi-server",
			tone: "green",
		},
		{
			label: "Meter folder up to",
			value: folderDate,
			icon: "pi pi-folder-open",
			tone: "amber",
		},
	];

	return (
		<>
			<Loader show={loading} label={loadingLabel} />
			<ConfirmDialog />

			{/* ---------------------------------------------------- Hero */}
			<section className="hero">
				<HeroScene />
				<div className="hero-content">
					<div className="hero-text">
						<span className="hero-eyebrow">
							<span className="live-dot" />
							{moment(now).format("ddd, DD MMM YYYY · hh:mm A")}
						</span>
						<h1 className="hero-name">
							{greeting(now)}, {Person_Name ? `${Person_Name}!` : "Welcome!"}{" "}
							<span className="wave" role="img" aria-label="wave">
								👋
							</span>
						</h1>
						<p className="hero-sub">
							ERLDC <strong>SEM vs SCADA</strong> Portal
							{Department ? ` · ${Department}` : ""}
							{User_id ? ` · ${User_id}` : ""}
						</p>
					</div>
					<button
						type="button"
						className="hero-search"
						onClick={params.onOpenPalette}
					>
						<i className="pi pi-search" />
						<span>Search pages, tools or actions…</span>
						<kbd>Ctrl K</kbd>
					</button>
				</div>
			</section>

			{/* --------------------------------------------------- Stats */}
			<div className="stat-grid">
				{stats.map((s, i) => (
					<div
						key={s.label}
						className={`stat-card tone-${s.tone}`}
						style={{ animationDelay: `${120 + i * 80}ms` }}
					>
						<span className="stat-icon">
							<i className={s.icon} />
						</span>
						<div>
							<div className="stat-label">{s.label}</div>
							<div className="stat-value">
								{s.value ? (
									<>
										{s.value}
										<small>{relDays(s.value)}</small>
									</>
								) : (
									<Skeleton width="8rem" height="1.4rem" />
								)}
							</div>
						</div>
					</div>
				))}
				<div
					className="stat-card action tone-rose"
					style={{ animationDelay: "360ms" }}
				>
					<span className="stat-icon">
						<i className="pi pi-trash" />
					</span>
					<div style={{ flex: 1 }}>
						<div className="stat-label">Maintenance</div>
						<div className="stat-value" style={{ fontSize: "0.95rem" }}>
							Folder files
						</div>
					</div>
					<Button
						size="small"
						severity="danger"
						outlined
						label="Clean up"
						icon="pi pi-trash"
						onClick={askDelete}
						aria-label="Delete Folder Files"
					/>
				</div>
			</div>

			{/* ----------------------------------------------- Analytics */}
			<section className="analytics">
				<div className="an-head">
					<div>
						<h2>Difference Analytics</h2>
						<p>
							Tie-lines where SEM and SCADA differ by more than{" "}
							<b>{error_percent ?? 0}%</b> for at least <b>{blocks ?? 0}</b> blocks
						</p>
					</div>
					<div className="an-controls">
						<label className="ctl" htmlFor="percent">
							<span>Difference</span>
							<InputNumber
								inputId="percent"
								value={error_percent}
								onValueChange={(e) => seterror_percent(e.value)}
								suffix=" %"
								max={100}
								min={0}
								showButtons
								buttonLayout="horizontal"
								incrementButtonIcon="pi pi-plus"
								decrementButtonIcon="pi pi-minus"
							/>
						</label>
						<label className="ctl" htmlFor="blocks">
							<span>Min. blocks</span>
							<InputNumber
								inputId="blocks"
								value={blocks}
								onValueChange={(e) => setblocks(e.value)}
								min={0}
								max={1000}
								showButtons
								buttonLayout="horizontal"
								incrementButtonIcon="pi pi-plus"
								decrementButtonIcon="pi pi-minus"
							/>
						</label>
						<label className="ctl ctl-date" htmlFor="daterange">
							<span>Period</span>
							<Calendar
								inputId="daterange"
								maxDate={maxdate}
								value={dates}
								onChange={(e) => setDates(e.value)}
								selectionMode="range"
								readOnlyInput
								hideOnRangeSelection
								dateFormat="dd M yy"
								placeholder="Select date range"
								showIcon
								iconDisplay="input"
							/>
						</label>
					</div>
				</div>

				<div className="kpi-row">
					{[
						{
							label: "Total tie-lines",
							value: summary?.total,
							icon: "pi pi-share-alt",
							tone: "blue",
						},
						{
							label: "With difference",
							value: summary?.withDiff,
							sub: summary?.total
								? `${(100 - healthPct).toFixed(0)}% of total`
								: "",
							icon: "pi pi-exclamation-triangle",
							tone: "rose",
						},
						{
							label: "Within limit",
							value: summary?.ok,
							sub: summary?.total ? `${healthPct}% of total` : "",
							icon: "pi pi-check-circle",
							tone: "green",
						},
						{
							label: "Most affected",
							value: worst?.name,
							sub: worst ? `${worst.pct}% of its tie-lines` : "",
							icon: "pi pi-map-marker",
							tone: "amber",
						},
					].map((k, i) => (
						<div
							key={k.label}
							className={`kpi tone-${k.tone}`}
							style={{ animationDelay: `${i * 70}ms` }}
						>
							<span className="kpi-icon">
								<i className={k.icon} />
							</span>
							<div className="kpi-body">
								<span className="kpi-label">{k.label}</span>
								{k.value !== undefined && k.value !== null ? (
									<strong className="kpi-value">{k.value}</strong>
								) : (
									<Skeleton width="4rem" height="1.6rem" />
								)}
								{k.sub && <span className="kpi-sub">{k.sub}</span>}
							</div>
						</div>
					))}
				</div>

				<div className="analytics-grid">
					<Panel
						title="Tie-line health"
						icon="pi pi-chart-pie"
						className="health-panel"
						extra={summary && <HealthStatus total={summary.total} ok={summary.ok} />}
					>
						{summary ? (
							<HealthCard
								total={summary.total}
								ok={summary.ok}
								withDiff={summary.withDiff}
								constituents={topConstituents}
							/>
						) : (
							<div>
								<Skeleton shape="circle" size="11rem" className="mx-auto mb-4" />
								<div className="flex gap-2 mb-3">
									<Skeleton height="4rem" />
									<Skeleton height="4rem" />
								</div>
								<Skeleton height="1rem" className="mb-2" />
								<Skeleton height="1rem" className="mb-2" />
								<Skeleton height="1rem" />
							</div>
						)}
					</Panel>

					<Panel
						title="Constituent-wise difference"
						icon="pi pi-chart-bar"
						extra={
							<span className="chart-hint">
								<i className="pi pi-search-plus" /> Scroll to zoom · drag to pan
							</span>
						}
					>
						{constituentChart ? (
							<div className="chart-box" style={{ height: 380 }}>
								<Chart
									type="bar"
									data={constituentChart.data}
									options={constituentChart.options}
								/>
							</div>
						) : (
							<Skeleton height="380px" borderRadius="14px" />
						)}
					</Panel>
				</div>

				<Panel
					title="Block-wise difference"
					icon="pi pi-clock"
					extra={
						<div className="an-controls">
							<label className="ctl" htmlFor="percent2">
								<span>Difference</span>
								<InputNumber
									inputId="percent2"
									value={one_error}
									onValueChange={(e) => setOneError(e.value)}
									suffix=" %"
									max={100}
									min={0}
									showButtons
									buttonLayout="horizontal"
									incrementButtonIcon="pi pi-plus"
									decrementButtonIcon="pi pi-minus"
								/>
							</label>
							<label className="ctl ctl-date" htmlFor="onedate">
								<span>Date</span>
								<Calendar
									inputId="onedate"
									value={onedate}
									onChange={(e) => setOnedate(e.value)}
									maxDate={maxdate}
									readOnlyInput
									dateFormat="dd M yy"
									placeholder="Select date"
									showIcon
									iconDisplay="input"
								/>
							</label>
						</div>
					}
				>
					{blockStats && (
						<div className="mini-stats">
							<div>
								<span>Blocks affected</span>
								<strong>
									{blockStats.affected}
									<small> / {blockStats.blocks}</small>
								</strong>
							</div>
							<div>
								<span>Peak tie-lines</span>
								<strong>
									{blockStats.peak}
									<small> in block {blockStats.peakBlock}</small>
								</strong>
							</div>
							<div>
								<span>Max difference</span>
								<strong>
									{isFinite(blockStats.maxPct) ? blockStats.maxPct : 0}
									<small>%</small>
								</strong>
							</div>
							<div className="mini-hint">
								<i className="pi pi-info-circle" /> Hover a bar to see the tie-lines ·
								scroll to zoom
							</div>
						</div>
					)}
					{blockChart ? (
						<div className="chart-box" style={{ height: 420 }}>
							<Chart type="bar" data={blockChart.data} options={blockChart.options} />
						</div>
					) : (
						<Skeleton height="420px" borderRadius="14px" />
					)}
				</Panel>
			</section>
		</>
	);
}

export default Dashboard;
