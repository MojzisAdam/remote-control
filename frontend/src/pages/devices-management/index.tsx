import React, { useEffect, useState } from "react";
import { DataTable, DeviceStatusFilter } from "@/components/device-management/data-table";
import { getColumns } from "@/components/device-management/columns";
import { useDevices } from "@/hooks/useDevices";
import { Button } from "@/components/ui/button";
import { Device, DeviceDescription } from "@/api/devices/model";
import { ViewDeviceUsersModal } from "@/components/device-management/ViewDeviceUsersModal";
import { EditDeviceDescriptionModal } from "@/components/device-management/EditDeviceDescriptionModal";
import { AddDeviceModal } from "@/components/device-management/AddDeviceModal";
import { AddDeviceToUserModal } from "@/components/device-management/AddDeviceToUserModal";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/useDebounce";
import { Skeleton } from "@/components/ui/skeleton";
import usePageTitle from "@/hooks/usePageTitle";
import { useTranslation } from "react-i18next";
import withAuthorization from "@/middleware/withAuthorization";
import { useDeviceTypes } from "@/hooks/useDeviceTypes";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/utils/utils";

const DeviceManagement = () => {
	const { t } = useTranslation("deviceManagement");
	const { t: tPagination } = useTranslation("pagination");
	const { devices, loading, fetchDevicesWithFilters, summary, getDeviceSummary, updateDeviceList } = useDevices();
	const { deviceTypes, fetchDeviceTypes } = useDeviceTypes();

	const [isInitialLoad, setIsInitialLoad] = useState(true);
	const [loadingSummary, setLoadingSummary] = useState(true);

	const [totalPages, setTotalPages] = useState<number>(0);
	const [from, setFrom] = useState<number>(0);
	const [to, setTo] = useState<number>(0);
	const [totalDevices, setTotalDevices] = useState<number>(0);

	const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
	const [viewUsersModalOpen, setViewUsersModalOpen] = useState<boolean>(false);
	const [editDescriptionModalOpen, setEditDescriptionModalOpen] = useState<boolean>(false);
	const [addDeviceModalOpen, setAddDeviceModalOpen] = useState<boolean>(false);
	const [addDeviceToUserModalOpen, setAddDeviceToUserModalOpen] = useState<boolean>(false);

	const { toast } = useToast();

	usePageTitle(t("pageTitle"));

	const [query, setQuery] = useState<{
		search: string;
		email: string;
		status: DeviceStatusFilter;
		/** "all" or a devices.display_type value */
		displayType: string;
		/** "all", "none" or a devices.device_type_id value */
		deviceType: string;
		page: number;
		pageSize: number;
	}>({
		search: "",
		email: "",
		status: "all",
		displayType: "all",
		deviceType: "all",
		page: 1,
		pageSize: 10,
	});

	const [searchDeviceInput, setSearchDeviceInput] = useState("");
	const [searchEmailInput, setSearchEmailInput] = useState("");

	const debouncedSearchDevice = useDebounce(searchDeviceInput, 500);
	const debouncedSearchEmail = useDebounce(searchEmailInput, 500);

	useEffect(() => {
		setQuery((prev) => {
			if (prev.search === debouncedSearchDevice && prev.email === debouncedSearchEmail) {
				return prev;
			}
			return { ...prev, search: debouncedSearchDevice, email: debouncedSearchEmail, page: 1 };
		});
	}, [debouncedSearchDevice, debouncedSearchEmail]);

	const handleStatusFilterChange = (newStatus: DeviceStatusFilter) => {
		setQuery((prev) => (prev.status === newStatus ? prev : { ...prev, status: newStatus, page: 1 }));
	};

	const handleDisplayTypeFilterChange = (newDisplayType: string) => {
		setQuery((prev) => ({ ...prev, displayType: newDisplayType, page: 1 }));
	};

	const handleDeviceTypeFilterChange = (newDeviceType: string) => {
		setQuery((prev) => ({ ...prev, deviceType: newDeviceType, page: 1 }));
	};

	const hasActiveFilters =
		searchDeviceInput !== "" || searchEmailInput !== "" || query.status !== "all" || query.displayType !== "all" || query.deviceType !== "all";

	const handleClearFilters = () => {
		setSearchDeviceInput("");
		setSearchEmailInput("");
		setQuery((prev) => ({ ...prev, search: "", email: "", status: "all", displayType: "all", deviceType: "all", page: 1 }));
	};

	// Clicking a status in the overview filters by it; clicking the active one again shows all devices.
	const handleOverviewStatusClick = (status: DeviceStatusFilter) => {
		handleStatusFilterChange(query.status === status ? "all" : status);
	};

	const loadDevices = async () => {
		try {
			const response = await fetchDevicesWithFilters({
				search: query.search,
				email: query.email,
				status: query.status !== "all" ? query.status : undefined,
				displayType: query.displayType !== "all" ? query.displayType : undefined,
				deviceType: query.deviceType !== "all" ? query.deviceType : undefined,
				page: query.page,
				pageSize: query.pageSize,
			});

			if (response.success) {
				setTotalPages(response.data.meta.last_page || 0);
				setFrom(response.data.meta.from || 0);
				setTo(response.data.meta.to || 0);
				setTotalDevices(response.data.meta.total || 0);
			}
		} catch (error) {
			console.error("Error fetching devices:", error);
		} finally {
			if (isInitialLoad) {
				setIsInitialLoad(false);
			}
		}
	};

	useEffect(() => {
		loadDevices();
	}, [query]);

	useEffect(() => {
		const fetchDeviceSummary = async () => {
			await getDeviceSummary();
			setLoadingSummary(false);
		};

		fetchDeviceSummary();
		fetchDeviceTypes();
	}, []);

	const goToPage = (page: number) => {
		setQuery((prev) => ({
			...prev,
			page,
		}));
	};

	const handlePageSizeChange = (newPageSize: number) => {
		setQuery((prev) => ({
			...prev,
			pageSize: newPageSize,
			page: 1,
		}));
	};

	// Action handlers for the Actions column.
	const viewDeviceUsers = (device: Device) => {
		setSelectedDevice(device);
		setViewUsersModalOpen(true);
	};

	const editDeviceDescription = (device: Device) => {
		setSelectedDevice(device);
		setEditDescriptionModalOpen(true);
	};

	const addDeviceToList = (device: Device) => {
		setSelectedDevice(device);
		setAddDeviceModalOpen(true);
	};

	const addDeviceToUser = (device: Device) => {
		setSelectedDevice(device);
		setAddDeviceToUserModalOpen(true);
	};

	// Handle updating device description
	const onDescriptionUpdate = async (deviceId: string, descriptionData: Partial<DeviceDescription>) => {
		toast({
			title: t("toast.deviceUpdated"),
			description: t("toast.deviceDescriptionUpdated"),
		});
		const device = devices.find((d) => d.id === deviceId);
		if (device) {
			if (device.description) {
				const updatedDescription: DeviceDescription = {
					...device.description,
					...descriptionData,
					id: device.description.id,
				};
				const updatedDevice: Device = {
					...device,
					description: updatedDescription,
				};
				updateDeviceList(updatedDevice);
			}
		}
		setEditDescriptionModalOpen(false);
	};

	const columns = getColumns(t);

	// Update device columns to pass the action functions into the actions column.
	const updatedColumns = columns.map((col) =>
		col.id === "actions"
			? {
					...col,
					meta: { viewDeviceUsers, editDeviceDescription, addDeviceToList, addDeviceToUser },
			  }
			: col
	);

	return (
		<>
			{loadingSummary ? (
				<Skeleton className="h-[88px] max-w-[295px] mb-4" />
			) : (
				<div className="mb-4 p-4 bg-gray-100 dark:bg-zinc-900 rounded-md shadow-sm w-fit">
					<h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-2">{t("overview.title")}</h2>
					<div className="flex flex-wrap gap-1 -mx-2 text-sm text-gray-600 dark:text-gray-300">
						{(
							[
								{ status: "all", label: t("overview.total"), count: summary.total, labelClass: "" },
								{ status: "online", label: t("overview.online"), count: summary.online, labelClass: "text-green-500" },
								{ status: "offline", label: t("overview.offline"), count: summary.offline, labelClass: "text-gray-500 dark:text-gray-400" },
								{ status: "error", label: t("overview.error"), count: summary.in_error, labelClass: "text-red-500" },
							] as const
						).map(({ status, label, count, labelClass }) => {
							const isActive = query.status === status;
							return (
								<button
									key={status}
									type="button"
									onClick={() => handleOverviewStatusClick(status)}
									title={status === "all" || isActive ? t("overview.clearFilterHint") : t("overview.filterHint")}
									aria-pressed={isActive}
									className={cn(
										"flex items-center rounded-md px-2 py-1 transition-colors hover:bg-gray-200 dark:hover:bg-zinc-800",
										isActive && status !== "all" && "bg-white dark:bg-zinc-800 ring-1 ring-gray-300 dark:ring-zinc-700"
									)}
								>
									<span className={cn("font-medium mr-1", labelClass)}>{label}:</span>
									<span>{count}</span>
								</button>
							);
						})}
					</div>
				</div>
			)}

			<DataTable
				columns={updatedColumns}
				data={devices}
				sorting={[]}
				pageSize={query.pageSize}
				onSortingChange={() => {}}
				onPageSizeChange={handlePageSizeChange}
				loading={loading}
				isInitialLoad={isInitialLoad}
				deviceSearch={searchDeviceInput}
				onDeviceSearchChange={setSearchDeviceInput}
				emailSearch={searchEmailInput}
				onEmailSearchChange={setSearchEmailInput}
				statusFilter={query.status}
				onStatusFilterChange={handleStatusFilterChange}
				displayTypeFilter={query.displayType}
				onDisplayTypeFilterChange={handleDisplayTypeFilterChange}
				deviceTypeFilter={query.deviceType}
				onDeviceTypeFilterChange={handleDeviceTypeFilterChange}
				deviceTypes={deviceTypes}
				hasActiveFilters={hasActiveFilters}
				onClearFilters={handleClearFilters}
			/>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
				<p className="text-sm text-muted-foreground whitespace-nowrap">{tPagination("showing", { from, to, total: totalDevices })}</p>
				{/* Right-aligned (also when it wraps below on narrow screens), so the buttons keep their place while the labels change width. */}
				<div className="ml-auto flex items-center justify-end space-x-2">
					{totalPages > 0 && <span className="hidden sm:inline text-sm text-muted-foreground whitespace-nowrap mr-2">{tPagination("page", { page: query.page, totalPages })}</span>}
					<TooltipProvider>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									onClick={() => goToPage(1)}
									disabled={query.page <= 1}
									aria-label={tPagination("first")}
								>
									<ChevronsLeft />
								</Button>
							</TooltipTrigger>
							<TooltipContent>{tPagination("first")}</TooltipContent>
						</Tooltip>
						<Button
							variant="outline"
							size="sm"
							onClick={() => goToPage(query.page - 1)}
							disabled={query.page <= 1}
						>
							{tPagination("previous")}
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={() => goToPage(query.page + 1)}
							disabled={query.page >= totalPages}
						>
							{tPagination("next")}
						</Button>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									variant="outline"
									size="sm"
									onClick={() => goToPage(totalPages)}
									disabled={query.page >= totalPages}
									aria-label={tPagination("last")}
								>
									<ChevronsRight />
								</Button>
							</TooltipTrigger>
							<TooltipContent>{tPagination("last")}</TooltipContent>
						</Tooltip>
					</TooltipProvider>
				</div>
			</div>
			{/* Modals */}
			{selectedDevice && (
				<>
					<ViewDeviceUsersModal
						open={viewUsersModalOpen}
						onOpenChange={setViewUsersModalOpen}
						deviceId={selectedDevice.id}
					/>
					<AddDeviceModal
						open={addDeviceModalOpen}
						onOpenChange={setAddDeviceModalOpen}
						device={selectedDevice}
					/>
					<EditDeviceDescriptionModal
						open={editDescriptionModalOpen}
						onOpenChange={setEditDescriptionModalOpen}
						device={selectedDevice}
						onSave={onDescriptionUpdate}
					/>
					<AddDeviceToUserModal
						open={addDeviceToUserModalOpen}
						onOpenChange={setAddDeviceToUserModalOpen}
						device={selectedDevice}
					/>
				</>
			)}
		</>
	);
};

export default withAuthorization(DeviceManagement, "manage-devices");
