import React from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle, Clock, XCircle } from "lucide-react";
import { AutomationLog } from "@/api/automation/model";
import { Device } from "@/api/devices/model";
import { getActionTypeLabel } from "@/constants/automation";

/** What the runner reports for one action of a run (log details version 2) */
interface LogActionResult {
	type?: string;
	ok?: boolean;
	/** Short reason code when the action failed, translated under logs.errors */
	error?: string;
	message?: string;
	device_id?: string;
	field?: string;
	value?: unknown;
	topic?: string;
}

interface LogDetails {
	v?: number;
	trigger?: string;
	actions?: LogActionResult[];
	error?: string;
	// Fields of entries written before version 2
	title?: string;
	message?: string;
	user_id?: number | null;
	action_type?: string;
	reason?: string;
}

interface Line {
	ok: boolean;
	text: string;
	/** Neither success nor failure (shown muted) */
	info?: boolean;
}

const parseDetails = (details?: string): LogDetails | string | null => {
	if (!details) return null;
	try {
		const parsed = JSON.parse(details);
		return parsed && typeof parsed === "object" ? (parsed as LogDetails) : details;
	} catch {
		return details;
	}
};

/**
 * One automation run as readable sentences, one per action ("Notification sent: …", "Could not
 * set TS2 to 5 on Kitchen: the device does not have this setting"). Entries written by older
 * runners are shown as well as their content allows.
 */
const AutomationLogDescription: React.FC<{ log: AutomationLog; devices: Device[] }> = ({ log, devices }) => {
	const { t } = useTranslation("automations");
	const details = parseDetails(log.details);

	if (details === null) return <span className="text-muted-foreground">-</span>;
	if (typeof details === "string") return <span className="text-sm text-muted-foreground break-words">{details}</span>;

	const deviceName = (deviceId?: string) => {
		if (!deviceId) return "";
		const device = devices.find((d) => d.id.toLowerCase() === deviceId.toLowerCase());
		return device?.own_name || deviceId;
	};

	const reason = (code?: string) => t(`logs.errors.${code || "unexpected"}`, { defaultValue: t("logs.errors.unexpected") });

	const describeAction = (action: LogActionResult): Line => {
		const ok = !!action.ok;
		const params = {
			message: action.message ?? "",
			field: action.field ?? "",
			value: action.value === undefined || action.value === null ? "" : String(action.value),
			device: deviceName(action.device_id),
			topic: action.topic ?? "",
			action: t(getActionTypeLabel(action.type ?? "").labelKey, { defaultValue: action.type ?? "" }),
		};

		let text: string;
		switch (action.type) {
			case "notify":
				text = ok ? t("logs.entry.notifySent", params) : t("logs.entry.notifyFailed", params);
				break;
			case "device_control":
				text = ok ? t("logs.entry.deviceSet", params) : t("logs.entry.deviceSetFailed", params);
				break;
			case "mqtt_publish":
				text = ok ? t("logs.entry.mqttSent", params) : t("logs.entry.mqttFailed", params);
				break;
			case "log":
				text = t("logs.entry.logMessage", params);
				break;
			default:
				text = ok ? t("logs.entry.actionDone", params) : t("logs.entry.actionFailed", params);
		}

		return { ok, text: ok ? text : `${text}: ${reason(action.error)}` };
	};

	const lines: Line[] = [];

	if (details.v === 2) {
		details.actions?.forEach((action) => lines.push(describeAction(action)));
		if (details.error) lines.push({ ok: false, text: `${t("logs.entry.runFailed")}: ${reason(details.error)}` });
	} else if (details.title !== undefined && details.message !== undefined) {
		// Older notification entry
		const ok = log.status === "success";
		lines.push(describeAction({ type: "notify", ok, message: details.message, error: !ok && !details.user_id ? "no_recipient" : details.error }));
	} else if (details.reason !== undefined) {
		lines.push({ ok: true, info: true, text: t("logs.entry.conditionsNotMet") });
	} else if (details.action_type) {
		const ok = log.status === "success";
		lines.push(describeAction({ type: details.action_type.replace(/^path_/, ""), ok, error: details.error ? "unexpected" : undefined }));
	} else if (details.message !== undefined) {
		lines.push({ ok: true, text: t("logs.entry.logMessage", { message: details.message }) });
	} else if (details.error) {
		lines.push({ ok: false, text: `${t("logs.entry.runFailed")}: ${details.error}` });
	}

	if (lines.length === 0) return <span className="text-muted-foreground">-</span>;

	return (
		<ul className="space-y-1">
			{lines.map((line, index) => (
				<li
					key={index}
					className="flex items-start gap-1.5 text-sm"
				>
					{line.info ? (
						<Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
					) : line.ok ? (
						<CheckCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-green-500" />
					) : (
						<XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-red-500" />
					)}
					<span className={`break-words ${line.info ? "text-muted-foreground" : ""}`}>{line.text}</span>
				</li>
			))}
		</ul>
	);
};

export default AutomationLogDescription;
