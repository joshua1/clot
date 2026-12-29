import app from "./build/app.wasm";
import { worker } from "../../pkg/worker/worker.mjs";

export default worker(app);
