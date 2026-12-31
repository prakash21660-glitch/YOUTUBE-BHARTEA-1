import { onRequest } from './worker-api.ts';

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetsBinding;
  ADMIN_PASSWORD?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return onRequest({ request, env });
    }
    if (url.pathname === '/manifest.webmanifest') {
      const resp = await env.ASSETS.fetch(request);
      const headers = new Headers(resp.headers);
      headers.set('Content-Type', 'application/manifest+json; charset=utf-8');
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      return new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers,
      });
    }
    return env.ASSETS.fetch(request);
  },
};
