import "@fontsource-variable/onest/index.css";
import "@fontsource-variable/unbounded/index.css";
import "./index.css";
import { MotionConfig } from "motion/react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { StoreProvider } from "./lib/store";
import { startTheme } from "./lib/theme";

startTheme();
createRoot(document.getElementById("root")).render(
  <MotionConfig reducedMotion="user"><BrowserRouter><StoreProvider><App /></StoreProvider></BrowserRouter></MotionConfig>,
);

if (import.meta.env.PROD) {
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  if (location.hostname.endsWith("cuiconnect.app")) {
    window.dataLayer = [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", "G-443PJV3B15");
    document.head.append(Object.assign(document.createElement("script"), { async: true, src: "https://www.googletagmanager.com/gtag/js?id=G-443PJV3B15" }));
  }
}
