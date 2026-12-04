export type User = {
	id: number;
	first_name: string;
	last_name: string;
	email: string;
	email_verified_at: string | null;
	created_at: string;
	updated_at: string;
	roles: string[];
	permissions: string[];
	has2FA: boolean;
	displayLastVisitedDevice: boolean;
	/** Recently visited device IDs, most recent first (up to MAX_LAST_VISITED_DEVICES). */
	lastVisitedDeviceIds: string[];
	/** How many of the recently visited devices the dashboard shows. */
	lastVisitedDeviceCount: number;
	preferred_language: string;
	force_password_change: boolean;
};

/** Mirrors User::MAX_LAST_VISITED_DEVICES on the backend. */
export const MAX_LAST_VISITED_DEVICES = 10;

export type LastVisitedSettings = {
	displayLastVisitedDevice: boolean;
	lastVisitedDeviceCount: number;
};

export type CodeData = {
	recovery_code?: string;
	code?: string;
};
