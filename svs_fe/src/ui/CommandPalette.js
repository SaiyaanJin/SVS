import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "./ThemeContext";
import { NAV_ITEMS, SSO_LOGOUT_URL, withToken } from "./nav";
import { logout } from "./auth";

/** Ctrl/⌘ + K quick switcher for pages and common actions. */
export default function CommandPalette({ open, onClose, token, authed }) {
	const navigate = useNavigate();
	const { theme, toggleTheme } = useTheme();
	const [query, setQuery] = useState("");
	const [cursor, setCursor] = useState(0);
	const inputRef = useRef(null);
	const listRef = useRef(null);

	const commands = useMemo(() => {
		const pages = authed
			? NAV_ITEMS.map((n) => ({
					id: n.path,
					group: "Pages",
					label: n.label,
					hint: n.desc,
					icon: n.icon,
					tone: n.tone,
					run: () => navigate(withToken(n.path, token)),
			  }))
			: [];
		const actions = [
			{
				id: "theme",
				group: "Actions",
				label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
				hint: "Change the colour theme",
				icon: theme === "dark" ? "pi pi-sun" : "pi pi-moon",
				tone: "amber",
				run: toggleTheme,
			},
			{
				id: "top",
				group: "Actions",
				label: "Scroll to top",
				hint: "Jump to the top of this page",
				icon: "pi pi-arrow-up",
				tone: "blue",
				run: () => window.scrollTo({ top: 0, behavior: "smooth" }),
			},
		];
		if (authed)
			actions.push({
				id: "logout",
				group: "Actions",
				label: "Logout",
				hint: "Sign out via SSO",
				icon: "pi pi-sign-out",
				tone: "rose",
				run: () => logout(SSO_LOGOUT_URL),
			});
		return [...pages, ...actions];
	}, [authed, navigate, theme, toggleTheme, token]);

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return commands;
		return commands.filter((c) =>
			`${c.label} ${c.hint} ${c.group}`.toLowerCase().includes(q)
		);
	}, [commands, query]);

	useEffect(() => {
		if (open) {
			setQuery("");
			setCursor(0);
			const t = setTimeout(() => inputRef.current?.focus(), 30);
			return () => clearTimeout(t);
		}
	}, [open]);

	useEffect(() => setCursor(0), [query]);

	useEffect(() => {
		const el = listRef.current?.querySelector(`[data-idx="${cursor}"]`);
		el?.scrollIntoView({ block: "nearest" });
	}, [cursor]);

	if (!open) return null;

	const run = (cmd) => {
		onClose();
		setTimeout(cmd.run, 0);
	};

	const onKeyDown = (e) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setCursor((c) => Math.min(c + 1, filtered.length - 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setCursor((c) => Math.max(c - 1, 0));
		} else if (e.key === "Enter" && filtered[cursor]) {
			e.preventDefault();
			run(filtered[cursor]);
		} else if (e.key === "Escape") {
			onClose();
		}
	};

	let lastGroup = null;

	return (
		<div className="cmdk-backdrop" onMouseDown={onClose}>
			<div
				className="cmdk"
				role="dialog"
				aria-modal="true"
				aria-label="Search"
				onMouseDown={(e) => e.stopPropagation()}
			>
				<div className="cmdk-input">
					<i className="pi pi-search" />
					<input
						ref={inputRef}
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={onKeyDown}
						placeholder="Search pages, tools or actions…"
						aria-label="Search pages, tools or actions"
					/>
					<kbd>Esc</kbd>
				</div>
				<div className="cmdk-list" ref={listRef}>
					{filtered.length === 0 && (
						<div className="cmdk-empty">
							<i className="pi pi-inbox" />
							No results for “{query}”
						</div>
					)}
					{filtered.map((c, i) => {
						const header =
							c.group !== lastGroup ? (
								<div className="cmdk-group" key={`g-${c.group}`}>
									{c.group}
								</div>
							) : null;
						lastGroup = c.group;
						return (
							<React.Fragment key={c.id}>
								{header}
								<button
									type="button"
									data-idx={i}
									className={`cmdk-item ${i === cursor ? "active" : ""}`}
									onMouseEnter={() => setCursor(i)}
									onClick={() => run(c)}
								>
									<span className={`cmdk-icon tone-${c.tone}`}>
										<i className={c.icon} />
									</span>
									<span className="cmdk-text">
										<strong>{c.label}</strong>
										<small>{c.hint}</small>
									</span>
									<i className="pi pi-arrow-right cmdk-go" />
								</button>
							</React.Fragment>
						);
					})}
				</div>
				<div className="cmdk-foot">
					<span>
						<kbd>↑</kbd>
						<kbd>↓</kbd> navigate
					</span>
					<span>
						<kbd>Enter</kbd> open
					</span>
					<span>
						<kbd>Esc</kbd> close
					</span>
				</div>
			</div>
		</div>
	);
}
