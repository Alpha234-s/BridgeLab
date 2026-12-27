# BridgeLab

一个面向新手的桥牌教学网站，支持简体中文教学、单人对战与复盘。本机运行，免登录。Windows 11 使用 Node.js 24 与 Microsoft Edge，在项目目录用 PowerShell 执行。

```powershell
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

打开 [本机牌桌](http://127.0.0.1:5173/)。第一次选「学习桥牌」进入第 11 墩，点 ♥A、♠5、回到这个选择、♠Q，随后换牌验证。右上角可回课程。选「开始对战」进入练习或标准局，打完点「复盘本副」。可用 Tab、Enter 和空格操作，回放滑条支持方向键。

```powershell
npm.cmd test                       # 快速规则、课程、策略与分析
npm.cmd run build                  # 严格类型检查及生产构建
npm.cmd run e2e                    # 构建后运行，使用本机 4191 端口
npm.cmd run simulate -- 1 1000     # 起始种子、数量，下批从 1001 开始
npm.cmd run accept                 # 完整验收，含构建、Edge、性能与十万副
```

### 本机自动备份

用上面的本地服务启动。进度先写入浏览器 IndexedDB，再自动备份到项目根目录的 `backups/progress.json`。已有进度首次打开时会补写。浏览器没有存档时会从文件自动恢复课程、错因、考核、未完局和复盘历史。仅保留最新快照。临时文件和备份都已排除 Git 提交。

建议一次只开一个标签页。网页提示备份冲突或文件损坏时，保留浏览器数据并先将原文件复制到安全位置。要以当前浏览器为准，请关闭其他窗口，移走原文件后刷新。要以备份为准，请在没有存档的浏览器配置中打开。测试使用独立的 `test-results/backups/`。

备份是明文，含完整发牌，仅供本机使用。开发与预览服务支持回环地址，单独托管 dist 静态文件不提供备份接口。不会上传云端。磁盘损坏时同盘备份也可能丢失。

[阶段与待验证项](STATUS.md) · [规则](docs/rules.md) · [体系卡](src/system.json) · [机器人](docs/bot.md) · [验收记录](docs/acceptance.md)
