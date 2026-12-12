import { useState, useEffect, useCallback, useRef } from "react";
import mqtt, { MqttClient } from "mqtt";
import mqttConfig from "@/config/mqttConfig";

type ConnectionStatus = "connected" | "disconnected" | "connecting" | "reconnecting" | "error";

interface MqttState {
	client: mqtt.MqttClient | null;
	connectionStatus: ConnectionStatus;
	error: Error | null;
}

interface MqttOptions extends mqtt.IClientOptions {
	clientId?: string;
	username?: string;
	password?: string;
	clean?: boolean;
	keepalive?: number;
	connectTimeout?: number;
	reconnectPeriod?: number;
}

interface PublishOptions {
	qos?: 0 | 1 | 2;
	retain?: boolean;
	dup?: boolean;
}

interface SubscribeOptions {
	qos?: 0 | 1 | 2;
}

interface UseMqttReturn {
	client: MqttClient | null;
	connectionStatus: ConnectionStatus;
	error: Error | null;
	connectClient: (autoReconnect?: boolean) => Promise<void>;
	disconnectClient: () => Promise<void>;
	publishMessage: (topic: string, message: string, options?: PublishOptions) => Promise<void>;
	subscribeToTopic: (topic: string | string[], options?: SubscribeOptions) => Promise<void>;
	unsubscribeFromTopic: (topic: string | string[]) => Promise<void>;
	isSubscribed: (topic: string) => boolean;
	/** A new object for every received message, even when its content repeats. */
	lastMessage: { topic: string; message: string } | null;
}

/** How long to wait for a client to close before treating it as closed (a suspended socket may never confirm). */
const END_TIMEOUT_MS = 2000;

/**
 * One MQTT connection for a component.
 *
 * The functions it returns keep the same identity for the whole life of the component, and only the current client
 * may change the state: a replaced client (e.g. the socket that died while a phone suspended the page) can still emit
 * late "offline"/"error" events, which must not mark the new connection as lost.
 */
