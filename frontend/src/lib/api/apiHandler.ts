import { AxiosError } from "axios";
import { ClientErrorCode } from "@/lib/api/errorHandler";
import { tApi } from "@/lib/i18n/apiMessages";

// HTTP statuses with their own message in the "api" namespace (http.<status>).
const TRANSLATED_STATUSES = new Set([400, 401, 403, 404, 408, 409, 413, 419, 422, 429, 500, 502, 503, 504]);

/** Fallback text for an HTTP error whose response carries no message of its own. */
const getHttpStatusMessage = (statusCode: number): string => {
	if (TRANSLATED_STATUSES.has(statusCode)) {
		return tApi(`http.${statusCode}`);
	}
	return statusCode >= 500 ? tApi("http.500") : tApi("http.default", { status: statusCode });
};

/** Text for a request that never got an HTTP response. */
const getNoResponseMessage = (error: AxiosError): string => {
	if (error.code === AxiosError.ERR_CANCELED) {
		return tApi("network.canceled");
	}
	if (error.code === AxiosError.ETIMEDOUT || (error.code === AxiosError.ECONNABORTED && error.message?.includes("timeout"))) {
		return tApi("network.timeout");
	}
	if (error.code === AxiosError.ECONNABORTED || error.message?.includes("aborted")) {
		return tApi("network.canceled");
	}
	return navigator.onLine ? tApi("network.serverUnreachable") : tApi("network.offline");
};

/** Text for errors raised before a request was sent (axios interceptors) or by our own code. */
const getClientErrorMessage = (error: unknown): string => {
	const code = (error as { code?: string } | null)?.code;

	switch (code) {
		case ClientErrorCode.OFFLINE:
			return tApi("network.offline");
		case ClientErrorCode.CSRF_FAILED:
			return tApi("network.secureConnectionFailed");
		case ClientErrorCode.NETWORK:
			return navigator.onLine ? tApi("network.serverUnreachable") : tApi("network.offline");
		default:
			// Not a network problem: most likely a bug in an onSuccess callback or in response processing.
			console.error("Unexpected error while handling an API request:", error);
			return tApi("network.unexpected");
	}
};

type ApiHandlerParams = {
	apiCall: () => Promise<any>;
	onSuccess?: (response: any) => void;
	successMessage: string | null;
	/** Return a string to use it as the result's status message, or nothing to leave the status empty. */
	statusHandlers?: Record<number, (error: AxiosError) => string | null | void>;
};

export type ApiHandlerResult = {
	success: boolean;
	status: string | null;
	data: any | null;
	errors: Record<string, string[]> | null;
	statusCode: number | null;
};

export const handleApiRequest = async ({ apiCall, onSuccess, successMessage, statusHandlers = {} }: ApiHandlerParams): Promise<ApiHandlerResult> => {
	const result: ApiHandlerResult = {
		success: false,
		status: null,
		data: null,
		errors: null,
		statusCode: null,
	};

	try {
		const response = await apiCall();
		if (onSuccess) {
			onSuccess(response);
		}
		result.success = true;
		result.status = successMessage;
		result.data = response;
		result.statusCode = 200;
	} catch (error) {
		if (error instanceof AxiosError) {
			if (!error.response) {
				result.statusCode = -1;
				result.status = getNoResponseMessage(error);
				return result;
			}

			const statusCode = error.response.status;
			result.statusCode = statusCode;

			if (statusHandlers[statusCode]) {
				result.status = statusHandlers[statusCode](error) ?? null;
			} else {
				// The backend sends localized messages (Accept-Language), so prefer them over the generic fallback.
				result.status = error.response.data?.message || getHttpStatusMessage(statusCode);
			}

			result.errors = error.response.data?.errors || {};
		} else {
			result.status = getClientErrorMessage(error);
		}
	}

	return result;
};
