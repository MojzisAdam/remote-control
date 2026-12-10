"use client";

import React, { Suspense, useEffect, useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { DashboardSideBar } from "@/components/app/SideBar";
import DashboardTopNav from "@/components/app/TopNavigation";
import EmailVerificationNotice from "@/components/app/EmailVerificationNotice";
import { Outlet } from "react-router-dom";
import NoticesBanner from "@/components/common/Notice";
import LoadingSpinner from "@/components/ui/LoadingSpinner";

// Shows the spinner only if loading takes longer than this, so fast loads don't flash it.
const SPINNER_DELAY_MS = 300;

const PageLoadingFallback: React.FC = () => {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const timer = setTimeout(() => setVisible(true), SPINNER_DELAY_MS);
		return () => clearTimeout(timer);
	}, []);

	return <div className="flex items-center justify-center min-h-[calc(100dvh-120px)]">{visible && <LoadingSpinner />}</div>;
};

const AppLayout: React.FC = () => {
	const { user } = useAuth();

	return (
		<div>
			<SidebarProvider>
				<DashboardSideBar />
				<main className="w-full bg-white dark:bg-zinc-950 overflow-hidden">
					<DashboardTopNav />
					<div className="p-8 max-sm:px-4">
						<NoticesBanner />
						{!user?.email_verified_at && <EmailVerificationNotice />}
						{/* Lazily loaded pages show a spinner while the sidebar and top bar stay in place */}
						<Suspense fallback={<PageLoadingFallback />}>
							<Outlet />
						</Suspense>
					</div>
				</main>
			</SidebarProvider>
		</div>
	);
};

export default AppLayout;
