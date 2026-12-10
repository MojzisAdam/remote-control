import React, { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Droplet, Gauge, Home, LayoutGrid, Settings, Sun, Thermometer, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getParameterDefinitions } from "@/features/mbp/parameters";
import { getMbpProfile } from "@/features/mbp/profiles";
import type { MbpFormat } from "@/features/mbp/protocol";
import { useDeviceParameterLogs } from "@/hooks/useDeviceParameterLogs";
import { isCzech } from "@/utils/langUtils";
import { setBitValue, setRangeValue } from "./parameters/bitfield";
import { groupParameters } from "./parameters/groupParameters";
import ParameterCard from "./parameters/ParameterCard";
import ParameterEditDrawer from "./parameters/ParameterEditDrawer";
import type { ParameterItem, ParameterValues, PendingUpdate } from "./parameters/types";
import { usePendingUpdates } from "./parameters/usePendingUpdates";

const groupIcons: Record<string, ReactNode> = {
	basicParameters: <Gauge className="w-4 h-4" />,
	commonRegulatorParameters: <Settings className="w-4 h-4" />,
	heatingCircuitParameters: <Thermometer className="w-4 h-4" />,
	domesticHotWaterParameters: <Droplet className="w-4 h-4" />,
	bivalentSourceParameters: <Zap className="w-4 h-4" />,
	photovoltaicParameters: <Sun className="w-4 h-4" />,
	roomThermostatParameters: <Home className="w-4 h-4" />,
	basicParameters2: <Gauge className="w-4 h-4" />,
	heatingCircuit2Parameters: <Thermometer className="w-4 h-4" />,
	extendedParameters: <LayoutGrid className="w-4 h-4" />,
};

interface DeviceParametersProps {
	deviceId: string;
	/** Raw values keyed "reg_N": the basic registers, or all parameters in extended mode. */
	deviceData: ParameterValues;
	/** Writes a raw value to a register. */
	onUpdateParameter: (register: number, value: number) => void;
	isExtendedMode?: boolean;
	format: MbpFormat;
}

/**
 * Parameters page of an mbp gateway: the model's parameters in tabs, each editable in a drawer.
 * A write stays "pending" until the device data confirms it (see usePendingUpdates). The open tab
 * and pending writes survive leaving the page (sessionStorage, per device).
 */
