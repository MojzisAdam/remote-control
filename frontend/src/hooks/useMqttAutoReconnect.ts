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

/** Delay before each silent reconnect attempt. Once they are used up, the real status (and its dialog) is shown. */
const RETRY_DELAYS_MS = [1000];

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
	const [hasConnected, setHasConnected] = useState(false);
	const [gaveUp, setGaveUp] = useState(false);

	const attemptsRef = useRef(0);
	const isReconnectingRef = useRef(false);
	const latestRef = useRef({ deviceConnectionStatus, lastMessageTimestamp, reconnect });

	useEffect(() => {
		latestRef.current = { deviceConnectionStatus, lastMessageTimestamp, reconnect };
	});

	const runReconnect = useCallback(async () => {
		if (isReconnectingRef.current) return;
		isReconnectingRef.current = true;
		try {
			await latestRef.current.reconnect();
		} finally {
			isReconnectingRef.current = false;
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

	// Retry a lost connection while the user is looking; a hidden page waits until it is shown again.
	// deviceConnectionStatus is a dependency so that a failed attempt (connecting -> offline/disconnected) schedules the next one.
	useEffect(() => {
		if (!isLost || !canAutoReconnect || !isVisible) return;

		if (attemptsRef.current >= RETRY_DELAYS_MS.length) {
			setGaveUp(true);
			return;
		}

		const timer = setTimeout(() => {
			attemptsRef.current += 1;
			runReconnect();
		}, RETRY_DELAYS_MS[attemptsRef.current]);
		return () => clearTimeout(timer);
	}, [isLost, canAutoReconnect, isVisible, deviceConnectionStatus, runReconnect]);

	// Coming back to the page: start with a fresh retry budget, and rebuild a connection that still looks
	// connected but has gone quiet (the socket can die while the page is suspended without the browser noticing yet).
	useEffect(() => {
		const handleReturn = () => {
			if (document.visibilityState !== "visible") return;

			attemptsRef.current = 0;
			setGaveUp(false);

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

		document.addEventListener("visibilitychange", handleVisibilityChange);
		window.addEventListener("pageshow", handlePageShow);
		window.addEventListener("online", handleReturn);
		return () => {
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			window.removeEventListener("pageshow", handlePageShow);
			window.removeEventListener("online", handleReturn);
		};
	}, [staleAfterMs, runReconnect]);

	return isLost && canAutoReconnect ? "connecting" : deviceConnectionStatus;
};

export default useMqttAutoReconnect;
