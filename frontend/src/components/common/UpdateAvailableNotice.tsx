import { useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNewVersionAvailable } from "@/hooks/useNewVersionAvailable";

/**
 * Bottom banner offering a reload when a new build has been deployed.
 * Kept separate from the toast queue (limit 1), so other toasts cannot push it out.
 */
export function UpdateAvailableNotice() {
	const { t } = useTranslation("global");
	const available = useNewVersionAvailable();
	const [dismissed, setDismissed] = useState(false);

	if (!available || dismissed) return null;

	return (
		<div role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex justify-center px-4">
			<div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-md border bg-background p-4 text-foreground shadow-lg">
				<div className="flex-1">
					<p className="text-sm font-semibold">{t("updateAvailable.title")}</p>
					<p className="text-sm opacity-90">{t("updateAvailable.description")}</p>
				</div>
				<Button size="sm" onClick={() => window.location.reload()}>
					<RefreshCw className="h-4 w-4" />
					{t("updateAvailable.reload")}
				</Button>
				<Button size="icon" variant="ghost" aria-label={t("updateAvailable.dismiss")} onClick={() => setDismissed(true)}>
					<X className="h-4 w-4" />
				</Button>
			</div>
		</div>
	);
}
