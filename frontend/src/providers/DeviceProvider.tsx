import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { Device } from "@/api/devices/model";
import { fetchDevice } from "@/api/devices/actions";
import { handleApiRequest } from "@/lib/api/apiHandler";
import { tApi } from "@/lib/i18n/apiMessages";

interface CachedDevice {
	device: Device;
	timestamp: number;
}

interface DeviceContextType {
	currentDevice: Device | null;
	isLoading: boolean;
	notFound: boolean;
	loadDevice: (deviceId: string) => Promise<void>;
	forceLoadDevice: (deviceId: string) => Promise<void>;
	updateDevice: (device: Device) => void;
}

interface DeviceContextValue extends DeviceContextType {
	/** The device ID last asked for, which isLoading and notFound belong to. */
	requestedId: string | null;
}

const CACHE_EXPIRATION = 5 * 60 * 1000;

const DeviceContext = createContext<DeviceContextValue | undefined>(undefined);

/** Device IDs appear in different letter case (URL vs. API), so they are compared case-insensitively. */
const sameDeviceId = (a: string | null | undefined, b: string | null | undefined): boolean => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export const DeviceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const [currentDevice, setCurrentDevice] = useState<Device | null>(null);
	const [isLoading, setIsLoading] = useState<boolean>(false);
	const [notFound, setNotFound] = useState<boolean>(false);
	const [requestedId, setRequestedId] = useState<string | null>(null);

	const currentDeviceIdRef = useRef<string | null>(null);
	const inFlightRef = useRef<Map<string, Promise<void>>>(new Map());
	const deviceCacheRef = useRef<Record<string, CachedDevice>>({});
	const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);

	const isCacheExpired = (timestamp: number): boolean => {
		return Date.now() - timestamp > CACHE_EXPIRATION;
	};

	/** Whether the device is still the one asked for last; responses for any other device only go to the cache. */
	const isCurrent = (deviceId: string): boolean => sameDeviceId(currentDeviceIdRef.current, deviceId);

	const fetchAndCacheDevice = useCallback((deviceId: string): Promise<void> => {
		setIsLoading(true);

		// Share one request per device between callers (the page and the sidebar both load it)
		const existing = inFlightRef.current.get(deviceId);
		if (existing) return existing;

		const request = (async () => {
			try {
				const result = await handleApiRequest({
					apiCall: () => fetchDevice(deviceId),
					successMessage: tApi("devices.fetched"),
					statusHandlers: {
						404: () => {
							if (isCurrent(deviceId)) setNotFound(true);
						},
					},
				});

				if (result.success) {
					const device = result.data.device;
					deviceCacheRef.current = {
						...deviceCacheRef.current,
						[deviceId]: {
							device,
							timestamp: Date.now(),
						},
					};
					if (isCurrent(deviceId)) {
						setCurrentDevice(device);
						setNotFound(false);
					}
				} else if (isCurrent(deviceId)) {
					setCurrentDevice(null);
					if (result.statusCode === 404) {
						setNotFound(true);
					}
				}
			} catch (error) {
				console.error("Error loading device:", error);
				if (isCurrent(deviceId)) setCurrentDevice(null);
			} finally {
				inFlightRef.current.delete(deviceId);
				if (isCurrent(deviceId)) setIsLoading(false);
			}
		})();

		inFlightRef.current.set(deviceId, request);
		return request;
	}, []);

	/** Marks the device as the one asked for, so state left over from another device is not shown for it. */
	const select = (deviceId: string) => {
		if (!sameDeviceId(currentDeviceIdRef.current, deviceId)) {
			setNotFound(false);
		}
		currentDeviceIdRef.current = deviceId;
		setRequestedId(deviceId);
	};

	const loadDevice = useCallback(
		async (deviceId: string): Promise<void> => {
			if (!deviceId) {
				setCurrentDevice(null);
				setNotFound(true);
				return;
			}

			select(deviceId);

			const cachedEntry = deviceCacheRef.current[deviceId];
			if (cachedEntry && !isCacheExpired(cachedEntry.timestamp)) {
				setCurrentDevice(cachedEntry.device);
				setNotFound(false);
				setIsLoading(false);
				return;
			}

			await fetchAndCacheDevice(deviceId);
		},
		[fetchAndCacheDevice]
	);

	const forceLoadDevice = useCallback(
		async (deviceId: string): Promise<void> => {
			if (!deviceId) {
				setCurrentDevice(null);
				setNotFound(true);
				return;
			}

			select(deviceId);

			await fetchAndCacheDevice(deviceId);
		},
		[fetchAndCacheDevice]
	);

	/** Caches the device, and shows it only when it is the device currently asked for. */
	const updateDevice = useCallback((device: Device): void => {
		deviceCacheRef.current = {
			...deviceCacheRef.current,
			[device.id]: {
				device,
				timestamp: Date.now(),
			},
		};
		if (isCurrent(device.id)) {
			setCurrentDevice(device);
		}
	}, []);

	useEffect(() => {
		return () => {
			if (refreshIntervalRef.current) {
				clearInterval(refreshIntervalRef.current);
			}
		};
	}, []);

	return (
		<DeviceContext.Provider
			value={{
				currentDevice,
				isLoading,
				notFound,
				loadDevice,
				forceLoadDevice,
				updateDevice,
				requestedId,
			}}
		>
			{children}
		</DeviceContext.Provider>
	);
};

/**
 * Device state shared by the device pages and the sidebar.
 * Pass the device ID from the URL: until the context holds that device, currentDevice is null and isLoading is true,
 * so a page never shows (or loads data for) the device that was open before.
 */
export const useDeviceContext = (deviceId?: string): DeviceContextType => {
	const context = useContext(DeviceContext);
	if (context === undefined) {
		throw new Error("useDeviceContext must be used within a DeviceProvider");
	}

	const { requestedId, ...rest } = context;
	if (deviceId === undefined) return rest;

	const matches = sameDeviceId(requestedId, deviceId) && (!rest.currentDevice || sameDeviceId(rest.currentDevice.id, deviceId));
	if (matches) return rest;

	return { ...rest, currentDevice: null, isLoading: true, notFound: false };
};
