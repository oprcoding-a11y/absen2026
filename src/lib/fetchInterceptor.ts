/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Global window.fetch Interceptor for Auto-healing "Mode Lokal Mandiri"
// Dynamically intercepts /api/* calls and redirects them to the client-side mock router 
// if the Node.js backend is unreachable or returning HTML error fallbacks (e.g. static hosting cPanel 404 pages).

import { handleLocalRequest, seedLocalDb } from './localDbRouter';
import { safeStorage } from './safeStorage';

// Extend window interface for global state flag
declare global {
  interface Window {
    __useLocalMode: boolean;
    __toggleLocalMode: (enable: boolean) => void;
  }
}

// Initial state load
const savedLocalMode = safeStorage.getItem('use_local_mode') === 'true';
window.__useLocalMode = savedLocalMode;

window.__toggleLocalMode = (enable: boolean) => {
  if (enable) {
    safeStorage.setItem('use_local_mode', 'true');
    window.__useLocalMode = true;
  } else {
    safeStorage.removeItem('use_local_mode');
    safeStorage.removeItem('presensi_local_db_seeded'); // Reset seeding to re-fetch freshest db.json
    window.__useLocalMode = false;
  }
  window.location.reload();
};

const originalFetch = window.fetch;

const customFetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    let urlString = '';
    let modifiedInput = input;

    // Detect if we are deployed under a subfolder on cPanel (e.g. /absen)
    let prefix = '';
    const pathName = window.location.pathname;
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && pathName && pathName !== '/') {
      const segments = pathName.split('/').filter(Boolean);
      if (segments.length > 0 && segments[0] !== 'api') {
        prefix = '/' + segments[0];
      }
    }

    if (typeof input === 'string') {
      urlString = input;
      if (prefix && input.startsWith('/api/')) {
        modifiedInput = prefix + input;
        urlString = prefix + input;
      }
    } else if (input instanceof URL) {
      urlString = input.href;
      if (prefix && input.pathname.startsWith('/api/')) {
        const newUrl = new URL(input.href);
        newUrl.pathname = prefix + input.pathname;
        modifiedInput = newUrl;
        urlString = newUrl.href;
      }
    } else if (input && typeof input === 'object' && 'url' in input) {
      urlString = (input as any).url || '';
      if (prefix && urlString.startsWith('/api/')) {
        try {
          modifiedInput = new Request(prefix + urlString, input as any);
          urlString = prefix + urlString;
        } catch (e) {
          (input as any).url = prefix + urlString;
          urlString = (input as any).url;
        }
      }
    } else {
      urlString = String(input || '');
    }
    
    // Only intercept /api/ requests
    if (urlString.includes('/api/')) {
      
      // 1. If we are already locked into Local Mode, serve directly from Local Storage Router
      if (window.__useLocalMode) {
        console.log(`[Mode Lokal Interceptor] routing: ${urlString}`);
        return handleLocalRequest(urlString, init);
      }

      // 2. Otherwise, attempt actual server call
      try {
        const response = await originalFetch(modifiedInput, init);
        
        // Check if server is actually running or returning standard html static 404 page (cPanel fallback)
        const contentType = response.headers.get('content-type') || '';
        
        if (response.status === 404 || contentType.includes('text/html')) {
          console.warn(`[Mode Lokal Interceptor] Endpoint ${urlString} returned non-JSON html page (${response.status}). Auto-healing into local mode...`);
          
          // Lock to local mode
          safeStorage.setItem('use_local_mode', 'true');
          window.__useLocalMode = true;
          
          // Seed database from static db.json (which is a static asset and will load successfully)
          await seedLocalDb();
          
          // Serve using the local mock router
          return handleLocalRequest(urlString, init);
        }
        
        return response;
      } catch (error) {
        console.warn(`[Mode Lokal Interceptor] Network failure fetching ${urlString}. Activating in-browser client database:`, error);
        
        // Auto-healing switch
        safeStorage.setItem('use_local_mode', 'true');
        window.__useLocalMode = true;
        
        await seedLocalDb();
        
        return handleLocalRequest(urlString, init);
      }
    }
  } catch (err) {
    console.error('[fetchInterceptor] Critical exception intercepted in window.fetch, falling back to original fetch:', err);
  }

  // Pass-through for any other requests (like assets, images, etc.) or on unexpected exceptions
  return originalFetch(input, init);
};

try {
  Object.defineProperty(window, 'fetch', {
    value: customFetch,
    writable: true,
    configurable: true
  });
} catch (e) {
  console.warn('[fetchInterceptor] Direct defineProperty on window.fetch failed, trying prototype override:', e);
  try {
    Object.defineProperty(Object.getPrototypeOf(window), 'fetch', {
      value: customFetch,
      writable: true,
      configurable: true
    });
  } catch (protoErr) {
    console.error('[fetchInterceptor] Prototype override also failed. Fetch interception may not work:', protoErr);
  }
}
