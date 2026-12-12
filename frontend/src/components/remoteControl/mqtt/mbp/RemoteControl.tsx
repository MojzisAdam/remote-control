import { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import { useMqtt } from "@/hooks/useMqtt";
import { useMqttAutoReconnect } from "@/hooks/useMqttAutoReconnect";
import DeviceStates from "./DeviceStates";
import TemperatureDisplay from "./TemperatureDisplay";
import HomeDashboard from "./HomeOverview";
import TemperaturesChartContainer from "@/components/remoteControl/shared/charts/TemperaturesChart";
import MonthlyTemperaturesContainer from "@/components/remoteControl/shared/charts/MonthlyTemperatures";
import ConnectionStatusIndicator from "@/components/remoteControl/shared/ConnectionStatusIndicator";
import DeviceLoader from "@/components/remoteControl/shared/DeviceLoader";
import { LayoutDashboard, Sliders, Boxes, Box, RefreshCw, Loader2, Settings2 } from "lucide-react";
import DeviceParameters from "./DeviceParameters";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useDevices } from "@/hooks/useDevices";
import { useAuth } from "@/hooks/useAuth";
import { Device } from "@/api/devices/model";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getMbpTopicRoot, getRegisterDivisor, isModelUnset, MbpFormat, MbpModel } from "@/features/mbp/protocol";
import type { MbpDeviceData } from "@/features/mbp/types";
import { getMbpProfile } from "@/features/mbp/profiles";

interface MbpRemoteControlProps {
	device: Device;
	onDataReceived?: (data: MbpDeviceData) => void;
	onVersionUpdate?: (fwVersion: string, scriptVersion: string) => void;
}

const CONNECTION_TIMEOUT = 15000;

/** Registers of data/remote shown on the overview (both models; 11–20 and 284–287 only on Midea). */
const REMOTE_REGISTERS = [
	0, 1, 2, 3, 4, 5, 6, 11, 12, 14, 15, 16, 17, 18, 19, 20, 100, 101, 102, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 117, 120, 121,
	122, 124, 128, 129, 130, 132, 135, 136, 137, 138, 206, 210, 211, 265, 266, 267, 268, 284, 285, 286, 287,
];

interface MbpStatus {
	model?: MbpModel;
	ip_address?: string | null;
}

const deviceDataReducer = (state: MbpDeviceData, action: { type: string; payload?: MbpDeviceData }) => {
	switch (action.type) {
		case "UPDATE":
			return { ...state, ...action.payload };
		case "RESET":
			return {};
		default:
			return state;
	}
};