export const DeviceParameters: React.FC<DeviceParametersProps> = ({ deviceId, deviceData, onUpdateParameter, isExtendedMode = false, format }) => {
	const { logChange } = useDeviceParameterLogs();
	const { i18n, t } = useTranslation("remote-control");
	const czech = isCzech(i18n.language);

	const definitions = useMemo(() => getParameterDefinitions(format, czech), [format, czech]);
	const parameterGroups = getMbpProfile(format.model).parameters.groups;

	const groupedParameters = useMemo(
		() => groupParameters(deviceData, definitions, parameterGroups, isExtendedMode),
		[deviceData, definitions, parameterGroups, isExtendedMode],
	);
	// Tabs with at least one parameter, in the order of the profile's groups
	const availableGroups = useMemo(() => Object.keys(parameterGroups).filter((group) => group in groupedParameters), [groupedParameters, parameterGroups]);

	const { pendingUpdates, getPendingUpdate, getEffectiveBitfieldValue, addPendingUpdate, retryPendingUpdate, cancelPendingUpdate, restorePendingUpdates } =
		usePendingUpdates(deviceData, groupedParameters, definitions);

	const [activeTab, setActiveTab] = useState<string>("");
	const [editedItem, setEditedItem] = useState<ParameterItem | null>(null);
	// Counts openings of the drawer: each opening gets a new drawer, starting from the current value
	const [editSession, setEditSession] = useState(0);
	const [isDrawerOpen, setIsDrawerOpen] = useState(false);

	// Restore the tab and pending writes on mount, save them on unmount
	const storageKey = `deviceParamsState_${deviceId}`;
	const latestState = useRef({ activeTab, pendingUpdates });

	useEffect(() => {
		latestState.current = { activeTab, pendingUpdates };
	}, [activeTab, pendingUpdates]);

	useEffect(() => {
		const savedState = sessionStorage.getItem(storageKey);
		if (savedState) {
			try {
				const parsed = JSON.parse(savedState);
				setActiveTab(availableGroups.includes(parsed.activeTab) ? parsed.activeTab : availableGroups[0]);
				restorePendingUpdates(parsed.pendingUpdates);
			} catch (error) {
				console.error("Error parsing saved state", error);
			}
		} else {
			setActiveTab(availableGroups[0]);
		}
		return () => {
			sessionStorage.setItem(storageKey, JSON.stringify(latestState.current));
		};
	}, []);

	// Keep a tab open that exists (tabs appear as data arrives)
	useEffect(() => {
		if ((!activeTab || !availableGroups.includes(activeTab)) && availableGroups.length > 0) {
			setActiveTab(availableGroups[0]);
		}
	}, [availableGroups, activeTab]);

	const openEditor = (item: ParameterItem) => {
		if (item.value === null) return;
		setEditedItem(item);
		setEditSession((session) => session + 1);
		setIsDrawerOpen(true);
	};

	/** Writes a new raw value of an item; for a bit or range, merges it into its register first. */
	const saveParameter = (item: ParameterItem, newValue: number) => {
		if (item.value === newValue) return;

		const isBitfieldPart = item.originalParam?.type === "bitfield";
		const register = isBitfieldPart ? item.originalParam!.register : item.param.register;
		let registerValue = newValue;

		if (isBitfieldPart) {
			const current = getEffectiveBitfieldValue(item.originalKey!, register);
			registerValue =
				item.bitNumber !== undefined
					? setBitValue(current, item.bitNumber, newValue === 1)
					: setRangeValue(current, item.rangeConfig!.start_bit, item.rangeConfig!.end_bit, newValue);
			addPendingUpdate({ register, oldValue: item.value, newValue, bitNumber: item.bitNumber, rangeName: item.rangeName, parameterKey: item.key });
		} else {
			addPendingUpdate({ register, oldValue: item.value, newValue });
		}

		onUpdateParameter(register, registerValue);
		logChange(deviceId, {
			parameter: String(item.key),
			old_value: item.value !== null ? String(item.value) : "",
			new_value: String(newValue),
		});
	};

	/** Sends a failed write again. */
	const retryUpdate = (item: ParameterItem, update: PendingUpdate) => {
		retryPendingUpdate(update);

		if (!item.originalParam) {
			onUpdateParameter(item.param.register, update.newValue);
			return;
		}

		const current = getEffectiveBitfieldValue(item.originalKey!, item.originalParam.register);
		let registerValue = current;
		if (item.bitNumber !== undefined) {
			registerValue = setBitValue(current, item.bitNumber, update.newValue === 1);
		} else if (item.rangeConfig) {
			registerValue = setRangeValue(current, item.rangeConfig.start_bit, item.rangeConfig.end_bit, update.newValue);
		}
		onUpdateParameter(item.originalParam.register, registerValue);
	};

	const getItemPendingUpdate = (item: ParameterItem) => (item.originalParam ? getPendingUpdate(item.originalParam.register, item.key) : getPendingUpdate(item.param.register));

	return (
		<div className="w-full max-w-[1400px] mx-auto">
			{availableGroups.length > 0 ? (
				<Tabs
					value={activeTab}
					onValueChange={setActiveTab}
					className="flex flex-col xl:flex-row w-full gap-8 "
				>
					<div className="max-sm:-mx-[calc((100vw-100%)/2)] max-sm:w-screen mb-4 max-sm:bg-muted max-sm:overflow-x-scroll">
						<TabsList className="flex flex-row xl:flex-col max-xl:overflow-x-scroll xl:mb-0 xl:mr-4 xl:h-fit w-auto h-full gap-2 max-sm:justify-normal max-sm:w-fit max-sm:mx-auto max-sm:rounded-none">
							{availableGroups.map((group) => (
								<TabsTrigger
									key={group}
									value={group}
									className="flex items-center justify-center xl:justify-start gap-2 py-3 px-4 text-sm whitespace-nowrap xl:w-full rounded-lg
                data-[state=active]:bg-blue-50 data-[state=active]:text-primary dark:data-[state=active]:bg-background/50 dark:data-[state=active]:text-primary
                transition-all hover:bg-gray-200 dark:hover:bg-background/30 max-sm:first:ml-2 max-sm:last:mr-2"
								>
									{groupIcons[group]}
									<span className="hidden xl:inline">{t(`parameterGroups.${group}`)}</span>
								</TabsTrigger>
							))}
						</TabsList>
					</div>

					{availableGroups.map((group) => (
						<TabsContent
							key={group}
							value={group}
							className="mt-0 flex-1 w-full focus-visible:ring-0"
						>
							<Card className="shadow-sm">
								<CardHeader className="pb-2 mb-2">
									<CardTitle className="text-lg max-md:text-base flex items-center gap-2">
										{groupIcons[group]} {t(`parameterGroups.${group}`)}
									</CardTitle>
								</CardHeader>
								<CardContent className="">
									<div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
										{groupedParameters[group].map((item) => {
											const pendingUpdate = getItemPendingUpdate(item);
											return (
												<ParameterCard
													key={item.key}
													item={item}
													pendingUpdate={pendingUpdate}
													onEdit={() => openEditor(item)}
													onRetry={() => pendingUpdate && retryUpdate(item, pendingUpdate)}
													onCancel={() => pendingUpdate && cancelPendingUpdate(pendingUpdate)}
												/>
											);
										})}
									</div>
								</CardContent>
							</Card>
						</TabsContent>
					))}
				</Tabs>
			) : (
				<Card className="shadow-sm">
					<CardContent className="flex items-center justify-center p-8">
						<p className="text-gray-500">{t("parameterEdit.noParameters")}</p>
					</CardContent>
				</Card>
			)}

			{editedItem && (
				<ParameterEditDrawer
					key={editSession}
					item={editedItem}
					open={isDrawerOpen}
					onOpenChange={setIsDrawerOpen}
					onSave={(newValue) => saveParameter(editedItem, newValue)}
				/>
			)}
		</div>
	);
};

export default DeviceParameters;
