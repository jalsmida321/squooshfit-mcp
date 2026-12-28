#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { compress, inputSchema, outputSchema } from './compress.js';

const server = new McpServer({ name: 'squooshfit-mcp', version: '1.0.0' });

server.registerTool(
  'compress_image',
  {
    title: 'Compress an image with SquooshFit',
    description:
      'Compress or convert one local still image. Writes a new file, strips metadata and returns measured savings. Never overwrites files or uploads images.',
    inputSchema,
    outputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
    },
  },
  async (request) => {
    try {
      const result = await compress(request);
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      return { isError: true, content: [{ type: 'text', text }] };
    }
  },
);

await server.connect(new StdioServerTransport());
