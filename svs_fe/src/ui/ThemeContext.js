import React, { createContext, useCallback, useContext, useState } from "react";

const ThemeContext = createContext({
	theme: "light",
	themeVersion: 0,
	toggleTheme: () => {},
});

const readInitialTheme = () => {
	try {
		return (
			document.documentElement.getAttribute("data-theme") ||
			localStorage.getItem("svs-theme") ||
			"light"
		);
	} catch {
		return "light";
	}
};

/**
 * Switches between the PrimeReact lara light/dark themes (served from
 * /public/themes) and keeps a `data-theme` attribute on <html> for our own
 * design tokens. `themeVersion` bumps once the new stylesheet has loaded so
 * charts can re-read CSS variables.
 */
export function ThemeProvider({ children }) {
	const [theme, setTheme] = useState(readInitialTheme);
	const [themeVersion, setThemeVersion] = useState(0);

	const applyTheme = useCallback((next) => {
		const root = document.documentElement;
		root.classList.add("theme-transition");
		root.setAttribute("data-theme", next);
		try {
			localStorage.setItem("svs-theme", next);
		} catch {}

		const link = document.getElementById("theme-link");
		if (link) {
			const href = link.getAttribute("href").replace(
				/lara-(light|dark)-blue/,
				`lara-${next}-blue`
			);
			// Load the new theme alongside the old one, then swap, to avoid a flash
			const clone = link.cloneNode();
			clone.setAttribute("href", href);
			clone.onload = () => {
				link.remove();
				clone.id = "theme-link";
				setThemeVersion((v) => v + 1);
			};
			clone.removeAttribute("id");
			link.parentNode.insertBefore(clone, link.nextSibling);
		} else {
			setThemeVersion((v) => v + 1);
		}
		window.setTimeout(() => root.classList.remove("theme-transition"), 450);
	}, []);

	const toggleTheme = useCallback(() => {
		setTheme((prev) => {
			const next = prev === "dark" ? "light" : "dark";
			applyTheme(next);
			return next;
		});
	}, [applyTheme]);

	return (
		<ThemeContext.Provider value={{ theme, themeVersion, toggleTheme }}>
			{children}
		</ThemeContext.Provider>
	);
}

export const useTheme = () => useContext(ThemeContext);
