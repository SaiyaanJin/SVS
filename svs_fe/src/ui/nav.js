export const SSO_LOGOUT_URL = "https://sso.erldc.in/";

export const NAV_ITEMS = [
	{
		path: "/",
		label: "Dashboard",
		icon: "pi pi-th-large",
		desc: "Overview, data status & difference analytics",
		tone: "blue",
	},
	{
		path: "/Scada_Data",
		label: "SCADA Data",
		icon: "pi pi-bolt",
		desc: "Plot SCADA telemetry for selected stations",
		tone: "orange",
	},
	{
		path: "/Sem_Data",
		label: "Meter Data",
		icon: "pi pi-calculator",
		desc: "Special Energy Meter (SEM) readings & trends",
		tone: "green",
	},
	{
		path: "/SemVsScada",
		label: "SEM vs SCADA",
		icon: "pi pi-chart-line",
		desc: "Compare tie-lines, generate reports & letters",
		tone: "violet",
	},
	{
		path: "/Mapping",
		label: "Mapping Table",
		icon: "pi pi-table",
		desc: "Manage tie-line SCADA key & meter mapping",
		tone: "rose",
	},
];

export const withToken = (path, token) =>
	token ? `${path}?token=${encodeURIComponent(token)}` : path;

export const greeting = (d = new Date()) => {
	const h = d.getHours();
	if (h < 12) return "Good Morning";
	if (h < 17) return "Good Afternoon";
	return "Good Evening";
};

export const initials = (name = "") =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((p) => p[0].toUpperCase())
		.join("") || "U";
