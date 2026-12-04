import React, { createContext, useContext, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCcw, Wifi, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import { registerNetworkErrorCallback, registerCsrfFailureCallback, NetworkErrorType } from "@/lib/api/errorHandler";
import { tApi } from "@/lib/i18n/apiMessages";

interface ErrorAlertContextProps {
	showCsrfModal: boolean;
	setShowCsrfModal: (value: boolean) => void;
	showOfflineModal: boolean;
	setShowOfflineModal: (value: boolean) => void;
	retryOfflineRequest: () => void;
	setRetryOfflineRequest: (callback: () => void) => void;
}

const ErrorAlertContext = createContext<ErrorAlertContextProps>({
	showCsrfModal: false,
	setShowCsrfModal: () => {},
	showOfflineModal: false,
	setShowOfflineModal: () => {},
	retryOfflineRequest: () => {},
	setRetryOfflineRequest: () => {},
});

export const useErrorAlert = () => useContext(ErrorAlertContext);

// --- CSRF Failure Modal ---
const CsrfFailureModal: React.FC<{ onClose: () => void; onRefresh: () => void }> = ({ onClose, onRefresh }) => {
	const { t } = useTranslation("api");

	return (
		<Dialog
			open={true}
			onOpenChange={onClose}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader className="space-y-4">
					<DialogTitle className="flex items-center gap-2 text-destructive">
						<AlertCircle className="h-5 w-5" />
						{t("modals.csrf.title")}
					</DialogTitle>
					<DialogDescription>{t("modals.csrf.description")}</DialogDescription>
				</DialogHeader>
				<DialogFooter className="sm:justify-center mt-4 flex justify-end">
					<Button
						onClick={onRefresh}
						variant="default"
					>
						<RefreshCcw className="h-4 w-4 mr-2" />
						{t("modals.csrf.refresh")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

// --- Offline Modal ---
const OfflineModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
	const { t } = useTranslation("api");
	const [isOnline, setIsOnline] = useState(navigator.onLine);

	const handleRefreshPage = () => {
		window.location.reload();
	};

	useEffect(() => {
		const handleOnline = () => setIsOnline(true);
		const handleOffline = () => setIsOnline(false);

		window.addEventListener("online", handleOnline);
		window.addEventListener("offline", handleOffline);

		return () => {
			window.removeEventListener("online", handleOnline);
			window.removeEventListener("offline", handleOffline);
		};
	}, []);

	return (
		<Dialog
			open={true}
			onOpenChange={onClose}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader className="space-y-4">
					<DialogTitle className="flex items-center gap-2 text-amber-500">
						{isOnline ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
						{isOnline ? t("modals.offline.titleOnline") : t("modals.offline.titleOffline")}
					</DialogTitle>
					<DialogDescription>{isOnline ? t("modals.offline.descriptionOnline") : t("modals.offline.descriptionOffline")}</DialogDescription>
				</DialogHeader>
				<DialogFooter className="sm:justify-center mt-4 flex justify-end gap-2">
					<Button
						onClick={onClose}
						variant="outline"
					>
						{t("modals.offline.close")}
					</Button>
					<Button
						onClick={handleRefreshPage}
						variant="default"
						disabled={!isOnline}
					>
						<RefreshCcw className="h-4 w-4 mr-2" />
						{t("modals.offline.reload")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

// --- General Error Alert Provider ---
export const ErrorAlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const [showCsrfModal, setShowCsrfModal] = useState(false);
	const [showOfflineModal, setShowOfflineModal] = useState(false);
	const [retryOfflineRequest, setRetryOfflineRequest] = useState<() => void>(() => () => {});
	const { toast } = useToast();

	// Session expiry (401) is handled by AuthContextProvider, which knows whether a user was
	// logged in and redirects to /login while keeping the current page as ?redirect=.
	useEffect(() => {
		const unsubscribeNetwork = registerNetworkErrorCallback((type: string) => {
			if (type === NetworkErrorType.OFFLINE) {
				setShowOfflineModal(true);
			} else {
				toast({
					variant: "destructive",
					title: tApi("modals.networkErrorTitle"),
					description: tApi("network.connectionIssue"),
				});
			}
		});

		const unsubscribeCsrf = registerCsrfFailureCallback(() => {
			setShowCsrfModal(true);
		});

		return () => {
			unsubscribeNetwork();
			unsubscribeCsrf();
		};
	}, [toast]);

	const handleCsrfModalClose = () => {
		setShowCsrfModal(false);
	};

	const handleOfflineModalClose = () => {
		setShowOfflineModal(false);
	};

	const handleRefreshPage = () => {
		window.location.reload();
	};

	return (
		<ErrorAlertContext.Provider
			value={{
				showCsrfModal,
				setShowCsrfModal,
				showOfflineModal,
				setShowOfflineModal,
				retryOfflineRequest,
				setRetryOfflineRequest,
			}}
		>
			{children}
			{showCsrfModal && (
				<CsrfFailureModal
					onClose={handleCsrfModalClose}
					onRefresh={handleRefreshPage}
				/>
			)}
			{showOfflineModal && <OfflineModal onClose={handleOfflineModalClose} />}
		</ErrorAlertContext.Provider>
	);
};
