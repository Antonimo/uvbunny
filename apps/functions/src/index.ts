import { setGlobalOptions } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';

initializeApp();
setGlobalOptions({ maxInstances: 10 });

export { eventDispatch } from './triggers/eventDispatch.js';
export { commandHandle } from './triggers/commandHandle.js';
export { configFanOut } from './triggers/configFanOut.js';
export { scoringConfigUpdated } from './triggers/scoringConfigUpdated.js';
