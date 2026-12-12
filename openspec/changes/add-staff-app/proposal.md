# Proposal: add-staff-app

## Why
Pitch-ul (B, K) promite „contoare manuale ale staff-ului (tap +/−)” și o „interfață simplă de staff pe telefon”. E și cea mai ieftină sursă de date reale într-un festival: oamenii sunt deja acolo. Închide și bucla pentru deciziile de tip „mută 4 agenți”: agenții își văd sarcina.

## What Changes
- `Frontend/staff.html` → `src/staff/main.tsx`: PWA pe telefon, butoane mari, temă Night, utilizabil cu o mână.
- Login cu PIN de staff + alegerea zonei și a rolului (pază, medical, bar, poartă).
- **Contor**: butoane mari `+1`, `+10`, `−1`, `−10` și „Estimare rapidă” (0–100% cu slider), trimise la `POST /api/staff/counts`; intră în fuziunea surselor (`add-ops-engine` 2.3) cu vechimea afișată.
- **Raportare rapidă**: 6 butoane-șablon (medical, ceartă, aglomerație, obiect găsit, problemă tehnică, alta) + text sau **dictare vocală** (Web Speech API ro-RO, unde e suportat) → `/api/admin/triage` prin proxy `/api/staff/report`.
- **Sarcinile mele**: deciziile aprobate care privesc zona sau rolul (ex.: „Mută-te la Main Stage”), cu „Confirm” (timpul de confirmare intră în raport).
- **Offline**: rapoartele și contoarele se pun în coadă în IndexedDB și se sincronizează când revine rețeaua, cu indicator „3 în așteptare”.

## Ce NU se schimbă
Radioul rămâne canalul pentru urgențele de sub un minut; aplicația îl completează (scris explicit în UI).

## Impact
`Frontend/staff.html`, `Frontend/src/staff/**`; backend: `routers/staff.py` (counts, report, tasks, ack).
