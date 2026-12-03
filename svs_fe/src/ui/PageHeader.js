import React from "react";
import { Link } from "react-router-dom";

/**
 * Compact gradient banner used at the top of every inner page.
 * `tone` picks the accent colour (blue | orange | green | violet | rose).
 */
export default function PageHeader({
	icon,
	title,
	subtitle,
	tone = "blue",
	homeTo = "/",
	actions,
}) {
	return (
		<section className={`page-header tone-${tone}`}>
			<div className="ph-glow" aria-hidden="true" />
			<div className="ph-grid" aria-hidden="true" />
			<div className="ph-content">
				<nav className="ph-crumbs" aria-label="Breadcrumb">
					<Link to={homeTo}>
						<i className="pi pi-home" /> Home
					</Link>
					<i className="pi pi-angle-right" />
					<span>{title}</span>
				</nav>
				<div className="ph-row">
					<span className="ph-icon">
						<i className={icon} />
					</span>
					<div className="ph-titles">
						<h1>{title}</h1>
						{subtitle && <p>{subtitle}</p>}
					</div>
					{actions && <div className="ph-actions">{actions}</div>}
				</div>
			</div>
		</section>
	);
}

/** Card wrapper with an optional title row. */
export function Panel({ title, icon, extra, children, className = "", ...rest }) {
	return (
		<section className={`ui-panel ${className}`} {...rest}>
			{(title || extra) && (
				<header className="ui-panel-head">
					{title && (
						<h2>
							{icon && (
								<span className="ui-panel-icon">
									<i className={icon} />
								</span>
							)}
							{title}
						</h2>
					)}
					{extra && <div className="ui-panel-extra">{extra}</div>}
				</header>
			)}
			{children}
		</section>
	);
}

/** Labelled form control slot used inside filter toolbars. */
export function Field({ label, htmlFor, icon, children, grow }) {
	return (
		<div className={`ui-field ${grow ? "grow" : ""}`}>
			{label && (
				<label htmlFor={htmlFor}>
					{icon && <i className={icon} />} {label}
				</label>
			)}
			{children}
		</div>
	);
}

/** Friendly placeholder shown before any data has been requested. */
export function EmptyState({ icon = "pi pi-chart-line", title, text }) {
	return (
		<div className="empty-state">
			<div className="es-icon">
				<i className={icon} />
			</div>
			<h3>{title}</h3>
			{text && <p>{text}</p>}
		</div>
	);
}

/** Full-screen loader overlay with the Grid-India mark. */
export function Loader({ show, label = "Loading data…" }) {
	if (!show) return null;
	return (
		<div className="app-loader" role="alert" aria-live="assertive" aria-busy="true">
			<div className="al-ring">
				<img src="/GI-Logo1.png" alt="" />
			</div>
			<div className="al-label">{label}</div>
		</div>
	);
}
