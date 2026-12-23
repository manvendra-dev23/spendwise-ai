import { defineConfig } from 'drizzle-kit';

// `driver: 'expo'` makes drizzle-kit also emit `migrations.js`, which imports each
// .sql file as a string (via babel-plugin-inline-import) so migrations are bundled
// into the app. It is not Expo-specific at runtime.
export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
});
