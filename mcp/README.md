# SquooshFit MCP

[English guide](../README.md) · [中文使用说明](../README.zh-CN.md)

Run these commands from the repository root. Use Node.js 22.12+ for the MCP server. The root package and its `.nvmrc` belong to the browser app.

请在仓库根目录运行以下命令。MCP 需要 Node.js 22.12 或更高版本。根目录的 `package.json` 和 `.nvmrc` 供网页应用使用。

```sh
npm --prefix mcp ci
npm --prefix mcp run demo
npm --prefix mcp test
```

| Source | Purpose | 用途 |
| --- | --- | --- |
| [server.ts](server.ts) | Register `compress_image` over stdio. | 注册工具并返回结构化结果。 |
| [compress.ts](compress.ts) | Validate paths, decode, resize, search for a quality that fits, and write exclusively. | 校验路径、解码、缩放、查找合适画质并防止覆盖文件。 |
| [encoders.ts](encoders.ts) | Load the upstream codecs and their web defaults. | 加载上游编码器和网页默认参数。 |
| [examples/demo.mjs](examples/demo.mjs) | Call the server from a Node.js MCP client. | 用 Node.js 客户端调用服务。 |
| [test/server.test.mjs](test/server.test.mjs) | Test the client and server in separate processes. | 在独立进程中做端到端测试。 |

After edits, run `npm --prefix mcp run build`. Configure clients to launch `node /absolute/path/to/mcp` directly. Keep stdout reserved for MCP messages and send diagnostics to stderr.

修改代码后执行 `npm --prefix mcp run build`。客户端直接运行 `node /绝对路径/mcp`。标准输出只用于 MCP 消息，调试日志请写入标准错误。

## Release builds · 发布构建

From a clean checkout, run `npm --prefix mcp ci` and `npm --prefix mcp run pack:release`. The working directory stays private. [build-assets.mjs](build-assets.mjs) packages the compiled server, four WebAssembly encoders, the [npm guide](npm/README.md) and license notices in `mcp/.tmp/squooshfit-mcp-<version>.tgz`. This command only builds the archive.

在干净的仓库中运行 `npm --prefix mcp ci` 和 `npm --prefix mcp run pack:release`。开发目录保持私有发布配置。[构建脚本](build-assets.mjs) 会把编译后的服务、四个 WebAssembly 编码器、[npm 说明](npm/README.md)和许可声明打包到 `mcp/.tmp/squooshfit-mcp-<版本号>.tgz`。该命令只生成压缩包。

After publishing to npm, run [Publish to MCP Registry](../.github/workflows/publish-registry.yml) for the matching Git tag. It checks [server.json](../server.json) and uses GitHub OIDC to register the existing version.

npm 版本公开后，针对对应的 Git 标签手动运行 [Publish to MCP Registry](../.github/workflows/publish-registry.yml)。工作流会核对 [server.json](../server.json)，通过 GitHub OIDC 登记已发布的版本。
