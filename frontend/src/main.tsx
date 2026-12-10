import { createRoot } from "react-dom/client";
import "@/styles/globals.css";
import "@/styles/remote.css";
import App from "./App";
import { BrowserRouter } from "react-router-dom";

// A tab opened before a deploy may ask for a lazily loaded chunk that the new
// build no longer has. Reload to pick up the new build, but only once within a
// short window so a genuinely missing file cannot cause a reload loop.
const CHUNK_RELOAD_KEY = "chunk-reload-at";
window.addEventListener("vite:preloadError", (event) => {
	const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
	if (Date.now() - lastReload < 10_000) return;
	event.preventDefault();
	sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
	window.location.reload();
});

createRoot(document.getElementById("root")!).render(
	<BrowserRouter>
		<App />
	</BrowserRouter>
);
