import { loadEnv } from './utils/env.js';

loadEnv();

const { default: app } = await import('./app.js');
const { connectDB } = await import('./utils/db.js');

const PORT = Number(process.env.PORT) || 5000;

await connectDB();

app.listen(PORT, () => {
  console.log(`[server] Listening on http://localhost:${PORT}`);
});
