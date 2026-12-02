import {defineConfig} from '@playwright/test';
const isolated=process.env.GRILLAD_REPLAY_LOCAL==='1';
export default defineConfig({testDir:'./e2e-replay',timeout:120000,workers:1,retries:0,reporter:'dot',use:{baseURL:'http://127.0.0.1:4181',browserName:'chromium',trace:'off',screenshot:'off',video:'off'},webServer:[...(isolated?[{command:'node ../../../scripts/grillad/local-real-auth.mjs serve',port:4182,reuseExistingServer:false}]:[]),{command:'npx vite preview --host 127.0.0.1 --port 4181 --strictPort',port:4181,reuseExistingServer:false}]});
