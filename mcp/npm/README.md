# SquooshFit MCP

[English guide](https://github.com/jalsmida321/squooshfit-mcp#readme) · [简体中文](https://github.com/jalsmida321/squooshfit-mcp/blob/dev/README.zh-CN.md) · [Website](https://compress100.com/mcp) · [Online image compressor](https://compress100.com/)

> Save this screenshot as a WebP under 100 KB. Keep its dimensions and leave the original alone.

SquooshFit gives your agent one local tool, `compress_image`. It tries different quality settings, checks the actual byte count, and saves a new file only if it fits. The [example screenshot](https://github.com/jalsmida321/squooshfit-mcp#readme) went from a 1,622,142-byte PNG to a 99,570-byte WebP at 706 × 1442. Results vary by image.

让 AI 助手把截图压到指定大小。图片在本机处理，保留原图。指定体积上限后，若降低画质仍无法达标，工具会返回错误，不写入文件。

## Connect your agent · 接入助手

Use Node.js 22.12+ and a client that supports stdio. Add this entry to your MCP configuration.

请使用 Node.js 22.12 或更高版本，将以下条目合并到支持 stdio 的客户端配置中。

~~~json
{
  "mcpServers": {
    "squooshfit": {
      "command": "npx",
      "args": ["-y", "squooshfit-mcp@1.0.0"]
    }
  }
}
~~~

## Example · 调用示例

~~~json
{
  "inputPath": "/photos/screenshot.png",
  "format": "webp",
  "targetBytes": 100000
}
~~~

Replace the input path with an absolute local path. Use WebP, JPEG or AVIF for a byte limit. PNG supports lossless encoding without a quality setting or byte limit. No image upload, API key or telemetry. Only connect trusted clients with access to the files you want to process.

请填写本机图片的绝对路径。WebP、JPEG 和 AVIF 支持指定体积上限。PNG 仅支持无损编码。服务不会上传图片或发送统计信息，无需 API 密钥。请只连接可信客户端。

## License · 许可

Apache-2.0. Independently maintained using [Squoosh](https://github.com/GoogleChromeLabs/squoosh) codecs. See the bundled LICENSE and licenses directory for notices. This software is based in part on the work of the Independent JPEG Group.
