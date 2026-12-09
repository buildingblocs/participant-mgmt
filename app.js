// Entry point for DirectAdmin's Node.js Selector (Phusion Passenger).
// Passenger needs a plain startup file; the SvelteKit adapter-node output
// is ESM, so load it with a dynamic import.
import("./build/index.js");
