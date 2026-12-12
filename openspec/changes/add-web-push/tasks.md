# Tasks: add-web-push

## 1. Backend
- [ ] 1.1 (db) tabela `push_subscriptions` + retenție
- [ ] 1.2 (backend) chei VAPID locale, rutele `/api/push/*`, trimitere la aprobare, flag `PUSH_ENABLED`, teste cu sender fals

## 2. Client (frontend-engineer)
- [ ] 2.1 Opt-in în setări, handler `push` în service worker, feature detection

## 3. Verificare
- [ ] 3.1 pytest verde (inclusiv „nimic privat”); tsc/build/lint verzi; DEMO.md notează cerința HTTPS
