import { mkdir, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const client = new Client({ name: 'squooshfit-demo', version: '1.0.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [join(root, 'mcp')],
});

try {
  await client.connect(transport);
  await mkdir(join(root, '.tmp'), { recursive: true });
  const dir = await mkdtemp(join(root, '.tmp', 'squooshfit-'));
  const result = await client.callTool({
    name: 'compress_image',
    arguments: {
      inputPath: join(
        root,
        'src/shared/prerendered-app/Intro/imgs/demos/demo-device-screen.png',
      ),
      outputPath: join(dir, 'screen.webp'),
      targetBytes: 100000,
    },
  });
  if (result.isError) throw new Error(result.content[0].text);
  console.log(JSON.stringify(result.structuredContent, null, 2));
} finally {
  await client.close();
}
