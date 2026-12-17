# 命令与检查

在仓库根目录运行 `./bin/axon doctor`，可以查看本地偏好、可用技能数量和能力地图里损坏的入口。

[统一命令入口](../../../bin/axon)启动 `cli.mjs`。查找能力时，`map.mjs` 读取[能力地图](../../../capabilities.yaml)，`paths.mjs` 检查仓库内的路径。安装技能时，`install.mjs` 先准备好整批文件，再替换目标目录，`packages.mjs` 用本地记录核对版本和文件内容。

更新前发现冲突，或上次安装中断时，按照[技能指南](../../../docs/skills.md)核对本地文件。
