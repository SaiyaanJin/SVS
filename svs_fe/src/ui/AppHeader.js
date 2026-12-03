import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "./ThemeContext";
import { NAV_ITEMS, SSO_LOGOUT_URL, initials, withToken } from "./nav";
import { logout } from "./auth";

const onLogout = (e) => {
	e.preventDefault();
	logout(SSO_LOGOUT_URL);
};

export default function AppHeader({ authed, token, user, onOpenPalette }) {
	const { pathname } = useLocation();
	const { theme, toggleTheme } = useTheme();
	const [scrolled, setScrolled] = useState(false);
	const [menuOpen, setMenuOpen] = useState(false);
	const [userOpen, setUserOpen] = useState(false);
	const [indicator, setIndicator] = useState({ left: 0, width: 0, opacity: 0 });
	const navRef = useRef(null);
	const userRef = useRef(null);

	const isActive = (path) =>
		path === "/" ? pathname === "/" : pathname.startsWith(path);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 8);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	// Close menus on navigation
	useEffect(() => {
		setMenuOpen(false);
		setUserOpen(false);
	}, [pathname]);

	// Close user dropdown when clicking outside
	useEffect(() => {
		if (!userOpen) return;
		const onDown = (e) => {
			if (userRef.current && !userRef.current.contains(e.target))
				setUserOpen(false);
		};
		document.addEventListener("mousedown", onDown);
		return () => document.removeEventListener("mousedown", onDown);
	}, [userOpen]);

	// Sliding active-tab indicator
	useLayoutEffect(() => {
		const measure = () => {
			const nav = navRef.current;
			if (!nav) return;
			const active = nav.querySelector(".nav-link.active");
			if (!active) {
				setIndicator((s) => ({ ...s, opacity: 0 }));
				return;
			}
			setIndicator({
				left: active.offsetLeft,
				width: active.offsetWidth,
				opacity: 1,
			});
		};
		measure();
		window.addEventListener("resize", measure);
		return () => window.removeEventListener("resize", measure);
	}, [pathname, authed]);

	return (
		<header className={`app-header ${scrolled ? "is-scrolled" : ""}`}>
			<div className="hdr-inner">
				<Link to={withToken("/", token)} className="brand" aria-label="Home">
					<img src="/GI-Logo1.png" alt="Grid-India" className="brand-logo" />
					<span className="brand-text">
						<span className="brand-hi">ग्रिड-इंडिया</span>
						<span className="brand-en">GRID-INDIA</span>
					</span>
					<span className="brand-sep" aria-hidden="true" />
					<span className="brand-app">
						<strong>ERLDC</strong>
						<span>SEM vs SCADA Portal</span>
					</span>
				</Link>

				{authed && (
					<nav className="main-nav" ref={navRef} aria-label="Main navigation">
						<span
							className="nav-indicator"
							style={{
								transform: `translateX(${indicator.left}px)`,
								width: indicator.width,
								opacity: indicator.opacity,
							}}
						/>
						{NAV_ITEMS.map((item) => (
							<Link
								key={item.path}
								to={withToken(item.path, token)}
								className={`nav-link ${isActive(item.path) ? "active" : ""}`}
								aria-current={isActive(item.path) ? "page" : undefined}
							>
								<i className={item.icon} />
								<span>{item.label}</span>
							</Link>
						))}
					</nav>
				)}

				<div className="hdr-actions">
					<button
						type="button"
						className="search-trigger"
						onClick={onOpenPalette}
						aria-label="Search (Ctrl + K)"
					>
						<i className="pi pi-search" />
						<span className="search-trigger-text">Search…</span>
						<kbd>Ctrl K</kbd>
					</button>

					<button
						type="button"
						className="icon-btn theme-toggle"
						onClick={toggleTheme}
						aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
						title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
					>
						<i
							key={theme}
							className={`pi ${theme === "dark" ? "pi-sun" : "pi-moon"} spin-in`}
						/>
					</button>

					{authed && (
						<div className="user-menu" ref={userRef}>
							<button
								type="button"
								className={`user-chip ${userOpen ? "open" : ""}`}
								onClick={() => setUserOpen((o) => !o)}
								aria-haspopup="menu"
								aria-expanded={userOpen}
							>
								<span className="user-avatar">{initials(user?.name)}</span>
								<span className="user-name">{user?.name || "User"}</span>
								<i className="pi pi-chevron-down user-caret" />
							</button>
							{userOpen && (
								<div className="user-dropdown" role="menu">
									<div className="ud-head">
										<span className="user-avatar lg">{initials(user?.name)}</span>
										<div>
											<div className="ud-name">{user?.name || "User"}</div>
											<div className="ud-meta">
												{user?.id ? `Emp. ID ${user.id}` : ""}
											</div>
										</div>
									</div>
									{user?.dept && (
										<div className="ud-dept">
											<i className="pi pi-building" /> {user.dept}
										</div>
									)}
									<div className="ud-sep" />
									<Link
										to={withToken("/", token)}
										className="ud-item"
										role="menuitem"
									>
										<i className="pi pi-th-large" /> Dashboard
									</Link>
									<button
										type="button"
										className="ud-item"
										role="menuitem"
										onClick={() => {
											setUserOpen(false);
											toggleTheme();
										}}
									>
										<i className={`pi ${theme === "dark" ? "pi-sun" : "pi-moon"}`} />
										{theme === "dark" ? "Light mode" : "Dark mode"}
									</button>
									<div className="ud-sep" />
									<a
										href={SSO_LOGOUT_URL}
										className="ud-item danger"
										role="menuitem"
										onClick={onLogout}
									>
										<i className="pi pi-sign-out" /> Logout
									</a>
								</div>
							)}
						</div>
					)}

					{authed && (
						<button
							type="button"
							className={`icon-btn menu-btn ${menuOpen ? "open" : ""}`}
							onClick={() => setMenuOpen((o) => !o)}
							aria-label="Toggle navigation menu"
							aria-expanded={menuOpen}
						>
							<span />
							<span />
							<span />
						</button>
					)}
				</div>
			</div>

			{authed && (
				<div className={`mobile-nav ${menuOpen ? "open" : ""}`}>
					{NAV_ITEMS.map((item, i) => (
						<Link
							key={item.path}
							to={withToken(item.path, token)}
							className={`mobile-link tone-${item.tone} ${
								isActive(item.path) ? "active" : ""
							}`}
							style={{ transitionDelay: menuOpen ? `${i * 40}ms` : "0ms" }}
						>
							<span className="ml-icon">
								<i className={item.icon} />
							</span>
							<span className="ml-text">
								<strong>{item.label}</strong>
								<small>{item.desc}</small>
							</span>
							<i className="pi pi-angle-right" />
						</Link>
					))}
					<a href={SSO_LOGOUT_URL} className="mobile-link tone-rose" onClick={onLogout}>
						<span className="ml-icon">
							<i className="pi pi-sign-out" />
						</span>
						<span className="ml-text">
							<strong>Logout</strong>
							<small>Sign out via SSO</small>
						</span>
					</a>
				</div>
			)}
		</header>
	);
}
