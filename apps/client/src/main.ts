import "./styles/main.css";
import { App } from "./app/App";
const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Application root is missing");
void new App(root).start();
