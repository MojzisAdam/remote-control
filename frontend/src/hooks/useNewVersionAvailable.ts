import { useEffect, useState } from "react";

const CHECK_INTERVAL_MS = 5 * 60 * 1000;

/** Version of the build currently deployed on the server, or null if unknown. */
async function fetchDeployedVersion(): Promise<string | null> {
	try {
		// no-store plus a unique query: never answered from any cache, even with no server cache headers
		const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
		if (!res.ok) return null;
		const data = await res.json();
		return typeof data?.version === "string" ? data.version : null;
	} catch {
		// Offline, or the SPA fallback served index.html instead of JSON
		return null;
	}
}

/**
 * True once the server has a newer build than the one running in this tab.
 * Checks every few minutes while the tab is visible and whenever it becomes visible again.
 * Disabled in development, where no version.json is emitted.
 */
export function useNewVersionAvailable(): boolean {
	const [available, setAvailable] = useState(false);

	useEffect(() => {
		if (!import.meta.env.PROD || available) return;

		let cancelled = false;

		const check = async () => {
			if (document.visibilityState !== "visible") return;
			const deployed = await fetchDeployedVersion();
			if (!cancelled && deployed !== null && deployed !== __APP_VERSION__) {
				setAvailable(true);
			}
		};

		const intervalId = window.setInterval(check, CHECK_INTERVAL_MS);
		document.addEventListener("visibilitychange", check);

		return () => {
			cancelled = true;
			window.clearInterval(intervalId);
			document.removeEventListener("visibilitychange", check);
		};
	}, [available]);

	return available;
}
