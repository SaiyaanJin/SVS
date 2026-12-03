import React, { useEffect, useState } from "react";

export function ScrollTop() {
	const [show, setShow] = useState(false);
	useEffect(() => {
		const onScroll = () => setShow(window.scrollY > 400);
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	return (
		<button
			type="button"
			className={`scroll-top ${show ? "show" : ""}`}
			onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
			aria-label="Scroll to top"
		>
			<i className="pi pi-arrow-up" />
		</button>
	);
}

export default function AppFooter() {
	return (
		<footer className="app-footer">
			<div className="af-inner">
				<div className="af-left">
					<img src="/GI-Logo1.png" alt="" />
					<span>
						© {new Date().getFullYear()} Grid Controller of India Ltd. · Eastern
						Regional Load Dispatch Centre
					</span>
				</div>
				<div className="af-right">
					<span className="af-badge">
						<i className="pi pi-shield" /> Secure · Simple · Efficient
					</span>
					<span className="af-help">
						<i className="pi pi-headphones" /> Need help? Contact IT Helpdesk
					</span>
				</div>
			</div>
		</footer>
	);
}
