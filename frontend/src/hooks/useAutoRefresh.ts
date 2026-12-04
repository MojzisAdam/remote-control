import { useCallback, useEffect, useRef, useState } from "react";

interface UseAutoRefreshOptions {
	/** Refresh this often while the page is visible. */
	intervalMs?: number;
	/** When the user comes back to the tab (or the network comes back), refresh if the data is older than this. */
	refreshOnReturnAfterMs?: number;
	/** Set to false to pause automatic refreshes (for example until the first load has finished). */
	enabled?: boolean;
}

const TICK_MS = 10000;

/**
 * Keeps data fresh while a page stays open: refreshes on an interval while the page is visible
 * and right away when the user returns to a tab whose data has gone stale.
 * Returns a `refresh` for a manual button; overlapping refreshes are skipped.
 */
export const useAutoRefresh = (refresh: () => Promise<unknown>, { intervalMs = 60000, refreshOnReturnAfterMs = 30000, enabled = true }: UseAutoRefreshOptions = {}) => {
	const [isRefreshing, setIsRefreshing] = useState(false);
	const lastRefreshRef = useRef(Date.now());
	const inFlightRef = useRef(false);
	const refreshRef = useRef(refresh);

	useEffect(() => {
		refreshRef.current = refresh;
	});

	const runRefresh = useCallback(async () => {
		if (inFlightRef.current) return;
		inFlightRef.current = true;
		setIsRefreshing(true);
		try {
			await refreshRef.current();
		} catch (err) {
			console.error("Refresh failed:", err);
		} finally {
			lastRefreshRef.current = Date.now();
			inFlightRef.current = false;
			setIsRefreshing(false);
		}
	}, []);

	useEffect(() => {
		if (!enabled) return;

		const isVisible = () => document.visibilityState === "visible";
		const age = () => Date.now() - lastRefreshRef.current;

		const tick = setInterval(() => {
			if (isVisible() && age() >= intervalMs) runRefresh();
		}, Math.min(TICK_MS, intervalMs));

		const handleReturn = () => {
			if (isVisible() && age() >= refreshOnReturnAfterMs) runRefresh();
		};

		document.addEventListener("visibilitychange", handleReturn);
		window.addEventListener("online", handleReturn);
		return () => {
			clearInterval(tick);
			document.removeEventListener("visibilitychange", handleReturn);
			window.removeEventListener("online", handleReturn);
		};
	}, [enabled, intervalMs, refreshOnReturnAfterMs, runRefresh]);

	return { refresh: runRefresh, isRefreshing };
};

export default useAutoRefresh;
