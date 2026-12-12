import React, { useState, useEffect } from "react";
import { useDevices } from "@/hooks/useDevices";
import { Device } from "@/api/devices/model";
import { AddDeviceModal } from "@/components/dashboard/AddDeviceModal";
import { MoreInfoSheet } from "@/components/dashboard/MoreInfoSheet";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import DeviceStatusSummary from "@/components/dashboard/DeviceStatusSummary";
import FavouriteDevices from "@/components/dashboard/FavouriteDevices";
import { QuickAccessSkeleton } from "@/components/dashboard/QuickAccessDeviceCard";
import DeviceList, { DeviceListSkeleton } from "@/components/dashboard/DeviceList";
import SearchSortPagination, { SearchSortPaginationSkeleton } from "@/components/dashboard/SearchSortPagination";
import BottomPagination from "@/components/dashboard/BottomPagination";
import EmptyDeviceState from "@/components/dashboard/EmptyDeviceState";
import usePageTitle from "@/hooks/usePageTitle";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getSetting } from "@/lib/storage/settingsStorage";
import { useDeviceContext } from "@/providers/DeviceProvider";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useAuth } from "@/hooks/useAuth";
import { getCachedFavouriteCount } from "@/lib/storage/dashboardCache";

const Dashboard: React.FC = () => {
	const { t } = useTranslation("dashboard");

	usePageTitle(t("page-title"));

	const { devices, updateDeviceList, fetchUserDevices, summary, getStatusSummary } = useDevices();
	const { updateDevice } = useDeviceContext();

	const [filteredDevices, setFilteredDevices] = useState<Device[]>([]);
	const [paginationInfo, setPaginationInfo] = useState<{
		currentPage: number;
		totalPages: number;
		setCurrentPage: (page: number) => void;
		from: number;
		to: number;
		totalDevices: number;
	} | null>(null);

	const [isModalOpen, setIsModalOpen] = useState(false);
	const [isSheetOpen, setIsSheetOpen] = useState(false);
	const [sheetDevice, setSheetDevice] = useState<Device | undefined>();
	const { toast } = useToast();

	const [isLoading, setIsLoading] = useState(true);

	const { user } = useAuth();
	const showFavorites = getSetting("showFavoriteDevices");
	const showLastVisited = !!user?.displayLastVisitedDevice;
	const recentIds = user?.lastVisitedDeviceIds ?? [];
	const recentCount = user?.lastVisitedDeviceCount ?? 1;
	// Favourites arrive with the device list, so the skeleton uses the count remembered from the last visit.
	const [cachedFavouriteCount] = useState(() => getCachedFavouriteCount() ?? 0);
	const skeletonFavouriteCount = showFavorites ? cachedFavouriteCount : 0;
	const skeletonRecentCount = showLastVisited ? Math.min(recentCount, recentIds.length) : 0;

	useEffect(() => {
		const fetchData = async () => {
			await Promise.all([fetchUserDevices(), getStatusSummary()]);
			setTimeout(() => {
				setIsLoading(false);
			}, 300);
		};

		fetchData();
	}, []);

	// Keep device statuses current while the dashboard stays open or when the user comes back to it.
	const { refresh: refreshDevices, isRefreshing } = useAutoRefresh(() => Promise.all([fetchUserDevices(), getStatusSummary()]), { enabled: !isLoading });

	const deviceAdded = (deviceId: string) => {
		fetchUserDevices();
		toast({
			title: t("toast-device-added-title"),
			description: t("toast-device-added-text") + deviceId,
		});
	};

	const moreInfo = (device: Device) => {
		setSheetDevice(device);
		updateDevice(device);
		setIsSheetOpen(true);
	};

	const updateDeviceSheet = (device: Device) => {
		updateDeviceList(device);
	};

	const deleteDeviceSheet = (deviceId: string) => {
		fetchUserDevices();
		toast({
			title: t("toast-device-deleted-title"),
			description: t("toast-device-deleted-text") + deviceId,
		});
	};

	return (
		<>
			<div className="dashboard flex flex-col gap-8">
				<div className="flex justify-between align-top">
					<h1 className="text-2xl font-bold flex flex-wrap items-center gap-2 max-sm:text-xl">{t("your-devices")}</h1>
					<div className="flex gap-2">
						<TooltipProvider>
							<Tooltip>
								<TooltipTrigger asChild>
									{/* Wrapper keeps the tooltip working while the button is disabled during a refresh */}
									<span className="inline-flex">
										<Button
											variant="outline"
											size="icon"
											onClick={refreshDevices}
											disabled={isLoading || isRefreshing}
											aria-label={t("refresh-button")}
										>
											<RefreshCw className={isRefreshing ? "animate-spin" : undefined} />
										</Button>
									</span>
								</TooltipTrigger>
								<TooltipContent>
									<p>{t("refresh-button")}</p>
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
						{/* Icon-only on phones, where the label crowds the page title */}
						<Button
							onClick={() => setIsModalOpen(true)}
							className="max-sm:size-9 max-sm:p-0"
							aria-label={t("add-device-button")}
							title={t("add-device-button")}
						>
							<Plus />
							<span className="max-sm:hidden">{t("add-device-button")}</span>
						</Button>
					</div>
				</div>

				{isLoading ? (
					<QuickAccessSkeleton
						count={skeletonRecentCount + skeletonFavouriteCount}
						withAction={skeletonFavouriteCount > 1}
					/>
				) : (
					<FavouriteDevices
						moreInfo={moreInfo}
						devices={devices}
						showFavourites={showFavorites}
						showRecent={showLastVisited}
						recentIds={recentIds}
						recentCount={recentCount}
					/>
				)}

				{isLoading ? (
					<div className="flex flex-col gap-6">
						<SearchSortPaginationSkeleton />
						<DeviceListSkeleton />
					</div>
				) : devices.length == 0 ? (
					<EmptyDeviceState onAddDevice={() => setIsModalOpen(true)} />
				) : (
					<div className="flex flex-col gap-6">
						<SearchSortPagination
							devices={devices}
							setFilteredDevices={setFilteredDevices}
							onPaginationChange={setPaginationInfo}
						/>
						<DeviceList
							devices={filteredDevices}
							moreInfo={moreInfo}
						/>
						<BottomPagination
							currentPage={paginationInfo?.currentPage || 1}
							totalPages={paginationInfo?.totalPages || 0}
							onPageChange={(page) => paginationInfo?.setCurrentPage(page)}
							from={paginationInfo?.from || 0}
							to={paginationInfo?.to || 0}
							totalDevices={paginationInfo?.totalDevices || 0}
						/>
					</div>
				)}

				<div className="flex max-sm:justify-center text-center w-full mt-8">
					{isLoading ? <Skeleton className="h-[108px] max-w-[350px] rounded-lg w-full" /> : devices.length > 0 && <DeviceStatusSummary summary={summary} />}
				</div>
			</div>
			<AddDeviceModal
				open={isModalOpen}
				onSuccess={deviceAdded}
				onOpenChange={setIsModalOpen}
			/>
			<MoreInfoSheet
				open={isSheetOpen}
				onOpenChange={setIsSheetOpen}
				device={sheetDevice}
				updateDeviceSheet={updateDeviceSheet}
				deleteDeviceSheet={deleteDeviceSheet}
			/>
		</>
	);
};

export default Dashboard;
