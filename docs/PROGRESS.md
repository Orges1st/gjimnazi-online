# Gjimnazi Online — Regjistri i Progresit

**Përditësimi i fundit:** 25.12.2026
**Repository:** Orges1st/gjimnazi-online
**Branch:** feature/foundation
**Commit bazë aktual:** 8e2cc9371e46b4d0d966c74d7ba5d696656dd4bb

---

## 1. Qëllimi i projektit

Gjimnazi Online është platformë edukative për shkollat e mesme në Kosovë.

Synimi është t'u mundësojë nxënësve të:
- Ndjekin mësimet dhe materialet shkollore.
- Punojnë me ushtrime dhe teste.
- Shikojnë notat dhe progresin e tyre.
- Përgatiten më lehtë për mësim dhe provime.

**Teknologjitë e vendosura:**
- Frontend: HTML, CSS dhe JavaScript Vanilla.
- Backend: Node.js dhe Express.
- Databaza: PostgreSQL.
- Gjuha e ndërfaqes: Shqip.

## 2. Arkitektura dhe infrastruktura e përfunduar

### Backend dhe konfigurimi
- [x] Konfigurimi fillestar i backend-it.
- [x] Konfigurimi i Express dhe kontrolleve bazë të sigurisë.
- [x] Konfigurimi i PostgreSQL.
- [x] Krijimi i databazës `gjimnazi_online`.
- [x] Ndarja e roleve të aplikacionit, migrimeve dhe testeve.
- [x] Krijimi i databazës së veçantë për teste.
- [x] Përjashtimi i skedarëve sekretë nga Git.
- [x] Kontrollimi i lidhjeve dhe konfigurimit të databazës.

### Phase A
- [x] Izolimi i databazës së testeve.
- [x] Rregullat për kufizimin e lidhjeve të roleve.
- [x] Verifikimi i lidhjeve të lejuara dhe të ndaluara.
- [x] Testet e databazës dhe backend-it.

### B0 — Inspektimi
- [x] Skripti read-only për inspektimin e databazave.
- [x] Inspektimi i databazës zhvillimore dhe asaj të testeve.
- [x] Verifikimi i roleve, privilegjeve dhe konfigurimit.
- [x] Pa ndryshime në databazë gjatë inspektimit.

### B0.5 — Provat e transaksioneve
- [x] Provat e sjelljes së transaksioneve në PostgreSQL 18.7.
- [x] Verifikimi i rasteve të ekzekutimit dhe rollback-ut.
- [x] Të gjitha 11 rastet e provuara kaluan.

### B1 — Themeli i migrimeve
- [x] Leximi dhe validimi i skedarëve të migrimeve.
- [x] Planifikimi i migrimeve.
- [x] Kontrollimi i databazës objektiv.
- [x] Mekanizmi i kyçjes për migrime.
- [x] Testet fillestare të migrimeve.

Commit i publikuar:
`8e2cc93` — `feat: add safe database migration foundation`

## 3. B1.1 — Përmirësimet lokale

**Statusi: Aplikuar lokalisht dhe testuar; pa commit dhe pa push.**

Përfshin:
- Dekodimin strikt të skedarëve UTF-8.
- Refuzimin e përmbajtjes së pavlefshme.
- Konfigurimin e timeout-eve për klientët PostgreSQL.
- Përforcimin e kontrolleve të identitetit të roleve.
- Përditësimin e dokumentacionit.
- Teste shtesë për migrimet dhe konfigurimin e klientit.

Rezultati i fundit i testeve në Windows / Node.js 26:
**71 teste të kaluara, 0 të dështuara.**

## 4. Patch-et në shqyrtim

### B1.1.1
Propozon përmirësime shtesë në:
- Kontrollin e anëtarësive të roleve runtime.
- Testet e query-ve të identitetit.
- Validimin e skedarëve UTF-8.
- Integrimin e konfigurimit të klientit.

### B1.1.2
Propozon:
- Funksion të veçantë për kontrollimin e anëtarësive.
- Zbulimin e anëtarësive direkte dhe të tërthorta në çdo thellësi.
- Refuzimin e anëtarësive të pasigurta me ADMIN ose SET.
- Teste për zinxhirë të roleve dhe cikle.

**Statusi i të dy patch-eve:** Të shqyrtuara nga ChatGPT, por ende të paaplikuara në repository.

## 5. Gjendja e databazës

- PostgreSQL 18.7.
- Databaza zhvillimore: `gjimnazi_online`.
- Databaza e testeve: `gjimnazi_online_test`.
- Nuk është ekzekutuar asnjë migrim real.
- Nuk është krijuar ende tabela e historikut të migrimeve.
- Faza e migrimeve reale mbetet e papërfunduar.

## 6. Gjendja e Git

Commit bazë:
`8e2cc9371e46b4d0d966c74d7ba5d696656dd4bb`

Branch:
`feature/foundation`

Gjendja aktuale:
- B1: i publikuar.
- B1.1: lokalisht i aplikuar, pa commit.
- B1.1.1: patch i shqyrtuar, jo i aplikuar.
- B1.1.2: patch i shqyrtuar, jo i aplikuar.

## 7. Rregullat e koordinimit

1. Claude mund të propozojë kod, patch-e dhe auditime.
2. Claude nuk ndryshon direkt repository-n tonë.
3. ChatGPT shqyrton çdo patch para aplikimit.
4. Përdoruesi aplikon vetëm ndryshimet e aprovuara, me komanda të verifikuara.
5. Asnjë SQL nuk ekzekutohet pa shqyrtim dhe aprovim paraprak.
6. Testet ekzekutohen pas çdo faze të rëndësishme.
7. Commit dhe push bëhen vetëm pas aprovimit.
8. `.env`, `.env.test` dhe fjalëkalimet nuk publikohen dhe nuk ndahen.
9. Propozimet nuk konsiderohen punë e përfunduar derisa të aplikohen dhe verifikohen.

## 8. Hapat e ardhshëm

- [ ] Kontrollimi i plotë i ndryshimeve B1.1.
- [ ] Përfshirja e këtij dokumenti në commit-in e progresit.
- [ ] Aplikimi i B1.1.1 pas kontrollit përfundimtar.
- [ ] Aplikimi i B1.1.2 pas kontrollit përfundimtar.
- [ ] Ekzekutimi i testeve në Windows / Node.js 26.
- [ ] Verifikimi i query-ve të identitetit në PostgreSQL real.
- [ ] Auditimi i roleve, privilegjeve dhe pronësisë.
- [ ] Vendimi për publikimin e B1.1.
- [ ] Vazhdimi me fazat pasuese të migrimeve.

---

**Parimi ynë:** Çdo ndryshim duhet të jetë i kuptuar, i shqyrtuar, i aprovuar dhe i verifikuar para se të publikohet.
