import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<App />);

// dev handle for testing from the console
import * as store from "./store";
(window as unknown as { __silky: typeof store }).__silky = store;
