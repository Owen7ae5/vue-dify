---
description: 没有用户明确说提交时，不要执行 git commit
trigger: always_on
---

# 不要擅自提交

- 用户没有明确说「提交」或 `git commit` 时，不要执行 `git commit`。
- 完成代码修改和 `pnpm verify` 后，只向用户汇报 diff 和验证结果，等待用户确认后再提交。
- 如果用户说「保存一下」或「改完告诉我」，不等于「提交」。
