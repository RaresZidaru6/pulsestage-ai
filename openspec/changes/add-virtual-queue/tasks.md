# Tasks: add-virtual-queue

## 1. Backend
- [x] 1.1 (db) tabela `queue_tickets` + metode store + retenție
- [x] 1.2 (backend) rute bon/status/advance, ETA determinist cu interval, eveniment `queue.called`, teste

## 2. UI
- [x] 2.1 (frontend-engineer) client + stare bon local
- [x] 2.2 (ux-motion-designer) card bon + toast
- [x] 2.3 (admin-dashboard-engineer) buton „Următorul” în staff

## 3. Verificare
- [x] 3.1 pytest verde; e2e: ia bon → staff avansează → toast la participant
