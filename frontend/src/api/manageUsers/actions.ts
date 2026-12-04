import { LastVisitedSettings, User } from "@/api/user/model";
import axios from "@/lib/api/axios";
import { Device } from "../devices/model";
import { SortingState } from "@tanstack/react-table";

// API call to register a new user
export const registerUser = async (userData: Partial<User>): Promise<User> => {
	const response = await axios.post("/users", userData);
	return response.data.data;
};

export const fetchUsers = async ({ page, pageSize, search, sorting }: { page: number; pageSize: number; search?: string; sorting?: SortingState }) => {
	const response = await axios.get("/users", {
		params: {
			page,
			pageSize,
			search,
			sorting: sorting?.map((s) => `${s.id}:${s.desc ? "desc" : "asc"}`).join(","),
		},
	});
	return response.data;
};

// API call to fetch a single user by ID
export const fetchUserById = async (id: number): Promise<User> => {
	const response = await axios.get(`/users/${id}`);
	return response.data.data;
};

// API call to update a user
export const updateUser = async (id: number, userData: Partial<User>): Promise<User> => {
	const response = await axios.put(`/users/${id}`, userData);
	return response.data.data;
};

// API call to delete a user
export const deleteUser = async (id: number): Promise<void> => {
	const response = await axios.delete(`/users/${id}`);
	return response.data.data;
};

// Move the device to the front of the user's recently visited devices
export const updateLastVisitedDevice = async (deviceId: string): Promise<{ lastVisitedDeviceIds: string[] }> => {
	const response = await axios.put("/user/last-visited-device", { device_id: deviceId });
	return response.data;
};

// Get the recently visited devices the user chose to show, most recent first
export const getLastVisitedDevices = async (): Promise<{ lastVisitedDevices: Device[] }> => {
	const response = await axios.get("/user/last-visited-device");
	return response.data;
};

// Save whether recently visited devices are shown on the dashboard and how many
export const updateLastVisitedSettings = async (settings: Partial<LastVisitedSettings>): Promise<LastVisitedSettings> => {
	const response = await axios.put("/user/last-visited-settings", settings);
	return response.data;
};

// Get the recently visited devices settings
export const getLastVisitedSettings = async (): Promise<LastVisitedSettings> => {
	const response = await axios.get("/user/last-visited-settings");
	return response.data;
};

// Reset user's password
export const resetUserPassword = async (userId: number, password: string, password_confirmation: string): Promise<void> => {
	await axios.post(`/users/${userId}/reset-password`, { password, password_confirmation });
};
