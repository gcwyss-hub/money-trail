# Money Trail

A personal money tracker that runs entirely in the browser. Entries and settings are saved on the device only (browser storage); nothing is sent to a server. The optional chat calls the Anthropic API directly with the owner's own API key, which is also kept only on the device.

`ai.js` is a bundle of the official Anthropic TypeScript SDK plus a small adapter, built with esbuild.
