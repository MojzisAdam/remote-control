/**
 * Error handler for network, CSRF, and session issues.
 *
 * Each event keeps a list of listeners, so registering one never replaces another.
 * Every register* function returns an unsubscribe function: return it from the useEffect
 * that registers, so stale closures are removed when deps change or the component unmounts.
 */
const networkErrorListeners = new Set();
const csrfFailureListeners = new Set();
const sessionExpiredListeners = new Set();

const subscribe = (listeners, callback) => {
	listeners.add(callback);
	return () => {
		listeners.delete(callback);
	};
};

const notify = (listeners, ...args) => {
	// Copy first, so a listener that unsubscribes while running does not affect iteration.
	[...listeners].forEach((listener) => {
		try {
			listener(...args);
		} catch (error) {
			console.error("Error in API error listener:", error);
		}
	});
};

/**
 * Kinds of network problems reported to the UI. The UI picks the (translated) text itself.
 */
export const NetworkErrorType = {
	OFFLINE: "offline",
	CONNECTION: "connection",
};

/**
 * Codes of errors raised by the axios interceptors before any HTTP response exists,
 * so that apiHandler can tell the user what actually happened.
 */
export const ClientErrorCode = {
	OFFLINE: "CLIENT_OFFLINE",
	CSRF_FAILED: "CLIENT_CSRF_FAILED",
	NETWORK: "CLIENT_NETWORK",
};

/**
 * @param {string} code one of ClientErrorCode
 * @param {string} message developer-facing message for logs
 */
export const createClientError = (code, message) => {
	const error = new Error(message);
	error.code = code;
	return error;
};

/**
 * Listen for network errors.
 * @param {(type: string) => void} callback receives one of NetworkErrorType
 * @returns {() => void} unsubscribe
 */
export const registerNetworkErrorCallback = (callback) => subscribe(networkErrorListeners, callback);

/**
 * Listen for CSRF failures.
 * @param {() => void} callback
 * @returns {() => void} unsubscribe
 */
export const registerCsrfFailureCallback = (callback) => subscribe(csrfFailureListeners, callback);

/**
 * Listen for session expiration (HTTP 401).
 * @param {() => void} callback
 * @returns {() => void} unsubscribe
 */
export const registerSessionExpiredCallback = (callback) => subscribe(sessionExpiredListeners, callback);

/**
 * Notify network error listeners.
 * @param {string} type one of NetworkErrorType
 */
export const handleNetworkError = (type) => notify(networkErrorListeners, type);

/**
 * Notify CSRF failure listeners.
 */
export const handleCsrfFailure = () => notify(csrfFailureListeners);

/**
 * Notify session expired listeners.
 */
export const handleSessionExpired = () => notify(sessionExpiredListeners);

// Expose a global reference for components to access if needed
if (typeof window !== "undefined") {
	window.errorAlertContext = window.errorAlertContext || {};
}
