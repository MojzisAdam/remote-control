// Favourite devices only arrive together with the device list, so while the dashboard loads we cannot
// know how many there are. Remembering the count from the last visit lets the loading skeleton match
// what will appear (including showing nothing when the user has no favourites) instead of guessing.

const FAVOURITE_COUNT_KEY = "dashboard_favourite_count";

export const getCachedFavouriteCount = (): number | null => {
	try {
		const stored = localStorage.getItem(FAVOURITE_COUNT_KEY);
		if (stored === null) return null;
		const count = Number(stored);
		return Number.isInteger(count) && count >= 0 ? count : null;
	} catch {
		return null;
	}
};

export const setCachedFavouriteCount = (count: number) => {
	try {
		localStorage.setItem(FAVOURITE_COUNT_KEY, String(count));
	} catch {
		// Storage can be unavailable (private mode, quota); the skeleton then falls back to a default.
	}
};
