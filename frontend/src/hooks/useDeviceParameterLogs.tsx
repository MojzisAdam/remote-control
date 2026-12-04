import { useState } from "react";
import { handleApiRequest } from "@/lib/api/apiHandler";
import { tApi } from "@/lib/i18n/apiMessages";
import { logParameterChange, fetchParameterLogs } from "@/api/devices/actions";
import { DeviceParameterLog } from "@/api/devices/model";

export const useDeviceParameterLogs = () => {
	const [logs, setLogs] = useState<DeviceParameterLog[]>([]);
	const [loading, setLoading] = useState<boolean>(false);
	const [error, setError] = useState<string | null>(null);

	const logChange = async (deviceId: string, data: { parameter: string; old_value: string; new_value: string }) => {
		setLoading(true);
		setError(null);
		const result = await handleApiRequest({
			apiCall: () => logParameterChange(deviceId, data),
			successMessage: tApi("parameterLogs.logged"),
			statusHandlers: {
				404: () => tApi("devices.notFound"),
				500: () => tApi("parameterLogs.logFailed"),
			},
		});
		setLoading(false);
		if (!result.success) {
			setError(result.status || tApi("parameterLogs.logFailed"));
		}
		return result;
	};

	const fetchLogs = async (
		deviceId: string,
		filters: {
			search?: string;
			page?: number;
			pageSize?: number;
			sorting?: string;
		} = {}
	) => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => fetchParameterLogs(deviceId, filters),
			successMessage: tApi("parameterLogs.fetched"),
			statusHandlers: {
				404: () => setError(tApi("parameterLogs.notFound")),
			},
		});
		if (result.success) {
			const logsData = result.data.data || [];
			setLogs(logsData);
		}
		setLoading(false);
		return result;
	};

	return {
		logs,
		loading,
		error,
		logChange,
		fetchLogs,
	};
};

export default useDeviceParameterLogs;
