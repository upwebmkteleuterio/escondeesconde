import { copyFile, cp } from 'node:fs/promises';

// The React app and the standalone Babylon playground share an origin.
await cp(new URL('../../lia-preview/movimento/', import.meta.url), new URL('../../dist/movimento/', import.meta.url), { recursive: true });
await copyFile(new URL('../../dist/app/index.html', import.meta.url), new URL('../../dist/index.html', import.meta.url));
