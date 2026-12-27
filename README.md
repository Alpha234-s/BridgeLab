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

记录保存在当前浏览器、用户配置和站点地址的 IndexedDB。刷新时用同一标签页的 sessionStorage 补写未完成的事务。建议一次只开一个牌桌标签页。清除站点数据、隐私窗口关闭、存储被回收可能丢失记录。遇到存储权限或配额错误会提示。无云备份。

[阶段与待验证项](STATUS.md) · [规则](docs/rules.md) · [体系卡](src/system.json) · [机器人](docs/bot.md) · [验收记录](docs/acceptance.md)
