import { z } from 'zod';

// Load before app schemas so Zod never probes dynamic code under the static CSP.
z.config({ jitless: true });
