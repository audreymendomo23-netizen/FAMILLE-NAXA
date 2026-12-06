import {defineConfig} from '@playwright/test';
import base from './playwright.config';
// The dedicated connected build must run the entire first-use spec.
export default defineConfig({...base,testIgnore:[],testMatch:'**/central-first-use.spec.ts'});
