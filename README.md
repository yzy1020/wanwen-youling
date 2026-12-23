# 万纹有灵 · 项目源代码及离线启动包

## 离线运行

1. 将整个压缩包解压至普通文件夹，不要在压缩软件内直接启动。
2. 在 WanwenYouling 文件夹内双击“启动离线版.cmd”。
3. 浏览器自动打开本地展馆。体验结束后，可双击“停止离线服务.cmd”。

适用环境：Windows 10/11、系统自带 Windows PowerShell 5.1，以及已安装的 Edge 或 Chrome。
离线体验无需安装 Node、Python，无需联网或管理员权限。资料来源外链需联网。
不要直接双击 dist/index.html，网页需要通过随包提供的本地服务读取内容。
详细使用说明见“离线运行说明.txt”。

## 源代码结构

- dist/index.html：网页入口。
- dist/app.js：完整、可编辑的交互逻辑源码（非压缩打包代码）。
- dist/styles.css：完整样式源码。
- dist/puzzle-geometry.mjs：拼图几何算法源码。
- dist/data/：展品、地区、关卡、风格与创作素材配置。
- dist/assets/：离线运行所需图片、字体、字体许可与来源记录。
- public/assets/：原始图片与制作素材。
- offline/：本地离线服务、启动及停止脚本。
- scripts/：内容校验、字体维护及离线启动验证脚本，仅供开发维护。

网站为原生 HTML/CSS/JavaScript，dist 即实际网站源码目录，不需要构建或安装项目依赖。
开发者可用任意本地 HTTP 静态服务托管 dist；运行网站不需要执行维护脚本。
维护脚本：node scripts/validate-content.mjs；python scripts/verify-offline.py。
字体重新生成脚本需要 Python、fontTools 和联网获取字体源文件；随包字体已可直接离线使用。

## 提交范围

本包仅包含网站项目源码、图像与字体素材、维护工具及离线启动文件。
不包含介绍视频及其工程、截图、PPT、申报或答辩文档、研究材料、账号配置、Git 记录、缓存与历史发布包。
PACKAGE_MANIFEST.json 记录随包文件的 SHA-256，可用于核对文件完整性。
