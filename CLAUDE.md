# CLAUDE.md

## Git rules
- Do NOT add `Co-Authored-By` lines (or any Claude/AI attribution) to commit messages or PR descriptions.
- All commits and pushes are made as the git user `Muhammad-AIUB`. Do not change the git user config.
- Commit email must be `mjubayer.aiub@gmail.com` (already set in this repo's git config) so GitHub links commits to the `Muhammad-AIUB` account and shows its avatar. Never use a generated `*.local` email. If `git config user.email` is missing or wrong, fix it before committing.
- Never run `git push` or push to any remote unless the user explicitly asks for it in that message. When asked, push as `Muhammad-AIUB`.
- Only commit when the work is finished, and never include unrelated changes.
- Wait for the user's approval before starting the next task.

## Project
- Student Fee & Due Ledger frontend: Vite, React, TypeScript, Tailwind, shadcn/ui.
- All amounts are whole Bangladeshi Taka (৳). All dates and times are shown in `Asia/Dhaka`, never the browser's local timezone.
- Layout: `backend/` (.NET API + tests) and `frontend/` (Vite app). Run frontend npm commands inside `frontend/`.
- Before committing: run `npm run build` and `npm run lint` in `frontend/`.
