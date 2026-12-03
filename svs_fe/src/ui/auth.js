import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";

/**
 * SSO session handling.
 *
 * - The SSO portal redirects here with `?token=<jwt>`. That token is saved in
 *   localStorage so it survives route changes, reloads and new browser tabs.
 * - It stays valid until its own `exp` time. When it expires, is rejected by
 *   the SSO server, or there is no token at all, the user is sent to SSO_LOGIN_URL.
 * - Logging out (or the token being cleared in another tab) ends the session
 *   in every open tab.
 */

export const SSO_LOGIN_URL = "https://sso.erldc.in/";
export const SSO_VERIFY_URL = "https://sso.erldc.in:5000/verify";
const TOKEN_KEY = "svs-token";

export const DEPT_MAP = {
	"IT-TS": "Information Technology (IT)",
	IT: "Information Technology (IT)",
	MO: "Market Operation (MO)",
	"MO-I": "Market Operation (MO)",
	"MO-II": "Market Operation (MO)",
	"MO-III": "Market Operation (MO)",
	"MO-IV": "Market Operation (MO)",
	MIS: "System Operation (SO)",
	SS: "System Operation (SO)",
	CR: "Control Room (CR)",
	SO: "System Operation (SO)",
	SCADA: "SCADA",
	CS: "Contracts & Services (CS)",
	TS: "Technical Services (TS)",
	HR: "Human Resource (HR)",
	COMMUNICATION: "Communication",
	"F&A": "Finance & Accounts (F&A)",
};

const store = {
	get() {
		try {
			return localStorage.getItem(TOKEN_KEY);
		} catch {
			return null;
		}
	},
	set(token) {
		try {
			localStorage.setItem(TOKEN_KEY, token);
		} catch {}
	},
	clear() {
		try {
			localStorage.removeItem(TOKEN_KEY);
		} catch {}
	},
};

const safeDecode = (token) => {
	try {
		return jwtDecode(token);
	} catch {
		return null;
	}
};

/** Expiry time in ms, or 0 if the token is unreadable. Tokens without `exp` never expire client-side. */
export const tokenExpiry = (token) => {
	const claims = token && safeDecode(token);
	if (!claims) return 0;
	return claims.exp ? claims.exp * 1000 : Infinity;
};

export const isTokenValid = (token) => tokenExpiry(token) > Date.now();

export const userFromClaims = (claims) =>
	claims
		? {
				name: claims.Person_Name,
				id: claims.User,
				dept: DEPT_MAP[claims.Department] || claims.Department,
		  }
		: null;

let redirecting = false;
export const redirectToSSO = (url = SSO_LOGIN_URL) => {
	if (redirecting) return;
	redirecting = true;
	store.clear();
	window.location.replace(url);
};

/** Clear the saved token everywhere, then go to the given SSO page. */
export const logout = (url) => redirectToSSO(url);

/** Token from the URL wins (fresh SSO login); otherwise the saved one. */
export const initialToken = (search) => {
	const fromUrl = new URLSearchParams(search).get("token");
	if (fromUrl && isTokenValid(fromUrl)) {
		store.set(fromUrl);
		return fromUrl;
	}
	const saved = store.get();
	if (saved && isTokenValid(saved)) return saved;
	store.clear();
	return null;
};

/**
 * Returns { status: "checking" | "ok", token, user }.
 * Never returns a "failed" state: on failure it redirects to SSO.
 */
export function useSsoSession(search) {
	const [token, setToken] = useState(() => initialToken(search));
	const [status, setStatus] = useState("checking");
	const [user, setUser] = useState(() => userFromClaims(token && safeDecode(token)));
	const verifiedFor = useRef(null);

	// Adopt a new token if the SSO portal redirects here again with a different one
	useEffect(() => {
		const fromUrl = new URLSearchParams(search).get("token");
		if (fromUrl && fromUrl !== token && isTokenValid(fromUrl)) {
			store.set(fromUrl);
			setToken(fromUrl);
		}
	}, [search, token]);

	// Verify each token once with the SSO server
	useEffect(() => {
		if (!token || !isTokenValid(token)) {
			redirectToSSO();
			return;
		}
		if (verifiedFor.current === token) return;
		let alive = true;
		setStatus("checking");
		axios
			.get(SSO_VERIFY_URL, { headers: { Token: token } })
			.then(({ data }) => {
				if (!alive) return;
				if (data === "User has logout" || data === "Bad Token") {
					redirectToSSO();
					return;
				}
				const claims = data && data.Final_Token ? safeDecode(data.Final_Token) : null;
				if (claims && !claims.Login) {
					redirectToSSO();
					return;
				}
				verifiedFor.current = token;
				if (claims) setUser(userFromClaims(claims));
				setStatus("ok");
			})
			.catch(() => {
				// SSO server unreachable: the token itself is still within its validity,
				// so let the user continue rather than locking them out.
				if (!alive) return;
				verifiedFor.current = token;
				setStatus("ok");
			});
		return () => {
			alive = false;
		};
	}, [token]);

	// Leave as soon as the token expires, and re-check when the tab becomes active
	// again (timers are throttled in background tabs).
	const checkExpiry = useCallback(() => {
		if (!token || !isTokenValid(token)) redirectToSSO();
	}, [token]);

	useEffect(() => {
		if (!token) return;
		const ms = tokenExpiry(token) - Date.now();
		// setTimeout overflows above ~24.8 days; long-lived tokens are covered by the focus check
		const timer = ms < 2 ** 31 - 1 ? setTimeout(checkExpiry, Math.max(ms, 0) + 500) : null;
		const onVisible = () => document.visibilityState === "visible" && checkExpiry();
		document.addEventListener("visibilitychange", onVisible);
		window.addEventListener("focus", checkExpiry);
		return () => {
			if (timer) clearTimeout(timer);
			document.removeEventListener("visibilitychange", onVisible);
			window.removeEventListener("focus", checkExpiry);
		};
	}, [token, checkExpiry]);

	// Keep every open tab in step: logout elsewhere ends this session too,
	// and a fresh login elsewhere is picked up here.
	useEffect(() => {
		const onStorage = (e) => {
			if (e.key !== TOKEN_KEY) return;
			if (!e.newValue) redirectToSSO();
			else if (e.newValue !== token && isTokenValid(e.newValue)) setToken(e.newValue);
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [token]);

	return { status, token, user };
}
