import { useCallback, useEffect, useRef, useState } from "react";

type DeviceConnectionStatus = "connecting" | "connected" | "disconnected" | "offline";
type BrokerConnectionStatus = "connected" | "disconnected" | "connecting" | "reconnecting" | "error";

interface UseMqttAutoReconnectOptions {
	/** The status the remote control derived from device messages. */
	deviceConnectionStatus: DeviceConnectionStatus;
	/** The status of the MQTT (cloud) connection itself. */
	brokerConnectionStatus: BrokerConnectionStatus;
	lastMessageTimestamp: number | null;
	/** How long without a device message counts as a lost connection. */
	staleAfterMs: number;
	/** Tears down and rebuilds the MQTT connection; must not throw. */
	reconnect: () => Promise<void>;
}

/**
 * Delay before each silent reconnect attempt. Once they are used up, the real status (and its dialog) is shown.
 * Several attempts, because a phone coming back from the background often needs a few seconds to get its network back.
 */
const RETRY_DELAYS_MS = [1000, 3000];

/**
 * Reconnects the remote control on its own after a connection that was working is lost,
 * typically because a phone suspended the page or the user switched tabs or apps.
 *
 * - When the page becomes visible again (or the network comes back), a connection that went quiet is rebuilt at once.
 * - When the connection drops while the page is visible, it is retried a few times before the user is told.
 *
 * Returns the status to show: "connecting" while a silent reconnect is still possible,
 * otherwise the real status. If the device was never reached, nothing changes and the user is told straight away.
 */
export const useMqttAutoReconnect = ({ deviceConnectionStatus, brokerConnectionStatus, lastMessageTimestamp, staleAfterMs, reconnect }: UseMqttAutoReconnectOptions): DeviceConnectionStatus => {
	const [isVisible, setIsVisible] = useState(() => document.visibilityState === "visible");
	const [isOnline, setIsOnline] = useState(() => navigator.onLine);
	const [hasConnected, setHasConnected] = useState(false);
	const [gaveUp, setGaveUp] = useState(false);
	/** Bumped when a reconnect finishes, so a connection that is still lost gets its next attempt. */
	const [settledAttempts, setSettledAttempts] = useState(0);

	const attemptsRef = useRef(0);
	const isReconnectingRef = useRef(false);
	/** Whether the cloud connection came up during the last attempt; if it did and the device still stays silent, retrying won't help. */
	const brokerReachedRef = useRef(false);
	const latestRef = useRef({ deviceConnectionStatus, lastMessageTimestamp, reconnect });

	useEffect(() => {
		latestRef.current = { deviceConnectionStatus, lastMessageTimestamp, reconnect };
	});

	useEffect(() => {
		if (brokerConnectionStatus === "connected") brokerReachedRef.current = true;
	}, [brokerConnectionStatus]);

	/** Starts one reconnect attempt, unless one is already running (then it does not use up an attempt). */
	const runReconnect = useCallback(async () => {
		if (isReconnectingRef.current) return;
		isReconnectingRef.current = true;
		attemptsRef.current += 1;
		brokerReachedRef.current = false;
		try {
			await latestRef.current.reconnect();
		} finally {
			isReconnectingRef.current = false;
			setSettledAttempts((count) => count + 1);
		}
	}, []);

	// A working connection refills the retry budget.
	useEffect(() => {
		if (deviceConnectionStatus === "connected") {
			attemptsRef.current = 0;
			setHasConnected(true);
			setGaveUp(false);
		}
	}, [deviceConnectionStatus]);

	const isBrokerDown = brokerConnectionStatus === "disconnected" || brokerConnectionStatus === "error";
	const isLost = deviceConnectionStatus === "disconnected" || deviceConnectionStatus === "offline" || (deviceConnectionStatus === "connected" && isBrokerDown);
	const canAutoReconnect = hasConnected && !gaveUp;

	// Retry a lost connection while the user is looking; a hidden page (or one without network) waits until it can succeed.
	// deviceConnectionStatus and settledAttempts are dependencies so that a failed attempt schedules the next one.
	useEffect(() => {
		if (!isLost || !canAutoReconnect || !isVisible || !isOnline) return;

		// Another attempt only helps when the last one failed to reach the cloud (e.g. the phone's network was not back yet).
		// If the cloud connection worked and the device still did not answer, the device itself is unreachable: say so now.
		const deviceUnreachable = attemptsRef.current > 0 && brokerReachedRef.current;
		if (attemptsRef.current >= RETRY_DELAYS_MS.length || deviceUnreachable) {
			setGaveUp(true);
			return;
		}

		// If one is already running, runReconnect does nothing and this runs again when it finishes.
		const timer = setTimeout(runReconnect, RETRY_DELAYS_MS[attemptsRef.current]);
		return () => clearTimeout(timer);
	}, [isLost, canAutoReconnect, isVisible, isOnline, deviceConnectionStatus, settledAttempts, runReconnect]);

	// Coming back to the page: start with a fresh retry budget, and rebuild a connection that still looks
	// connected but has gone quiet (the socket can die while the page is suspended without the browser noticing yet).
	useEffect(() => {
		const handleReturn = () => {
			if (document.visibilityState !== "visible") return;

			attemptsRef.current = 0;
			brokerReachedRef.current = false;
			setGaveUp(false);

			// This reconnect counts as the first attempt
			const { deviceConnectionStatus, lastMessageTimestamp } = latestRef.current;
			const isStale = lastMessageTimestamp !== null && Date.now() - lastMessageTimestamp > staleAfterMs;
			if (deviceConnectionStatus === "connected" && isStale) {
				runReconnect();
			}
		};

		const handleVisibilityChange = () => {
			setIsVisible(document.visibilityState === "visible");
			handleReturn();
		};

		const handlePageShow = (event: PageTransitionEvent) => {
			if (event.persisted) handleVisibilityChange();
		};

		const handleOnline = () => {
			setIsOnline(true);
			handleReturn();
		};

		const handleOffline = () => setIsOnline(false);

		document.addEventListener("visibilitychange", handleVisibilityChange);
		window.addEventListener("pageshow", handlePageShow);
		window.addEventListener("online", handleOnline);
		window.addEventListener("offline", handleOffline);
		return () => {
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			window.removeEventListener("pageshow", handlePageShow);
			window.removeEventListener("online", handleOnline);
			window.removeEventListener("offline", handleOffline);
		};
	}, [staleAfterMs, runReconnect]);

	// Without network the real status is shown; the reconnect starts once the network is back.
	return isLost && canAutoReconnect && isOnline ? "connecting" : deviceConnectionStatus;
};

export default useMqttAutoReconnect;
