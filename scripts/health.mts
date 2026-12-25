import { health } from '../src/server/health.ts';
if (!(await health(process.env))) process.exitCode = 1;
