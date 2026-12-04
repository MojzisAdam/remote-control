import React, { useState, useEffect, useMemo } from "react";
import { Device } from "@/api/devices/model";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeftRight, Check, LaptopMinimal, History, CircleChevronRight } from "lucide-react";
import { useDevices } from "@/hooks/useDevices";
import { useAuth } from "@/hooks/useAuth";
import StatusMessage from "@/components/ui/StatusMessage";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getStatusColor } from "./DeviceCard";
import { useNavigate } from "react-router-dom";
import routes from "@/constants/routes";
import { useTranslation } from "react-i18next";
import { setCachedFavouriteCount } from "@/lib/storage/dashboardCache";

interface FavouriteDevicesProps {
	moreInfo: (device: Device) => void;
	devices: Device[];
	showFavourites: boolean;
	showLastVisited: boolean;
}

const cardClass = "p-4 bg-gray-50 dark:bg-zinc-900 rounded-lg shadow-md min-w-[250px] max-w-[250px] flex justify-between flex-col gap-6 relative";

const FavouriteDevices: React.FC<FavouriteDevicesProps> = ({ moreInfo, devices, showFavourites, showLastVisited }) => {
	const { t } = useTranslation("dashboard");
	const { t: globalT } = useTranslation("global");

	const { user, hasPermission } = useAuth();
	const navigate = useNavigate();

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

	const lastVisitedDevice = useMemo(() => {
		if (!user?.lastVisitedDeviceId) return null;
		return devices.find((device) => device.id === user.lastVisitedDeviceId) || null;
	}, [devices, user?.lastVisitedDeviceId]);

	const visibleLastVisited = showLastVisited ? lastVisitedDevice : null;
	const visibleFavourites = showFavourites ? orderedFavourites : [];
	const cardCount = (visibleLastVisited ? 1 : 0) + visibleFavourites.length;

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

	if (cardCount === 0) {
		return null;
	}

	const title = visibleFavourites.length > 0 ? t("favourite-devices.title") : t("favourite-devices.last-used-title");

	return (
		<div className="w-full">
			{/* Header with Buttons */}
			<div className="flex justify-between items-center mb-4 min-h-9">
				<h2 className="text-lg font-semibold">{title}</h2>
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

			<DragDropContext onDragEnd={handleDragEnd}>
				<Droppable
					droppableId="favouriteDevices"
					direction="horizontal"
				>
					{(provided) => (
						<div
							className="flex space-x-4 overflow-x-auto p-4 w-full border rounded-lg"
							ref={provided.innerRef}
							{...provided.droppableProps}
						>
							{/* Render the Last Visited Device (Non-Draggable) */}
							{visibleLastVisited && (
								<div
									className={`${cardClass} border-2 border-primary/70 dark:border-primary/50`}
									title={t("favourite-devices.last-used-title")}
								>
									<TooltipProvider>
										<Tooltip>
											<TooltipTrigger asChild>
												<div className={`absolute top-2.5 right-2.5 w-2 h-2 rounded-full shadow-md mb-2 ${getStatusColor(visibleLastVisited.status)}`} />
											</TooltipTrigger>
											<TooltipContent>
												<p>{visibleLastVisited.status}</p>
											</TooltipContent>
										</Tooltip>
									</TooltipProvider>
									<div>
										<div className="flex flex-col gap-2">
											<p className="text-sm font-semibold">{visibleLastVisited.own_name ? `${visibleLastVisited.own_name} (${visibleLastVisited.id})` : visibleLastVisited.id}</p>
											<p className="text-xs text-gray-500 dark:text-gray-400">{visibleLastVisited.description?.description}</p>
										</div>
									</div>
									<div className="flex gap-2 w-full justify-center align-middle">
										<Button
											variant="default"
											className="flex-1"
											onClick={() => navigate(routes.remoteControl(visibleLastVisited.id))}
										>
											<LaptopMinimal className="h-4 w-4" />
										</Button>
										{hasPermission("view-history") && (
											<Button
												variant="outline"
												className="flex-1"
												onClick={() => navigate(routes.history(visibleLastVisited.id))}
											>
												<History className="h-4 w-4" />
											</Button>
										)}
										<Button
											variant="secondary"
											onClick={() => moreInfo(visibleLastVisited)}
											className="flex-1"
										>
											<CircleChevronRight className="h-4 w-4" />
										</Button>
									</div>
								</div>
							)}

							{/* Render all favourite devices */}
							{visibleFavourites.map((device, index) => (
								<Draggable
									key={device.id}
									draggableId={device.id}
									index={index}
									isDragDisabled={!editMode}
								>
									{(provided) => (
										<div
											className={cardClass}
											ref={provided.innerRef}
											{...provided.draggableProps}
											{...provided.dragHandleProps}
										>
											<div>
												<TooltipProvider>
													<Tooltip>
														<TooltipTrigger asChild>
															<div className={`absolute top-3 right-3 w-2 h-2 rounded-full shadow-md mb-2 ${getStatusColor(device.status)}`} />
														</TooltipTrigger>
														<TooltipContent>
															<p>{device.status}</p>
														</TooltipContent>
													</Tooltip>
												</TooltipProvider>
												<div className="flex flex-col gap-2">
													<p className="text-sm font-semibold">{device.own_name ? `${device.own_name} (${device.id})` : device.id}</p>
													<p className="text-xs text-gray-500 dark:text-gray-400">{device.description?.description}</p>
												</div>
											</div>
											<div className="flex gap-2 w-full justify-center align-middle">
												<Button
													variant="default"
													className="flex-1"
													disabled={editMode}
													onClick={() => navigate(routes.remoteControl(device.id))}
												>
													<LaptopMinimal className="h-4 w-4" />
												</Button>
												{hasPermission("view-history") && (
													<Button
														variant="outline"
														className="flex-1"
														disabled={editMode}
														onClick={() => navigate(routes.history(device.id))}
													>
														<History className="h-4 w-4" />
													</Button>
												)}
												<Button
													variant="secondary"
													onClick={() => moreInfo(device)}
													className="flex-1"
													disabled={editMode}
												>
													<CircleChevronRight className="h-4 w-4" />
												</Button>
											</div>
										</div>
									)}
								</Draggable>
							))}
							{provided.placeholder}
						</div>
					)}
				</Droppable>
			</DragDropContext>
		</div>
	);
};

/** Placeholder with the same layout as the loaded quick-access strip. */
export const FavouriteDevicesSkeleton: React.FC<{ favouriteCount: number; withLastVisited: boolean }> = ({ favouriteCount, withLastVisited }) => {
	const count = favouriteCount + (withLastVisited ? 1 : 0);
	if (count <= 0) return null;

	return (
		<div className="w-full">
			<div className="flex justify-between items-center mb-4 min-h-9">
				<Skeleton className="h-6 w-44" />
				{favouriteCount > 1 && <Skeleton className="h-9 w-12" />}
			</div>
			<div className="flex space-x-4 overflow-hidden p-4 w-full border rounded-lg">
				{Array.from({ length: count }).map((_, i) => (
					<Skeleton
						key={i}
						className="h-[136px] min-w-[250px] max-w-[250px] rounded-lg"
					/>
				))}
			</div>
		</div>
	);
};

export default FavouriteDevices;
