// Loaded into the app under test: anything outside this machine fails at once, so no provider is called and a slow network can't change the result.
const real = globalThis.fetch;
globalThis.fetch = (input, init) => (/^(localhost|127\.0\.0\.1)$/.test(new URL(input instanceof Request ? input.url : input).hostname) ? real(input, init) : Promise.reject(new TypeError('fetch failed')));
