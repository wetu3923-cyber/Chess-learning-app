import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { installNetwork } from "./net.js";
import "./styles.css";

installNetwork();

createRoot(document.getElementById("root")).render(<App />);
