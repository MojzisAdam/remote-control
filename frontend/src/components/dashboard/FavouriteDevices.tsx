import React, { useState, useEffect, useMemo } from "react";
import { Device } from "@/api/devices/model";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { ArrowLeftRight, Check } from "lucide-react";
import { useDevices } from "@/hooks/useDevices";
import StatusMessage from "@/components/ui/StatusMessage";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";
import { setCachedFavouriteCount } from "@/lib/storage/dashboardCache";
import QuickAccessDeviceCard, { quickAccessStripClass } from "./QuickAccessDeviceCard";

interface FavouriteDevicesProps {
	moreInfo: (device: Device) => void;
	devices: Device[];
	showFavourites: boolean;
	showRecent: boolean;
	/** Recently visited device IDs, most recent first. */
	recentIds: string[];
	/** How many recently visited devices to show. */
	recentCount: number;
}

/** One strip with the recently used devices (highlighted, first) followed by the reorderable favourites. */
const FavouriteDevices: React.FC<FavouriteDevicesProps> = ({ moreInfo, devices, showFavourites, showRecent, recentIds, recentCount }) => {
	const { t } = useTranslation("dashboard");
	const { t: globalT } = useTranslation("global");

	const { error, editFavouriteOrder } = useDevices();

	const [orderedFavourites, setOrderedFavourites] = useState<Device[]>([]);
	const [editMode, setEditMode] = useState(false);

	const [statusInf, setStatusInf] = useState<string | null>(null);

	useEffect(() => {
		const sortedFavourites = devices.filter((device) => device.favourite).sort((a, b) => (a.favouriteOrder || 0) - (b.favouriteOrder || 0));
		setOrderedFavourites(sortedFavourites);
		// Remember the count so the next loading skeleton has the same shape.
		setCachedFavouriteCount(sortedFavourites.length);
	}, [devices]);

	// Skip IDs of devices the user no longer has, so the strip still fills up to the chosen count.
	const recentDevices = useMemo(() => {
		if (!showRecent) return [];
		const byId = new Map(devices.map((device) => [device.id, device]));
		return recentIds
			.map((id) => byId.get(id))
			.filter((device): device is Device => !!device)
			.slice(0, recentCount);
	}, [devices, showRecent, recentIds, recentCount]);

	const visibleFavourites = showFavourites ? orderedFavourites : [];

	const updateFavouriteOrder = async (newOrder: Device[]) => {
		try {
			const payload = newOrder.map((device, index) => ({
				deviceId: device.id,
				favouriteOrder: index + 1,
			}));

			const result = await editFavouriteOrder(payload);
			setStatusInf(result.status || error || null);

			if (result.success) {
				setStatusInf(null);
			}
		} catch {
			setStatusInf(globalT("errors.general-error-message"));
		}
	};

	const handleDragEnd = (result: DropResult) => {
		if (!result.destination) return;

		const newOrder = [...orderedFavourites];
		const [movedItem] = newOrder.splice(result.source.index, 1);
		newOrder.splice(result.destination.index, 0, movedItem);

		setOrderedFavourites(newOrder);
		updateFavouriteOrder(newOrder);
	};

	if (recentDevices.length === 0 && visibleFavourites.length === 0) {
		return null;
	}

	const recentTitle = recentDevices.length === 1 ? t("recent-devices.title-one") : t("recent-devices.title-many");
	const isMixed = recentDevices.length > 0 && visibleFavourites.length > 0;
	const title = isMixed ? t("quick-access-title") : recentDevices.length > 0 ? recentTitle : t("favourite-devices.title");

	return (
		<div className="w-full">
			{/* Header with Buttons */}
			<div className="flex justify-between items-center gap-4 mb-4 min-h-9">
				<h2 className="text-lg font-semibold">
					{isMixed ? (
						<>
							{/* The full combined title wraps badly on phones, so a short one is shown there */}
							<span className="sm:hidden">{t("quick-access-title-short")}</span>
							<span className="max-sm:hidden">{title}</span>
						</>
					) : (
						title
					)}
				</h2>
				{visibleFavourites.length > 1 && (
					<TooltipProvider>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant={editMode ? "default" : "outline"}
									onClick={() => setEditMode(!editMode)}
								>
									{editMode ? <Check className="h-4 w-4" /> : <ArrowLeftRight className="h-4 w-4" />}
								</Button>
							</TooltipTrigger>
							<TooltipContent>
								<p>{editMode ? t("favourite-devices.tooltip-order-stop") : t("favourite-devices.tooltip-order-start")}</p>
							</TooltipContent>
						</Tooltip>
					</TooltipProvider>
				)}
			</div>
			<div className="flex justify-end">
				{statusInf && (
					<StatusMessage
						className="mb-4"
						status={statusInf}
					/>
				)}
			</div>

			<div className={quickAccessStripClass}>
				{/* Recently used devices: highlighted and not draggable, kept outside the droppable so drag indexes stay correct */}
				{recentDevices.map((device) => (
					<QuickAccessDeviceCard
						key={`recent-${device.id}`}
						device={device}
						moreInfo={moreInfo}
						title={recentTitle}
						className="border-2 border-primary/70 dark:border-primary/50"
					/>
				))}

				{visibleFavourites.length > 0 && (
					<DragDropContext onDragEnd={handleDragEnd}>
						<Droppable
							droppableId="favouriteDevices"
							direction="horizontal"
						>
							{(provided) => (
								<div
									className="flex space-x-4"
									ref={provided.innerRef}
									{...provided.droppableProps}
								>
									{visibleFavourites.map((device, index) => (
										<Draggable
											key={device.id}
											draggableId={device.id}
											index={index}
											isDragDisabled={!editMode}
										>
											{(provided) => (
												<QuickAccessDeviceCard
													ref={provided.innerRef}
													device={device}
													moreInfo={moreInfo}
													actionsDisabled={editMode}
													{...provided.draggableProps}
													{...provided.dragHandleProps}
												/>
											)}
										</Draggable>
									))}
									{provided.placeholder}
								</div>
							)}
						</Droppable>
					</DragDropContext>
				)}
			</div>
		</div>
	);
};

export default FavouriteDevices;
