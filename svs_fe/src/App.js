import React, { useEffect, useState } from "react";
import {
	BrowserRouter as Router,
	Route,
	Routes,
	useLocation,
	useNavigate,
} from "react-router-dom";
import { PrimeReactProvider } from "primereact/api";
import axios from "axios";

import "primereact/resources/primereact.min.css";
import "primeflex/primeflex.css";
import "primeicons/primeicons.css";
import "./App.css";

import SemData from "./Components/Sem_Data";
import ScadaData from "./Components/Scada_Data";
import Dashboard from "./Components/Dashboard";
import SemVsScada from "./Components/SemVsScada";
import Mapping from "./Components/Mapping";

import { ThemeProvider } from "./ui/ThemeContext";
import AppHeader from "./ui/AppHeader";
import CommandPalette from "./ui/CommandPalette";
import AppFooter, { ScrollTop } from "./ui/AppFooter";
import { Loader } from "./ui/PageHeader";
import { useSsoSession } from "./ui/auth";
// Must come after every component import so it overrides their CSS
import "./ui/modern.css";

axios.defaults.baseURL = process.env.REACT_APP_API_BASE_URL;

function AppShell() {
	const location = useLocation();
	const navigate = useNavigate();
	const { status, token, user } = useSsoSession(location.search);
	const [paletteOpen, setPaletteOpen] = useState(false);

	const urlToken = new URLSearchParams(location.search).get("token");
	// Pages read the token from the URL, so put it back whenever a link drops it
	const ready = status === "ok" && !!token && urlToken === token;

	useEffect(() => {
		if (!token || urlToken === token) return;
		const params = new URLSearchParams(location.search);
		params.set("token", token);
		navigate(
			{ pathname: location.pathname, search: `?${params.toString()}`, hash: location.hash },
			{ replace: true }
		);
	}, [token, urlToken, location.pathname, location.search, location.hash, navigate]);

	// Global shortcut: Ctrl/⌘ + K opens the command palette
	useEffect(() => {
		const onKey = (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				setPaletteOpen((o) => !o);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, [location.pathname]);

	return (
		<div className="app-root">
			<AppHeader
				authed={ready}
				token={token}
				user={user}
				onOpenPalette={() => setPaletteOpen(true)}
			/>

			<main className="app-main">
				{ready ? (
					<div className="route-view" key={location.pathname}>
						<Routes location={location}>
							<Route
								path="/"
								element={
									<Dashboard user={user} onOpenPalette={() => setPaletteOpen(true)} />
								}
							/>
							<Route path="Sem_Data" element={<SemData />} />
							<Route path="Scada_Data" element={<ScadaData />} />
							<Route path="SemVsScada" element={<SemVsScada />} />
							<Route
								path="Mapping"
								element={<Mapping var6={noop} var2={noop} />}
							/>
						</Routes>
					</div>
				) : (
					<Loader show label="Verifying your session…" />
				)}
			</main>

			<AppFooter />
			<ScrollTop />
			<CommandPalette
				open={paletteOpen}
				onClose={() => setPaletteOpen(false)}
				token={token}
				authed={ready}
			/>
		</div>
	);
}

const noop = () => {};

function App() {
	return (
		<PrimeReactProvider value={{ ripple: false }}>
			<ThemeProvider>
				<Router>
					<AppShell />
				</Router>
			</ThemeProvider>
		</PrimeReactProvider>
	);
}

export default App;
