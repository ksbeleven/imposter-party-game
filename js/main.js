// Entry point: load saved settings and scores, then draw the setup screen
import { load } from "./storage.js";
import { init } from "./ui.js";

init(load());
