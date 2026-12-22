// The crowd walks on a thread of its own, so the picture never waits for it.
import { createCrew } from './crew.js';
const crew = createCrew((m, give) => postMessage(m, give));
onmessage = (e) => crew(e.data);