const MbpRemoteControl: React.FC<MbpRemoteControlProps> = ({ device, onDataReceived, onVersionUpdate }) => {
	const { t } = useTranslation("remote-control");
	const { updateDeviceVersions } = useDevices();
	const { client, connectionStatus, error, connectClient, disconnectClient, publishMessage, subscribeToTopic, lastMessage } = useMqtt(device.id);

	const { hasPermission } = useAuth();
	const canViewExtendedParams = hasPermission("edit-all-parameters");

	const topicRoot = useMemo(() => getMbpTopicRoot(device.id), [device.id]);
	// Controller model + temperature precision from the latest payload (scaling of raw values)
	const [format, setFormat] = useState<MbpFormat>({});
	const formatRef = useRef<MbpFormat>({});
	// Latest data/status: model "unset" means no telemetry until the model is chosen on the gateway
	const [gatewayStatus, setGatewayStatus] = useState<MbpStatus | null>(null);

	const [deviceData, dispatchDeviceData] = useReducer(deviceDataReducer, {});

	const [containerPageShown, setContainerPageShown] = useState<boolean>(false);
	const [deviceConnectionStatus, setDeviceConnectionStatus] = useState<"connecting" | "connected" | "disconnected" | "offline">("connecting");
	const [lastMessageTimestamp, setLastMessageTimestamp] = useState<number | null>(null);

	const isInitialized = useRef<boolean>(false);
	const isSubscribed = useRef<boolean>(false);
	const isExtendedSubscribed = useRef<boolean>(false);
	const hasPublishedInitialMessage = useRef<boolean>(false);

	const lastProcessedMessage = useRef<{ topic: string; message: string } | null>(null);
	const connectionTimeoutRef = useRef<NodeJS.Timeout | null>(null);

	const [activePage, setActivePage] = useState<"overview" | "parameters">("overview");

	const connectionStatusRef = useRef(deviceConnectionStatus);

	const [extendedData, setExtendedData] = useState<MbpDeviceData>({});
	const [showExtendedParams, setShowExtendedParams] = useState<boolean>(false);
	const [lastExtendedMessageTimestamp, setLastExtendedMessageTimestamp] = useState<number | null>(null);
	const [extendedReloading, setExtendedReloading] = useState<boolean>(false);
	const [showReloadButton, setShowReloadButton] = useState<boolean>(false);
	const [extendedReloadingStart, setExtendedReloadingStart] = useState<number | null>(null);

	const versionsUpdated = useRef<boolean>(false);

	useEffect(() => {
		versionsUpdated.current = false;
	}, [device.id]);

	useEffect(() => {
		if (deviceData.fw_v && deviceData.reg_130 && !versionsUpdated.current) {
			const updateVersions = async () => {
				versionsUpdated.current = true;

				try {
					if (onVersionUpdate) {
						onVersionUpdate(`${deviceData.reg_130}`, `${deviceData.fw_v}`);
					} else {
						// If onVersionUpdate is not provided, update device versions directly
						await updateDeviceVersions(device.id, `${deviceData.reg_130}`, `${deviceData.fw_v}`);
					}
				} catch (error) {
					console.error("Failed to update device versions:", error);
				}
			};

			if (device && (device.fw_version !== `${deviceData.reg_130}` || device.script_version !== `${deviceData.fw_v}`)) {
				updateVersions();
			}
		}
	}, [device.id, device.fw_version, device.script_version, deviceData.fw_v, deviceData.reg_130, updateDeviceVersions, onVersionUpdate]);

	useEffect(() => {
		connectionStatusRef.current = deviceConnectionStatus;
	}, [deviceConnectionStatus]);

	const startConnectionTimeout = useCallback(() => {
		if (connectionTimeoutRef.current) {
			clearTimeout(connectionTimeoutRef.current);
		}
		connectionTimeoutRef.current = setTimeout(() => {
			if (connectionStatusRef.current !== "connected") {
				setDeviceConnectionStatus("offline");
				console.log("Device connection timeout");
			}
		}, CONNECTION_TIMEOUT);
	}, []);

	const resetConnectionTimeout = useCallback(() => {
		setDeviceConnectionStatus("connected");
		setLastMessageTimestamp(Date.now());
		startConnectionTimeout();
	}, [startConnectionTimeout]);

	useEffect(() => {
		const setup = async () => {
			if (isInitialized.current) return;
			try {
				isInitialized.current = true;
				await connectClient();
				console.log("MQTT client connected");
				startConnectionTimeout();
			} catch (err) {
				console.error("Failed to connect MQTT client:", err);
				isInitialized.current = false;
			}
		};
		setup();
		return () => {
			if (connectionTimeoutRef.current) {
				clearTimeout(connectionTimeoutRef.current);
			}
			disconnectClient();
		};
	}, [connectClient, disconnectClient, startConnectionTimeout]);

	useEffect(() => {
		const setupSubscription = async () => {
			if (connectionStatus !== "connected" || isSubscribed.current) return;
			try {
				await subscribeToTopic([`${topicRoot}/data/remote`, `${topicRoot}/data/status`]);
				isSubscribed.current = true;
				sendInitialMessage();
			} catch (err) {
				console.error("Failed to subscribe to topic:", err);
				isSubscribed.current = false;
			}
		};

		const sendInitialMessage = async () => {
			if (connectionStatus !== "connected" || !isSubscribed.current || hasPublishedInitialMessage.current) return;
			try {
				const sendTopic = `${topicRoot}/cmd/remote_control`;
				await publishMessage(sendTopic, JSON.stringify({ send: 1 }), { qos: 1 });
				hasPublishedInitialMessage.current = true;
			} catch (err) {
				console.error("Failed to publish initial message:", err);
			}
		};

		setupSubscription();
		startConnectionTimeout();
	}, [connectionStatus, subscribeToTopic, publishMessage, topicRoot]);

	useEffect(() => {
		if (!lastMessage) return;

		// Compare the message object, not its content: after a reconnect the device may resend identical data, which still shows it is alive
		if (lastMessage === lastProcessedMessage.current) return;
		lastProcessedMessage.current = lastMessage;

		try {
			const { topic, message } = lastMessage;
			const payload = JSON.parse(message);

			if (topic === `${topicRoot}/data/status`) {
				// Status (every 5 min) only tells the model; it does not mean telemetry is flowing
				setGatewayStatus({ model: payload.model, ip_address: payload.ip_address });
				return;
			}

			resetConnectionTimeout();

			const nextFormat: MbpFormat = {
				model: payload.model ?? formatRef.current.model,
				precision: "precision" in payload ? payload.precision : formatRef.current.precision,
			};
			if (nextFormat.model !== formatRef.current.model || nextFormat.precision !== formatRef.current.precision) {
				formatRef.current = nextFormat;
				setFormat(nextFormat);
			}

			if (topic === `${topicRoot}/data/parameters`) {
				const formattedPayload = formatExtendedPayload(payload);
				setExtendedData((prev) => ({ ...prev, ...formattedPayload }));
				setLastExtendedMessageTimestamp(Date.now());
				if (extendedReloading) {
					setExtendedReloading(false);
					setExtendedReloadingStart(null);
					setShowReloadButton(false);
				}
				return;
			}

			let newData: MbpDeviceData = {};

			if (topic === `${topicRoot}/data/remote`) {
				newData = {
					...Object.fromEntries(REMOTE_REGISTERS.map((register) => [`reg_${register}`, payload[`reg_${register}`]])),
					script_version: payload.script_version,
					fhi: payload.fhi,
				};
			}

			dispatchDeviceData({ type: "UPDATE", payload: newData });

			if (onDataReceived) {
				try {
					onDataReceived(newData);
				} catch (callbackError) {
					console.error("Error in onDataReceived callback:", callbackError);
				}
			}

			if (!containerPageShown) {
				setContainerPageShown(true);
			}
		} catch (err) {
			console.error("Error processing MQTT message:", err);
		}
	}, [lastMessage, deviceData, onDataReceived, resetConnectionTimeout, containerPageShown, extendedReloading, topicRoot]);

	useEffect(() => {
		if (!lastMessageTimestamp) return;
		const intervalId = setInterval(() => {
			if (Date.now() - lastMessageTimestamp > CONNECTION_TIMEOUT) {
				setDeviceConnectionStatus("disconnected");
			}
		}, 5000);
		return () => clearInterval(intervalId);
	}, [lastMessageTimestamp]);

	const retryConnection = useCallback(async () => {
		setExtendedReloadingStart(Date.now());
		// A device timeout left over from before (e.g. from before the phone suspended the page) must not fire mid-retry
		if (connectionTimeoutRef.current) {
			clearTimeout(connectionTimeoutRef.current);
			connectionTimeoutRef.current = null;
		}
		try {
			setDeviceConnectionStatus("connecting");
			// Reset before reconnecting, so the stale-message check can't fire mid-retry and the new connection resubscribes.
			isSubscribed.current = false;
			isExtendedSubscribed.current = false;
			hasPublishedInitialMessage.current = false;
			setLastMessageTimestamp(null);
			setLastExtendedMessageTimestamp(null);
			setShowReloadButton(false);
			await disconnectClient();
			await connectClient();
			startConnectionTimeout();
		} catch (err) {
			console.error("Failed to retry connection:", err);
			setDeviceConnectionStatus("disconnected");
		}
	}, [connectClient, disconnectClient, startConnectionTimeout]);

	const displayedConnectionStatus = useMqttAutoReconnect({
		deviceConnectionStatus,
		brokerConnectionStatus: connectionStatus,
		lastMessageTimestamp,
		staleAfterMs: CONNECTION_TIMEOUT,
		reconnect: retryConnection,
	});

	const publishRegister = useCallback(
		async (command: "prmt_change_1" | "prmt_change_2", register: number, value: number) => {
			// The UI sends raw values; their scale must be known (Midea temperature precision)
			if (getRegisterDivisor(formatRef.current, register) === null) {
				console.error(`Register ${register} not written: temperature precision of the controller unknown`);
				return;
			}
			const message = JSON.stringify({
				reg_change: 1,
				reg_name: register,
				reg_value: value,
			});
			try {
				await publishMessage(`${topicRoot}/cmd/${command}`, message, { qos: 1 });
			} catch (error) {
				console.error("Failed to publish MQTT message:", error);
			}
		},
		[topicRoot, publishMessage],
	);

	const publishMqtt = useCallback((register: number, value: number) => publishRegister("prmt_change_1", register, value), [publishRegister]);

	const publishMqttExtended = useCallback((register: number, value: number) => publishRegister("prmt_change_2", register, value), [publishRegister]);

	const toggleExtendedParameters = useCallback(() => {
		if (!canViewExtendedParams) return;
		setShowExtendedParams((prev) => !prev);
	}, [canViewExtendedParams]);

	useEffect(() => {
		if (!showExtendedParams || connectionStatus !== "connected" || isExtendedSubscribed.current) {
			return;
		}

		const setupExtendedSubscription = async () => {
			try {
				setExtendedReloading(true);
				const topic = `${topicRoot}/data/parameters`;
				await subscribeToTopic(topic);
				isExtendedSubscribed.current = true;

				const sendTopic = `${topicRoot}/cmd/all_prmts`;
				await publishMessage(sendTopic, JSON.stringify({ send: 1 }), { qos: 1 });
			} catch (err) {
				console.error("Failed to subscribe to extended parameters topic:", err);
				isExtendedSubscribed.current = false;
				setShowExtendedParams(false);
			} finally {
				setExtendedReloading(false);
			}
		};

		setupExtendedSubscription();
	}, [showExtendedParams, connectionStatus, subscribeToTopic, publishMessage, topicRoot]);

	const refreshExtendedData = useCallback(async () => {
		setExtendedReloading(true);
		setExtendedReloadingStart(Date.now());
		setLastExtendedMessageTimestamp(null);
		setShowReloadButton(false);
		try {
			const sendTopic = `${topicRoot}/cmd/all_prmts`;
			await publishMessage(sendTopic, JSON.stringify({ send: 1 }));
		} catch (err) {
			console.error("Failed to refresh extended parameters:", err);
		}
	}, [topicRoot, publishMessage]);

	useEffect(() => {
		if ((deviceConnectionStatus === "disconnected" || deviceConnectionStatus === "offline") && isExtendedSubscribed.current) {
			if (client && connectionStatus === "connected") {
				client.unsubscribe(`${topicRoot}/data/parameters`);
			}
			isExtendedSubscribed.current = false;
		}
	}, [deviceConnectionStatus, client, connectionStatus, topicRoot]);

	useEffect(() => {
		if (deviceConnectionStatus === "connected" && lastExtendedMessageTimestamp) {
			const intervalId = setInterval(() => {
				if (Date.now() - lastExtendedMessageTimestamp > 30000) {
					setShowReloadButton(true);
					setExtendedReloading(true);
				} else {
					setShowReloadButton(false);
				}
			}, 5000);
			return () => clearInterval(intervalId);
		} else {
			setShowReloadButton(false);
		}
	}, [lastExtendedMessageTimestamp, deviceConnectionStatus]);

	useEffect(() => {
		if (extendedReloading && extendedReloadingStart) {
			const interval = setInterval(() => {
				if (Date.now() - extendedReloadingStart >= 30000) {
					setShowReloadButton(true);
				}
			}, 1000);
			return () => clearInterval(interval);
		}
	}, [extendedReloading, extendedReloadingStart]);

	const overviewData = useMemo(() => deviceData, [deviceData]);
	const temperatureData = useMemo(
		() => ({
			reg_2: deviceData.reg_2,
			reg_3: deviceData.reg_3,
			reg_4: deviceData.reg_4,
			reg_104: deviceData.reg_104,
			reg_105: deviceData.reg_105,
			reg_106: deviceData.reg_106,
			reg_107: deviceData.reg_107,
			reg_108: deviceData.reg_108,
			reg_109: deviceData.reg_109,
			reg_110: deviceData.reg_110,
			reg_111: deviceData.reg_111,
			reg_112: deviceData.reg_112,
			reg_113: deviceData.reg_113,
			reg_114: deviceData.reg_114,
			reg_115: deviceData.reg_115,
			reg_120: deviceData.reg_120,
			reg_121: deviceData.reg_121,
			reg_135: deviceData.reg_135,
			reg_136: deviceData.reg_136,
			reg_137: deviceData.reg_137,
		}),
		[deviceData],
	);

	const stateData = useMemo(
		() => ({
			reg_100: deviceData.reg_100,
			reg_101: deviceData.reg_101,
			reg_102: deviceData.reg_102,
			reg_122: deviceData.reg_122,
			reg_124: deviceData.reg_124,
			reg_128: deviceData.reg_128,
			reg_129: deviceData.reg_129,
			reg_132: deviceData.reg_132,
			reg_138: deviceData.reg_138,
			reg_130: deviceData.reg_130,
			script_version: deviceData.script_version,
		}),
		[deviceData],
	);

	const parametersData = useMemo(() => {
		if (showExtendedParams && canViewExtendedParams) {
			return { ...extendedData };
		}

		// Outside extended mode: the parameters marked user_access in the model's JSON (the flags
		// are the same in both languages), with their values from data/remote
		const definitions = getMbpProfile(format.model).parameters.en;
		const userParameters = Object.keys(definitions).filter((key) => definitions[key].user_access);

		return {
			...Object.fromEntries(userParameters.map((key) => [key, deviceData[key]])),
			// A gateway setting, not a controller parameter: shown to users with the permission
			fhi: canViewExtendedParams ? deviceData.fhi : undefined,
		} as MbpDeviceData;
	}, [showExtendedParams, extendedData, deviceData, canViewExtendedParams, format.model]);

	return (
		<div className="space-y-4">
			{/* Device connection status */}
			<div className="flex justify-between items-start">
				<ConnectionStatusIndicator
					deviceConnectionStatus={displayedConnectionStatus}
					lastMessageTimestamp={lastMessageTimestamp}
					retryConnection={retryConnection}
					connectionStatus={connectionStatus}
					error={error}
				/>
				{containerPageShown && (
					<div className="flex justify-center">
						<div className="bg-gray-100 dark:bg-zinc-800 p-1 rounded-lg shadow-sm">
							<div className="flex space-x-1">
								<button
									onClick={() => setActivePage("overview")}
									className={`p-2 rounded-lg transition-all duration-200 ${
										activePage === "overview"
											? "bg-white text-primary shadow-sm dark:bg-zinc-700 dark:text-primary"
											: "text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-zinc-700 dark:hover:text-gray-300"
									}`}
									aria-label={t("remote-control.buttonOverview")}
									title={t("remote-control.buttonOverview")}
								>
									<LayoutDashboard size={16} />
								</button>
								<button
									onClick={() => setActivePage("parameters")}
									className={`p-2 rounded-lg transition-all duration-200 ${
										activePage === "parameters"
											? "bg-white text-primary shadow-sm dark:bg-zinc-700 dark:text-primary"
											: "text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-zinc-700 dark:hover:text-gray-300"
									}`}
									aria-label={t("remote-control.buttonParameters")}
									title={t("remote-control.buttonParameters")}
								>
									<Sliders size={16} />
								</button>
							</div>
						</div>
					</div>
				)}
			</div>

			{/* Main content */}
			{containerPageShown ? (
				<div className="mt-8">
					{activePage === "overview" && (
						<div
							key="overview"
							className="flex flex-wrap items-start gap-8"
						>
							<div className="max-sm:-mx-[calc((100vw-100%)/2)] w-full max-sm:w-screen">
								<HomeDashboard
									deviceData={overviewData}
									format={format}
								/>
							</div>
							<div className="flex justify-between gap-4 max-md:gap-6 max-sm:flex-col max-[1600px]:flex-col w-full">
								<TemperaturesChartContainer device={device} />
								<MonthlyTemperaturesContainer device={device} />
							</div>
							<div className="flex gap-4 max-md:gap-6 max-sm:flex-col max-[1200px]:flex-col w-full">
								<TemperatureDisplay
									data={temperatureData}
									format={format}
								/>
								<DeviceStates
									data={stateData}
									format={format}
									hasExtendedView={canViewExtendedParams}
								/>
							</div>
						</div>
					)}
					{activePage === "parameters" && (
						<>
							{canViewExtendedParams && (
								<div className="mb-4 flex justify-end items-center space-x-4">
									{showExtendedParams && deviceConnectionStatus === "connected" && (
										<>
											{extendedReloading &&
												(showReloadButton ? (
													<Button
														variant="outline"
														size="icon"
														onClick={refreshExtendedData}
													>
														<RefreshCw />
													</Button>
												) : (
													<div>
														<Loader2
															className="animate-spin"
															size={16}
														/>
													</div>
												))}
										</>
									)}
									<Button
										size="icon"
										onClick={toggleExtendedParameters}
										variant={showExtendedParams ? "secondary" : "outline"}
									>
										{showExtendedParams ? <Boxes size={16} /> : <Box size={16} />}
									</Button>
								</div>
							)}
							<DeviceParameters
								deviceId={device.id}
								deviceData={parametersData}
								onUpdateParameter={showExtendedParams ? publishMqttExtended : publishMqtt}
								isExtendedMode={showExtendedParams}
								format={format}
							/>
						</>
					)}
				</div>
			) : gatewayStatus && isModelUnset(gatewayStatus) ? (
				<Alert className="mt-8 max-w-2xl mx-auto">
					<Settings2 className="h-4 w-4" />
					<AlertTitle>{t("modelUnset.title")}</AlertTitle>
					<AlertDescription>{t("modelUnset.description", { url: `http://${gatewayStatus.ip_address || device.ip || "<device>"}:8888` })}</AlertDescription>
				</Alert>
			) : (
				<DeviceLoader />
			)}
		</div>
	);
};

export const formatInt16 = (value: number): number => {
	return value > 32767 ? value - 65536 : value;
};

export type ExtendedPayload = Record<string, number | string | undefined>;

export const formatExtendedPayload = (payload: ExtendedPayload): ExtendedPayload => {
	const formatted = { ...payload };

	const keysToFormat: string[] = [];

	keysToFormat.forEach((key) => {
		const value = formatted[key];
		if (typeof value === "number") {
			formatted[key] = formatInt16(value);
		}
	});

	return formatted;
};

export default MbpRemoteControl;
