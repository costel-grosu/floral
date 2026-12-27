import {runVolumeTests} from './checks.mjs';
import {runWorkerTests} from './worker-checks.mjs';
console.log(JSON.stringify(runVolumeTests(),null,2));
console.log(JSON.stringify(await runWorkerTests(),null,2));
