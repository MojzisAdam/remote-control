import React, { useState } from "react";
import { Device } from "@/api/devices/model";
import DeviceCard, { getStatusColor } from "./DeviceCard";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { List, Grid3X3 } from "lucide-react";
import { getSetting } from "@/lib/storage/settingsStorage";
import { Skeleton } from "@/components/ui/skeleton";
import DeviceActionButtons from "./DeviceActionButtons";

interface DeviceListProps {
	devices: Device[];
	moreInfo: (device: Device) => void;
}

const headClass = "px-4 whitespace-nowrap";

/** Text cell that cuts long values to one line and shows the full value on hover. */
const TextCell: React.FC<{ text?: string }> = ({ text }) => (
	<TableCell className="px-4 py-3 max-w-[260px]">
		<div
			className="truncate"
			title={text || undefined}
		>
			{text}
		</div>
	</TableCell>
);

const DeviceList: React.FC<DeviceListProps> = ({ devices, moreInfo }) => {
	const { t } = useTranslation("dashboard");
	const [viewMode, setViewMode] = useState<"grid" | "list">(getSetting("defaultDashboardView"));

	if (!devices.length) {
		return (
			<div>
				<div className="space-y-6">
					{/* View Toggle Buttons */}
					<div className="flex justify-between items-center">
						<h2 className="text-xl font-semibold">{t("device-list.your-devices")}</h2>
						<div className="flex gap-2">
							<Button
								variant={viewMode === "grid" ? "default" : "outline"}
								onClick={() => setViewMode("grid")}
							>
								<Grid3X3 className="h-4 w-4" />
							</Button>
							<Button
								variant={viewMode === "list" ? "default" : "outline"}
								onClick={() => setViewMode("list")}
							>
								<List className="h-4 w-4" />
							</Button>
						</div>
					</div>
					<p className="text-gray-500">{t("device-list.no-devices")}</p>
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* View Toggle Buttons */}
			<div className="flex justify-between items-center">
				<h2 className="text-xl font-semibold">{t("device-list.your-devices")}</h2>
				<div className="flex gap-2">
					<Button
						variant={viewMode === "grid" ? "default" : "outline"}
						onClick={() => setViewMode("grid")}
					>
						<Grid3X3 className="h-4 w-4" />
					</Button>
					<Button
						variant={viewMode === "list" ? "default" : "outline"}
						onClick={() => setViewMode("list")}
					>
						<List className="h-4 w-4" />
					</Button>
				</div>
			</div>

			{/* Grid View */}
			{viewMode === "grid" ? (
				<div className="grid grid-cols-1 min-[880px]:grid-cols-2 min-[1200px]:grid-cols-3 min-[1950px]:grid-cols-4  gap-6">
					{devices.map((device) => (
						<DeviceCard
							key={device.id}
							device={device}
							moreInfo={moreInfo}
						/>
					))}
				</div>
			) : (
				/* Table View */
				<div className="rounded-md border">
					<Table>
						<TableHeader>
							<TableRow className="hover:bg-transparent">
								<TableHead className={headClass}>{t("device-list.table.status")}</TableHead>
								<TableHead className={headClass}>{t("device-list.table.id")}</TableHead>
								<TableHead className={headClass}>{t("device-list.table.name")}</TableHead>
								<TableHead className={headClass}>{t("device-list.table.owner")}</TableHead>
								<TableHead className={headClass}>{t("device-list.table.description")}</TableHead>
								<TableHead className={headClass}>{t("device-list.table.location")}</TableHead>
								<TableHead className={`${headClass} text-right`}>{t("device-list.table.actions")}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{devices.map((device) => {
								const location = [device.description?.address, device.description?.city, device.description?.zip_code].filter(Boolean).join(", ");

								return (
									<TableRow key={device.id}>
										<TableCell className="px-4 py-3">
											<span className={`text-white px-2 py-1 rounded text-xs ${getStatusColor(device.status)}`}>{device.status.toUpperCase()}</span>
										</TableCell>
										<TableCell className="px-4 py-3 font-medium whitespace-nowrap">{device.id}</TableCell>
										<TextCell text={device.own_name} />
										<TextCell text={device.description?.owner} />
										<TextCell text={device.description?.description} />
										<TextCell text={location} />
										<TableCell className="px-4 py-3">
											<div className="flex gap-2 justify-end">
												<DeviceActionButtons
													device={device}
													moreInfo={moreInfo}
													buttonClassName="h-9 w-16"
												/>
											</div>
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</div>
			)}
		</div>
	);
};

/** Placeholder with the same layout as the loaded device list, in the user's default view. */
export const DeviceListSkeleton: React.FC = () => {
	const viewMode = getSetting("defaultDashboardView");

	return (
		<div className="space-y-6">
			<div className="flex justify-between items-center">
				<Skeleton className="h-7 w-40" />
				<div className="flex gap-2">
					<Skeleton className="h-9 w-12" />
					<Skeleton className="h-9 w-12" />
				</div>
			</div>
			{viewMode === "grid" ? (
				<div className="grid grid-cols-1 min-[880px]:grid-cols-2 min-[1200px]:grid-cols-3 min-[1950px]:grid-cols-4 gap-6">
					{Array.from({ length: 6 }).map((_, i) => (
						<Skeleton
							key={i}
							className="h-64 rounded-lg"
						/>
					))}
				</div>
			) : (
				<div className="flex flex-col gap-1">
					<Skeleton className="h-10 w-full" />
					{Array.from({ length: 6 }).map((_, i) => (
						<Skeleton
							key={i}
							className="h-[60px] w-full"
						/>
					))}
				</div>
			)}
		</div>
	);
};

export default DeviceList;
