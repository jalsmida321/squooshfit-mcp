# SquooshFit MCP

English · [简体中文](README.zh-CN.md)

Give your AI agent a file size limit. SquooshFit uses [Squoosh](https://github.com/GoogleChromeLabs/squoosh) codecs to compress a local image, checks the encoded size, and saves a new file. The original stays untouched.

> Make this screenshot fit under 100 KB. Keep the dimensions and save it as WebP.

| Original PNG | WebP · quality 51 |
| :---: | :---: |
| <a href="src/shared/prerendered-app/Intro/imgs/demos/demo-device-screen.png"><img src="src/shared/prerendered-app/Intro/imgs/demos/demo-device-screen.png" width="124" alt="Original phone screenshot"></a> | <a href="mcp/examples/screen.webp"><img src="mcp/examples/screen.webp" width="124" alt="Compressed phone screenshot"></a> |
| 1,622,142 bytes | **99,570 bytes** |

**93.86% smaller** at 706 × 1442 pixels. Open either image to compare at full size. Results vary by image and quality.

## Try it

Use **Node.js 22.12+** and npm. The MCP server has its own dependencies in `mcp/`. Run these commands from a terminal.

```sh
git clone --depth 1 https://github.com/jalsmida321/squooshfit-mcp.git
cd squooshfit-mcp
npm --prefix mcp ci
npm --prefix mcp run demo
```

The [demo](mcp/examples/demo.mjs) starts a real MCP client and server over stdio. It compresses the screenshot above into a new directory under `.tmp/` and prints the output path, quality and byte counts. No API key or browser is required.

## Connect your agent

### Codex

Run one of the following from the repository root. Use a new session after registering the server.

**macOS / Linux**

```sh
codex mcp add squooshfit -- node "$PWD/mcp"
```

**Windows PowerShell**

```powershell
codex mcp add squooshfit -- node (Resolve-Path ./mcp).Path
```

### Other stdio clients

Merge the entry into your client's MCP configuration. Replace the example path with the absolute path to the cloned `mcp` directory. Keep the repository in place so the server can load its WebAssembly files from `codecs/`.

```json
{
  "mcpServers": {
    "squooshfit": {
      "command": "node",
      "args": ["/absolute/path/to/squooshfit-mcp/mcp"]
    }
  }
}
```

On Windows, a path such as `C:/tools/squooshfit-mcp/mcp` works in JSON. If the client cannot find `node`, set `command` to the executable path printed by `node -p "process.execPath"`.

## Use `compress_image`

Pass one absolute local path per call. For a batch, have the agent call the tool once per file. This example fits a cover image inside a 1600-pixel width and a 200 KB file limit.

```json
{
  "inputPath": "/photos/cover.png",
  "outputPath": "/photos/web/cover.webp",
  "maxWidth": 1600,
  "targetBytes": 200000
}
```

| Argument | Behavior |
| --- | --- |
| `inputPath` | Required. A still JPEG, PNG, WebP or AVIF file. |
| `outputPath` | New file. Defaults to `<name>.squoosh.<ext>` next to the input. Missing parent directories are created. |
| `format` | `webp`, `jpeg`, `avif` or `png`. Inferred from the output extension, otherwise WebP. Both `.jpg` and `.jpeg` work. |
| `quality` | Integer from 1 to 100. Defaults to 75 for WebP and MozJPEG, 50 for AVIF. With a byte limit, this is the highest quality tried. |
| `targetBytes` | Positive integer. The encoder tries lower quality settings until it finds a fit. An unmet limit returns an error without writing the output. |
| `maxWidth`, `maxHeight` | Optional bounds in pixels. Preserves aspect ratio, never crops or enlarges. A byte limit alone never resizes the image. |

The tool returns `outputPath`, `format`, `width`, `height`, `quality` when applicable, `inputBytes`, `outputBytes` and `savedPercent` in both JSON text and MCP `structuredContent`. A negative percentage means the output grew.

### Limits and privacy

- Each input can be up to 100 MiB and 40 million pixels. Animated and multi-page files are unsupported.
- PNG uses OxiPNG lossless encoding of the decoded pixels. Omit `quality` and `targetBytes` for PNG. JPEG uses a white background for transparency.
- The server applies EXIF orientation, converts to 8-bit channels and removes metadata. Check the result before replacing a high-bit-depth or color-managed original.
- Processing is local. The server has no upload or analytics step. Your MCP client receives paths and statistics. Use a trusted client because the server can read and create files wherever its OS account has access.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| `EEXIST` | Choose a fresh `outputPath`. The server refuses to overwrite any file. |
| `Cannot meet targetBytes` | Raise the limit or explicitly allow smaller dimensions. |
| Client cannot start the server | Check `node -v` and the absolute path. Run `npm --prefix mcp ci` again with development and optional dependencies enabled. |

## Development

Run `npm --prefix mcp test` to rebuild and exercise the server over stdio. The [MCP source guide](mcp/README.md) describes the implementation. See [Contributing](CONTRIBUTING.md) for changes and bug reports.

SquooshFit is an independent fork of [GoogleChromeLabs/Squoosh](https://github.com/GoogleChromeLabs/squoosh). It reuses the original WebAssembly encoders, defaults and demo images. [Sharp](https://github.com/lovell/sharp) handles decoding, orientation and resizing. The original [browser app](docs/SQUOOSH.md) remains available separately.

[Apache License 2.0](LICENSE) · [Codec sources and license notices](codecs/)
