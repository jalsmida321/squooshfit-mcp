# SquooshFit MCP

[English](README.md) · 简体中文 · [项目官网](https://compress100.com/mcp) · [在线压缩图片](https://compress100.com/) · [npm](https://www.npmjs.com/package/squooshfit-mcp)

告诉 AI 助手图片要压到多大，SquooshFit 就会调用 [Squoosh](https://github.com/GoogleChromeLabs/squoosh) 的编码器，在本机压缩图片、核对文件大小，再另存一份。原图保持不变。

> 把这张截图压到 100 KB 以内，分辨率不变，保存为 WebP。

| PNG 原图 | WebP · 画质 51 |
| :---: | :---: |
| <a href="src/shared/prerendered-app/Intro/imgs/demos/demo-device-screen.png"><img src="src/shared/prerendered-app/Intro/imgs/demos/demo-device-screen.png" width="124" alt="手机截图原图"></a> | <a href="mcp/examples/screen.webp"><img src="mcp/examples/screen.webp" width="124" alt="压缩后的手机截图"></a> |
| 1,622,142 字节 | **99,570 字节** |

这张图的体积**减少了 93.86%**，分辨率仍为 706 × 1442。点击图片可以查看原尺寸效果。实际压缩率取决于图片内容和画质。

## 从 npm 安装

准备好 **Node.js 22.12 或更高版本**和 npm。[npm 安装包](https://www.npmjs.com/package/squooshfit-mcp) 已包含四种 Squoosh 编码器，无需克隆仓库或配置 API 密钥。

**Codex** 用户运行一次以下命令，注册后新开一个对话。

```sh
codex mcp add squooshfit -- npx -y squooshfit-mcp@1.0.0
```

**其他支持 stdio 的客户端**可将以下条目合并到 MCP 配置中。

```json
{
  "mcpServers": {
    "squooshfit": {
      "command": "npx",
      "args": ["-y", "squooshfit-mcp@1.0.0"]
    }
  }
}
```

给助手一张本地图片的绝对路径，请它调用 `compress_image`。首次启动会下载包和依赖。服务通过 stdio 等待客户端消息，直接在终端启动时没有输出是正常的。

## 调用 `compress_image`

每次调用处理一张本地图片。批量处理时，让助手逐个文件调用即可。下面的参数会把封面图压到 200 KB 以内，宽度最多 1600 像素。

```json
{
  "inputPath": "/photos/cover.png",
  "outputPath": "/photos/web/cover.webp",
  "maxWidth": 1600,
  "targetBytes": 200000
}
```

| 参数 | 说明 |
| --- | --- |
| `inputPath` | 唯一必填项。JPEG、PNG、WebP 或 AVIF 静态图的本地绝对路径。 |
| `outputPath` | 新文件的绝对路径。默认在原图旁生成 `<名称>.squoosh.<扩展名>`，自动创建缺失的父目录。 |
| `format` | 可选 `webp`、`jpeg`、`avif` 或 `png`。默认按输出扩展名推断，未指定输出路径时使用 WebP。JPEG 支持 `.jpg` 和 `.jpeg`。 |
| `quality` | 1 到 100 的整数。WebP 和 MozJPEG 默认 75，AVIF 默认 50。设定体积上限时，从这个画质开始尝试。 |
| `targetBytes` | 正整数，单位为字节。若首次压缩超限，服务会尝试降低画质。达不到目标时返回错误，不写入文件。 |
| `maxWidth`、`maxHeight` | 最大宽高，单位为像素。等比例缩小，不裁切、不放大。单独设置体积上限不会改变分辨率。 |

工具同时返回 JSON 文本和 MCP `structuredContent`，包含输出路径 `outputPath`、格式 `format`、宽高 `width` 和 `height`、适用时的画质 `quality`、原始字节数 `inputBytes`、输出字节数 `outputBytes` 以及节省百分比 `savedPercent`。百分比为负表示输出文件变大了。

### 格式限制与隐私

- 单张输入图片最多 100 MiB、4000 万像素。暂不支持动图和多页文件。
- PNG 使用 OxiPNG 对解码后的像素做无损编码，请省略 `quality` 和 `targetBytes`。输出 JPEG 时，透明区域会铺成白色。
- 服务会按 EXIF 校正方向，转为每通道 8 位并移除元数据。处理高位深或依赖色彩配置的图片时，建议保留原图并核对效果。
- 编码在本机完成，服务不会上传图片或发送统计数据。客户端会收到文件路径和压缩结果。服务能在运行账户有权限的目录中读取和新建文件，请只连接可信客户端。

## 常见问题

| 现象 | 处理方式 |
| --- | --- |
| `EEXIST` | 换一个未被占用的 `outputPath`，服务会拒绝覆盖已有文件。 |
| `Cannot meet targetBytes` | 提高体积上限，或明确指定更小的最大宽高。 |
| 客户端无法启动服务 | 检查 `node -v` 和 `npx -v`。若 Windows 客户端无法直接启动 `npx`，请将 `command` 改为 `cmd`，并将 `args` 改为 `["/c", "npx", "-y", "squooshfit-mcp@1.0.0"]`。 |

## 从源码运行演示

```sh
git clone --depth 1 https://github.com/jalsmida321/squooshfit-mcp.git
cd squooshfit-mcp
npm --prefix mcp ci
npm --prefix mcp run demo
```

[演示脚本](mcp/examples/demo.mjs) 会启动 MCP 客户端和服务端，通过 stdio 压缩上面的示例截图。结果保存在 `.tmp/` 下的新目录中，终端会显示输出路径、画质和压缩前后的字节数。无需 API 密钥或浏览器。

## 参与开发

运行 `npm --prefix mcp test` 重新编译并通过 stdio 测试。实现细节见 [MCP 源码导读](mcp/README.md)，反馈问题或提交改动前可阅读[贡献指南](CONTRIBUTING.md)。

SquooshFit 是基于 [GoogleChromeLabs/Squoosh](https://github.com/GoogleChromeLabs/squoosh) 独立维护的分支，沿用上游的 WebAssembly 编码器、默认参数和示例图。[Sharp](https://github.com/lovell/sharp) 负责解码、方向校正和缩放。仓库也保留了[原版网页应用](docs/SQUOOSH.md)。

[Apache 2.0 许可证](LICENSE) · [编码器源码与许可声明](codecs/)
