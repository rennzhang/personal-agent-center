# 命令与检查

在仓库根目录运行 `./bin/axon doctor`，可以查看本地偏好、可用技能数量和能力地图里损坏的入口。

[统一命令入口](../../../bin/axon)启动 `cli.mjs`。查找能力时，`map.mjs` 读取[能力地图](../../../capabilities.yaml)，`paths.mjs` 检查仓库内的路径。安装技能时，`install.mjs` 先准备好整批文件，再替换目标目录，`packages.mjs` 用本地记录核对版本和文件内容。

更新前发现冲突，或上次安装中断时，按照[技能指南](../../../docs/skills.md)核对本地文件。

## 离线审计 / Offline audit

```sh
./bin/axon capabilities audit
./bin/axon capabilities audit --format json
./bin/axon read capability-sync
```

`audit.mjs` 复用 `check` 的完整校验，再检查本地技能目录和重复触发词。默认输出摘要，JSON 包含 `ready` 和 `available` 名称列表、`problems` 错误列表及 `reviewCandidates` 复核候选。未安装的可选技能和复核候选都允许通过。遇到坏入口时输出报告并返回 1。地图或安装记录无法解析、安装中断等情况会直接向标准错误报告原因并返回 1。

Use the first command for a human summary or the second for JSON. Exit 0 allows optional packages and review candidates. Exit 1 means the report contains problems or the scan stopped early. In the latter case, read stderr. The last command prints the [AI review procedure](../../../.agent/skills/capability-sync/SKILL.md). The audit runs locally and never installs packages or writes changes. See the [examples](../../../docs/capability-map.md#english-quick-start).
