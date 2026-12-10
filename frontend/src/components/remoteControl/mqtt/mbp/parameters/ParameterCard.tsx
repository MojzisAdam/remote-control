import React from "react";
import { AlertCircle, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { formatDisplayValue } from "./formatValue";
import type { ParameterItem, PendingUpdate } from "./types";

interface ParameterCardProps {
	item: ParameterItem;
	pendingUpdate?: PendingUpdate;
	onEdit: () => void;
	onRetry: () => void;
	onCancel: () => void;
}

/**
 * One parameter in a tab: its description and value, or – while a write is pending – the old
 * value crossed out next to the new one; a failed write offers retry and cancel.
 */
const ParameterCard: React.FC<ParameterCardProps> = ({ item, pendingUpdate, onEdit, onRetry, onCancel }) => {
	const { t } = useTranslation("remote-control");
	const { param, value } = item;
	const editable = value !== null;

	const borderClass = pendingUpdate
		? pendingUpdate.error
			? "border-red-200 bg-red-50/50 dark:bg-red-950/10"
			: "border-amber-200 bg-amber-50/50 dark:bg-amber-950/10"
		: "border-gray-200 dark:border-gray-800";

	return (
		<div
			className={`p-4 border rounded-lg flex flex-col transition-all dark:bg-zinc-900/60 overflow-hidden ${
				editable ? "cursor-pointer hover:border-primary dark:hover:border-primary hover:shadow-md" : ""
			} ${borderClass}`}
			onClick={onEdit}
		>
			<div className="flex flex-col md:flex-row md:justify-between items-start gap-3 mb-3">
				<div className="flex-grow">
					<span className="font-medium text-sm text-gray-800 dark:text-gray-200">{param.description}</span>
				</div>

				<div className="flex flex-col items-end max-md:items-start shrink-0 max-md:w-full ">
					{pendingUpdate ? (
						<div className="text-sm font-medium w-full md:w-auto">
							<div className="flex flex-col gap-1">
								<div className="flex items-center md:justify-end gap-1">
									<span className="text-gray-400 line-through break-words whitespace-normal max-w-full">{formatDisplayValue(param, pendingUpdate.oldValue)}</span>
								</div>
								<div className="flex items-center md:justify-end gap-1">
									<span className={`break-words whitespace-normal max-w-full ${pendingUpdate.error ? "text-red-500" : "text-amber-500"}`}>
										{formatDisplayValue(param, pendingUpdate.newValue)}
									</span>
								</div>
							</div>
						</div>
					) : (
						<span className={`text-sm font-medium break-words whitespace-normal max-w-full ${value === null ? "text-gray-400" : "text-blue-500 dark:text-blue-400"}`}>
							{formatDisplayValue(param, value)}
						</span>
					)}

					{pendingUpdate && pendingUpdate.error && (
						<div className="flex items-center text-xs text-red-500 mt-3">
							<AlertCircle className="w-3 h-3 mr-1 flex-shrink-0" />
							<span>{t("parameterEdit.updateFailed")}</span>
						</div>
					)}

					{pendingUpdate && !pendingUpdate.error && <span className="text-xs text-amber-500 mt-3">{t("parameterEdit.updating")}</span>}
				</div>
			</div>

			<div className="self-end mt-auto">
				{pendingUpdate && pendingUpdate.error ? (
					<div className="flex gap-1.5">
						<Button
							variant="outline"
							size="sm"
							className="text-xs py-1 h-7 px-2.5 border-red-200 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 dark:border-red-800"
							onClick={(e) => {
								e.stopPropagation();
								onRetry();
							}}
						>
							{t("common.retry")}
						</Button>
						<Button
							variant="outline"
							size="sm"
							className="text-xs py-1 h-7 px-2.5 border-gray-200 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 dark:border-gray-700"
							onClick={(e) => {
								e.stopPropagation();
								onCancel();
							}}
						>
							{t("common.cancel")}
						</Button>
					</div>
				) : (
					// No onClick: the click reaches the card, which opens the editor
					editable && (
						<Button
							variant="outline"
							size="sm"
							className="text-xs py-1 h-7 px-2.5 border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800/50"
						>
							{pendingUpdate ? (
								t("parameterEdit.updating")
							) : (
								<>
									{" "}
									<Pencil className="h-3.5 w-3.5 mr-1" /> {t("common.edit")}
								</>
							)}
						</Button>
					)
				)}
			</div>
		</div>
	);
};

export default ParameterCard;
