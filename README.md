# Money Trail

A personal money tracker that runs in the browser. Entries and settings are stored on the device by default (browser storage). Two optional features you can turn on send data off the device, each to a service you control: the chat sends your current financial summary — and any bank screenshots you attach — to the Anthropic API using your own key (the key itself stays on the device); and the app version can back up your data to a private GitHub repository you own. Nothing is sent anywhere else.

`ai.js` is a bundle of the official Anthropic TypeScript SDK plus a small adapter, built with esbuild.

Rebuild `ai.js` after changing `src/ai-src.mjs`:

```
npm install @anthropic-ai/sdk esbuild
npx esbuild src/ai-src.mjs --bundle --format=iife --global-name=MoneyTrailAI --minify --target=safari15 --legal-comments=eof --outfile=ai.js
```
