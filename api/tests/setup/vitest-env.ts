// Vite defines a built-in `BASE_URL` (its `base` option, which defaults to "/") and Vitest
// mirrors it into `process.env`, where it shadows the application's own `BASE_URL`. Because
// `process.loadEnvFile` never overrides an already-set variable, `config/config.js` would
// then keep Vite's "/" instead of reading tests/setup/.env.test — and `new URL("/")` throws.
delete process.env.BASE_URL;
