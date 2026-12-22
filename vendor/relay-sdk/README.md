# Relay server SDK

Local, unpublished ESM package for Node 22+. Use a dedicated server credential.
The source is vendored from Relay commit
`477500f1b1f5eb0e3435b331dd39f6beae58426d`. Bridge pins this copy under
`vendor/relay-sdk`; update the pin after reviewing upstream API changes.

```ts
import { RelayClient } from "@amgazal/relay-sdk";
const relay = new RelayClient({baseUrl: process.env.RELAY_URL!, apiKey: process.env.RELAY_API_KEY!});
const job = await relay.submit({type:"demo.noop", queue:"default", payload:{}, idempotency_key:"example-1"});
const current = await relay.get(job.id);
```

submit, get, list, cancel and retry each issue one request. Pass an AbortSignal
as the final argument. The default deadline is five seconds, including response
reading. RelayError.kind distinguishes cancellation, timeout, network,
malformed responses, authentication, rate limiting and other API failures. A
timeout or malformed success response leaves a mutation's commit status
uncertain. Retry submissions only with the same application, idempotency key
and immutable parameters. Manual job retry increases the job's execution
budget.
