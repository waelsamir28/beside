import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

if (new URLSearchParams(window.location.search).has("drag-overlay")) {
  document.documentElement.classList.add("drag-overlay-window");
  document.body.classList.add("drag-overlay-window");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
