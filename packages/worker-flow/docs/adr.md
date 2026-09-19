# ADR 索引

仓库只保留这 4 份。历史编号 ADR-0011 / 0012 / 0013 / 0026 / 0036–0041 已删除，不再追溯。eslint / bundle-budget 里残留的编号是过期注释。

| 文件                                                                                            | 主题                                   |
| ----------------------------------------------------------------------------------------------- | -------------------------------------- |
| [editor/docs/adr-package-dag.md](../editor/docs/adr-package-dag.md)                             | 包 DAG、端口、画布并入 editor          |
| [editor/docs/adr-editor-stores-use-context.md](../editor/docs/adr-editor-stores-use-context.md) | stores 用 provide/inject，不用 Pinia   |
| [core/docs/adr-node-rules-injection.md](../core/docs/adr-node-rules-injection.md)               | NodeRules 注入，domain 不 import nodes |
| [forms/docs/adr-forms-boundaries.md](../forms/docs/adr-forms-boundaries.md)                     | forms 边界与 PanelHost                 |

禁边由 `eslint.config.ts` 的 `import-x/no-restricted-paths` + `tests/architecture.test.ts` 锁死，不装 dependency-cruiser。