export const useMqtt = (deviceId: string): UseMqttReturn => {
	const [state, setState] = useState<MqttState>({
		client: null,
		connectionStatus: "disconnected",
		error: null,
	});

	const [lastMessage, setLastMessage] = useState<{
		topic: string;
		message: string;
	} | null>(null);
	const subscribedTopics = useRef<Set<string>>(new Set());
	const connectionTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const clientRef = useRef<MqttClient | null>(null);
	const statusRef = useRef<ConnectionStatus>("disconnected");

	const updateState = useCallback((update: Partial<MqttState>) => {
		if (update.connectionStatus) statusRef.current = update.connectionStatus;
		setState((prev) => ({ ...prev, ...update }));
	}, []);

	const clearConnectionTimeout = () => {
		if (connectionTimeoutRef.current) {
			clearTimeout(connectionTimeoutRef.current);
			connectionTimeoutRef.current = null;
		}
	};

	/** Closes a client without letting any of its later events reach the state. */
	const endClient = (client: MqttClient, force: boolean): Promise<void> =>
		new Promise<void>((resolve) => {
			client.removeAllListeners();
			// Keep a no-op error listener so a late socket error is not thrown as unhandled
			client.on("error", () => {});
			const fallback = setTimeout(resolve, END_TIMEOUT_MS);
			try {
				client.end(force, {}, () => {
					clearTimeout(fallback);
					resolve();
				});
			} catch {
				clearTimeout(fallback);
				resolve();
			}
		});

	// Connect to MQTT broker
	const connectClient = useCallback(
		async (autoReconnect = false): Promise<void> => {
			return new Promise<void>((resolve, reject) => {
				try {
					clearConnectionTimeout();

					const previous = clientRef.current;
					if (previous) {
						clientRef.current = null;
						endClient(previous, true);
					}
					subscribedTopics.current.clear();

					const defaultOptions: MqttOptions = {
						clientId: `mqtt-client-${deviceId}-${Math.random().toString(16).substring(2, 10)}`,
						clean: true,
						keepalive: 60,
						reconnectPeriod: autoReconnect ? 3000 : 0,
						connectTimeout: 30000,
						username: mqttConfig.username,
						password: mqttConfig.password,
						port: mqttConfig.port,
						protocolVersion: 4,
					};

					updateState({ client: null, connectionStatus: "connecting", error: null });

					const mqttClient = mqtt.connect(mqttConfig.broker, defaultOptions);
					clientRef.current = mqttClient;
					const isCurrent = () => clientRef.current === mqttClient;

					mqttClient.on("connect", () => {
						if (!isCurrent()) return;
						clearConnectionTimeout();
						updateState({ client: mqttClient, connectionStatus: "connected", error: null });
						resolve();
					});

					mqttClient.on("reconnect", () => {
						if (!isCurrent()) return;
						updateState({ connectionStatus: "reconnecting" });
					});

					mqttClient.on("error", (err) => {
						if (!isCurrent()) return;
						clearConnectionTimeout();
						updateState({ connectionStatus: "error", error: err });

						if (!autoReconnect) {
							mqttClient.end(true);
						}

						reject(err);
					});

					mqttClient.on("offline", () => {
						if (!isCurrent()) return;
						updateState({ connectionStatus: "disconnected" });

						if (!autoReconnect) {
							mqttClient.end(true);
						}
					});

					mqttClient.on("disconnect", () => {
						if (!isCurrent()) return;
						updateState({ connectionStatus: "disconnected" });
					});

					mqttClient.on("message", (topic, message) => {
						if (!isCurrent()) return;
						setLastMessage({
							topic,
							message: message.toString(),
						});
					});

					const timeout = defaultOptions.connectTimeout || 30000;
					connectionTimeoutRef.current = setTimeout(() => {
						if (isCurrent() && mqttClient.connected !== true) {
							const timeoutError = new Error("Device connection timeout");
							updateState({ connectionStatus: "error", error: timeoutError });
							mqttClient.end(true);
							reject(timeoutError);
						}
					}, timeout);
				} catch (error) {
					clearConnectionTimeout();
					updateState({ connectionStatus: "error", error: error as Error });
					reject(error);
				}
			});
		},
		[deviceId, updateState]
	);

	// Disconnect from MQTT broker
	const disconnectClient = useCallback(async (): Promise<void> => {
		clearConnectionTimeout();

		const client = clientRef.current;
		if (!client) return;

		clientRef.current = null;
		subscribedTopics.current.clear();
		// A socket that is no longer connected (e.g. after the phone suspended the page) can't finish a graceful
		// disconnect, so close it forcibly instead of waiting on it.
		await endClient(client, !client.connected);
		// A new connection may have been started meanwhile; it owns the state then.
		if (!clientRef.current) {
			updateState({ client: null, connectionStatus: "disconnected" });
		}
	}, [updateState]);

	const waitForConnection = useCallback(async (timeoutMs = 10000): Promise<void> => {
		return new Promise((resolve, reject) => {
			const startTime = Date.now();

			const checkConnection = () => {
				const status = statusRef.current;
				if (status === "connected" && clientRef.current) {
					resolve();
				} else if (status === "error") {
					reject(new Error("Connection failed"));
				} else if (Date.now() - startTime > timeoutMs) {
					reject(new Error("Connection timeout"));
				} else {
					setTimeout(checkConnection, 500);
				}
			};

			checkConnection();
		});
	}, []);

	// Publish message to a topic
	const publishMessage = useCallback(
		async (topic: string, message: string, options: PublishOptions = {}): Promise<void> => {
			await waitForConnection();
			return new Promise<void>((resolve, reject) => {
				const client = clientRef.current;
				if (!client) {
					reject(new Error("MQTT client not connected"));
					return;
				}

				const publishOptions: PublishOptions = {
					qos: options.qos ?? 0,
					retain: options.retain ?? false,
					dup: options.dup ?? false,
				};

				try {
					client.publish(topic, message, publishOptions, (error) => {
						if (error) {
							reject(error);
						} else {
							resolve();
						}
					});
				} catch (error) {
					reject(error);
				}
			});
		},
		[waitForConnection]
	);

	// Subscribe to a topic or array of topics
	const subscribeToTopic = useCallback(
		async (topic: string | string[], options: SubscribeOptions = {}): Promise<void> => {
			await waitForConnection();
			return new Promise<void>((resolve, reject) => {
				const client = clientRef.current;
				if (!client) {
					reject(new Error("MQTT client not connected"));
					return;
				}

				try {
					const finalOptions = { qos: options.qos ?? 1 };
					client.subscribe(topic, finalOptions, (error) => {
						if (error) {
							reject(error);
						} else {
							if (Array.isArray(topic)) {
								topic.forEach((t) => subscribedTopics.current.add(t));
							} else {
								subscribedTopics.current.add(topic);
							}
							resolve();
						}
					});
				} catch (error) {
					reject(error);
				}
			});
		},
		[waitForConnection]
	);

	// Unsubscribe from a topic or array of topics
	const unsubscribeFromTopic = useCallback(
		async (topic: string | string[]): Promise<void> => {
			await waitForConnection();
			return new Promise<void>((resolve, reject) => {
				const client = clientRef.current;
				if (!client) {
					reject(new Error("MQTT client not connected"));
					return;
				}

				try {
					client.unsubscribe(topic, (error) => {
						if (error) {
							reject(error);
						} else {
							if (Array.isArray(topic)) {
								topic.forEach((t) => subscribedTopics.current.delete(t));
							} else {
								subscribedTopics.current.delete(topic);
							}
							resolve();
						}
					});
				} catch (error) {
					reject(error);
				}
			});
		},
		[waitForConnection]
	);

	// Check if a topic is subscribed
	const isSubscribed = useCallback((topic: string): boolean => {
		return subscribedTopics.current.has(topic);
	}, []);

	// Close the connection on unmount
	useEffect(() => {
		return () => {
			clearConnectionTimeout();
			const client = clientRef.current;
			if (client) {
				clientRef.current = null;
				endClient(client, true);
			}
		};
	}, []);

	return {
		client: state.client,
		connectionStatus: state.connectionStatus,
		error: state.error,
		connectClient,
		disconnectClient,
		publishMessage,
		subscribeToTopic,
		unsubscribeFromTopic,
		isSubscribed,
		lastMessage,
	};
};
