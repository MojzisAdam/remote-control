import React, { useEffect, useState } from "react";
import LoadingSpinner from "@/components/ui/LoadingSpinner";

// Shows the spinner only if loading takes longer than this, so fast loads don't flash it.
const SPINNER_DELAY_MS = 300;

/** Suspense fallback for a lazily loaded page: fills the content area below the top bar and centres a delayed spinner. */
const PageLoadingFallback: React.FC = () => {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const timer = setTimeout(() => setVisible(true), SPINNER_DELAY_MS);
		return () => clearTimeout(timer);
	}, []);

	// Fills the viewport below the top bar (~56px) and the content padding (2 × 32px)
	return <div className="flex items-center justify-center min-h-[calc(100dvh-120px)]">{visible && <LoadingSpinner />}</div>;
};

export default PageLoadingFallback;
