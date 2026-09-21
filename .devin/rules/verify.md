---
description: 改代码后必须跑完验证清单，verify 全绿才能收工
trigger: always_on
---

# 验证

改代码后必须跑完，全部绿才能收工。`pnpm verify` 含 format + lint + typecheck + test，是提交前门禁。

- [ ] `pnpm format:check`
- [ ] `pnpm typecheck`
- [ ] `pnpm lint`
- [ ] `pnpm test`
- [ ] `pnpm verify` 全绿
