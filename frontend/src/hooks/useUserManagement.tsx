import { useState } from "react";
import { ApiHandlerResult, handleApiRequest } from "@/lib/api/apiHandler";
import { tApi } from "@/lib/i18n/apiMessages";
import {
	fetchUsers as fetchUsersApi,
	deleteUser as deleteUserApi,
	registerUser as registerUserApi,
	updateUser as updateUserApi,
	updateLastVisitedDevice,
	getLastVisitedDevices,
	updateLastVisitedSettings,
	getLastVisitedSettings,
	resetUserPassword,
} from "@/api/manageUsers/actions";
import { LastVisitedSettings } from "@/api/user/model";
import { SortingState } from "@tanstack/react-table";
import { InformationFormData } from "@/components/user-management/edit-user-modal";
import { InformationRegisterFormData } from "@/components/user-management/create-user-modal";
import { useAuthContext } from "@/providers/AuthContextProvider";

export const useUserManagement = () => {
	const [loading, setLoading] = useState(false);
	const { user } = useAuthContext();

	const fetchUsers = async ({ page, pageSize, search, sorting }: { page: number; pageSize: number; search: string; sorting: SortingState }): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => fetchUsersApi({ page, pageSize, search, sorting }),
			successMessage: tApi("users.fetched"),
			statusHandlers: {
				422: () => {
					return null;
				},
			},
		});
		setLoading(false);
		return result;
	};

	const registerUser = async (informationFormData: InformationRegisterFormData): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => registerUserApi(informationFormData),
			successMessage: tApi("users.created"),
			statusHandlers: {
				422: () => {
					return null;
				},
			},
		});
		setLoading(false);
		return result;
	};

	const deleteUser = async (userId: number): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => deleteUserApi(userId),
			successMessage: tApi("users.deleted"),
			statusHandlers: {
				422: () => {
					return null;
				},
			},
		});
		setLoading(false);
		return result;
	};

	const updateUser = async (userId: number, informationFormData: InformationFormData): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => updateUserApi(userId, informationFormData),
			successMessage: tApi("users.updated"),
			statusHandlers: {
				422: () => {
					return null;
				},
			},
		});
		setLoading(false);
		return result;
	};

	// Fetch the recently visited devices the user chose to show
	const fetchLastVisitedDevices = async (): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: getLastVisitedDevices,
			successMessage: null,
		});
		setLoading(false);
		return result;
	};

	// Move the device to the front of the recently visited devices
	const setLastVisited = async (deviceId: string): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => updateLastVisitedDevice(deviceId),
			successMessage: tApi("users.lastVisitedUpdated"),
			statusHandlers: {
				401: () => tApi("users.unauthorized"),
			},
			// Updated in place rather than through setUser: this runs on device pages, and a new user object
			// would re-run their effects. The dashboard reads the list when it mounts.
			onSuccess: (data) => {
				if (user && Array.isArray(data?.lastVisitedDeviceIds)) user.lastVisitedDeviceIds = data.lastVisitedDeviceIds;
			},
		});
		setLoading(false);
		return result;
	};

	// Save whether recently visited devices are shown on the dashboard and how many
	const saveLastVisitedSettings = async (settings: Partial<LastVisitedSettings>): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => updateLastVisitedSettings(settings),
			successMessage: tApi("users.lastVisitedSettingsUpdated"),
			statusHandlers: {
				401: () => tApi("users.unauthorized"),
			},
		});
		setLoading(false);
		return result;
	};

	// Fetch the recently visited devices settings
	const fetchLastVisitedSettings = async (): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: getLastVisitedSettings,
			successMessage: null,
		});
		setLoading(false);
		return result;
	};

	// Reset user password
	const resetPassword = async (userId: number, password: string, password_confirmation: string): Promise<ApiHandlerResult> => {
		setLoading(true);
		const result = await handleApiRequest({
			apiCall: () => resetUserPassword(userId, password, password_confirmation),
			successMessage: tApi("users.passwordReset"),
			statusHandlers: {
				422: () => {
					return null;
				},
			},
		});
		setLoading(false);
		return result;
	};

	return {
		loading,
		deleteUser,
		fetchUsers,
		updateUser,
		registerUser,
		fetchLastVisitedDevices,
		setLastVisited,
		saveLastVisitedSettings,
		fetchLastVisitedSettings,
		resetPassword,
	};
};
