import React from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface BottomPaginationProps {
	currentPage: number;
	totalPages: number;
	onPageChange: (page: number) => void;
	from: number;
	to: number;
	totalDevices: number;
}

const BottomPagination: React.FC<BottomPaginationProps> = ({ currentPage, totalPages, onPageChange, from, to, totalDevices }) => {
	const { t } = useTranslation("dashboard");

	// Don't render anything if there's only one page or no pages
	if (totalPages <= 1) {
		return null;
	}

	return (
		<div className="flex items-center justify-end gap-4 max-lg:justify-between">
			<div className="text-sm text-muted-foreground whitespace-nowrap">
				<p>
					{t("search-sort-pagination.showing")} <span>{from}</span> {t("search-sort-pagination.to")} <span>{to}</span> {t("search-sort-pagination.of")} <span>{totalDevices}</span>
				</p>
			</div>
			{/* Arrow-only buttons on phones so the range text fits on one line */}
			<div className="flex items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					className="max-sm:px-2"
					onClick={() => onPageChange(currentPage - 1)}
					disabled={currentPage <= 1}
					aria-label={t("search-sort-pagination.previous")}
				>
					<ChevronLeft className="sm:hidden" />
					<span className="max-sm:hidden">{t("search-sort-pagination.previous")}</span>
				</Button>
				<Button
					variant="outline"
					size="sm"
					className="max-sm:px-2"
					onClick={() => onPageChange(currentPage + 1)}
					disabled={currentPage >= totalPages}
					aria-label={t("search-sort-pagination.next")}
				>
					<span className="max-sm:hidden">{t("search-sort-pagination.next")}</span>
					<ChevronRight className="sm:hidden" />
				</Button>
			</div>
		</div>
	);
};

export default BottomPagination;
