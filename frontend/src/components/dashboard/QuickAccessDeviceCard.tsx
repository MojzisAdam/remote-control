import React from "react";
import { Device } from "@/api/devices/model";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LaptopMinimal, History, CircleChevronRight } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getStatusColor } from "./DeviceCard";
import { useNavigate } from "react-router-dom";
import routes from "@/constants/routes";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/utils/utils";

interface QuickAccessDeviceCardProps extends React.HTMLAttributes<HTMLDivElement> {
	device: Device;
	moreInfo: (device: Device) => void;
	/** Disables the action buttons, e.g. while favourites are being reordered. */
	actionsDisabled?: boolean;
}

/** Compact device card used in the recently used and favourite device strips on the dashboard. */
const QuickAccessDeviceCard = React.forwardRef<HTMLDivElement, QuickAccessDeviceCardProps>(({ device, moreInfo, actionsDisabled, className, ...rest }, ref) => {
	const navigate = useNavigate();
	const { hasPermission } = useAuth();

	return (
		<div
			ref={ref}
			className={cn("p-4 bg-gray-50 dark:bg-zinc-900 rounded-lg shadow-md min-w-[250px] max-w-[250px] flex justify-between flex-col gap-6 relative", className)}
			{...rest}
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
					disabled={actionsDisabled}
					onClick={() => navigate(routes.remoteControl(device.id))}
				>
					<LaptopMinimal className="h-4 w-4" />
				</Button>
				{hasPermission("view-history") && (
					<Button
						variant="outline"
						className="flex-1"
						disabled={actionsDisabled}
						onClick={() => navigate(routes.history(device.id))}
					>
						<History className="h-4 w-4" />
					</Button>
				)}
				<Button
					variant="secondary"
					className="flex-1"
					disabled={actionsDisabled}
					onClick={() => moreInfo(device)}
				>
					<CircleChevronRight className="h-4 w-4" />
				</Button>
			</div>
		</div>
	);
});
QuickAccessDeviceCard.displayName = "QuickAccessDeviceCard";

/** Class names of the bordered, horizontally scrolling strip the cards sit in. */
export const quickAccessStripClass = "flex space-x-4 overflow-x-auto p-4 w-full border rounded-lg";

/** Placeholder with the same layout as a loaded quick-access section (title, optional action, cards). */
export const QuickAccessSkeleton: React.FC<{ count: number; withAction?: boolean }> = ({ count, withAction }) => {
	if (count <= 0) return null;

	return (
		<div className="w-full">
			<div className="flex justify-between items-center mb-4 min-h-9">
				<Skeleton className="h-6 w-52" />
				{withAction && <Skeleton className="h-9 w-12" />}
			</div>
			<div className={cn(quickAccessStripClass, "overflow-hidden")}>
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

export default QuickAccessDeviceCard;
