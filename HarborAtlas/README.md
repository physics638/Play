# 항로 (Harbor Atlas) · PLAY original

섬과 섬 사이, 항로를 교환해 화물을 옮기는 **항해 퍼즐** 게임 **항로(Harbor Atlas, Sites v4)**의 원본 소스입니다.  
원본 커밋: `e17773dd6f1c28a8d44688ea9057a6c4a87bc3c1`  
상세 이식·배포 안내는 [`MIGRATION-KO.md`](./MIGRATION-KO.md), 공식 규칙서는 [`public/PLAY-Rulebook.pdf`](./public/PLAY-Rulebook.pdf)를 참고하세요.

---

## 게임 모드 및 데이터

| 모드 | 진입 해시 | 인원 | 포함 데이터 |
| --- | --- | --- | --- |
| **오늘의 항로** | `/#daily` | 1인 | 솔로 보드 53개 (`public/puzzles.json` 등) |
| **모두의 항로** | `/#crew` | 2–4인 | 멀티플레이 해도 9개 (`public/multi.json`) |

---

## 주요 구조

```text
HarborAtlas/
├── app/
│   ├── api/harbor/route.ts  # 방 생성·참가·조회·명령 API (D1 `harbor_rooms`)
│   ├── page.tsx             # 클라이언트 진입점 (`#atlas`)
│   ├── layout.tsx           # 메타데이터 ("항로 · PLAY")
│   └── isles.css            # 항로 UI 스타일
├── db/schema.ts             # Drizzle 스키마 (`harbor_rooms`)
├── drizzle/                 # D1 마이그레이션 SQL (`0000_careless_mysterio.sql`)
├── lib/atlas/               # 핵심 엔진 (chart, design, engine, interface, miniatures, tides, voyage)
├── migration/               # Cloudflare Workers 설정 생성 도우미 (`workers-config.mjs`)
├── public/                  # 해도 JSON (`multi.json`, `puzzles.json`, `designs.json`, `legacy.json`, `v2.json`), `lagoon.webp`, `PLAY-Rulebook.pdf`
├── tests/                   # 규칙·보드 검증 테스트 (`harbor.test.mjs`, `crew-paths.json`)
├── worker/index.ts          # Cloudflare Worker 진입점
└── MIGRATION-KO.md          # 로컬 실행 및 Workers / Vercel 이식 안내
```

- **필수 바인딩:** Cloudflare D1 (`DB`) — `harbor_rooms(code PK, version, data)`
- **필수 비밀 환경변수:** 없음
- **동시성 제어:** `UPDATE harbor_rooms SET version = version + 1, data = ? WHERE code = ? AND version = ?` (충돌 시 HTTP `409`)

---

## 로컬 실행 및 테스트

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_careless_mysterio.sql
node --test tests/*.test.mjs
npm start
```

- 출력된 주소에 `/#daily` 또는 `/#crew`를 붙여 접속합니다.
- `node --test tests/*.test.mjs`는 9개 검증 테스트(솔로 53개 최단 길이, 멀티 9개 비밀 목표 등)를 수행하며 의존성 설치 없이도 실행됩니다.
- 빌드 결과물(`dist/`)과 `next-env.d.ts`는 `.gitignore`에 의해 Git에서 제외됩니다.

---

## Cloudflare Workers 배포

```sh
npx wrangler login
npx wrangler d1 create harbor-db
npm run build
node migration/workers-config.mjs <HARBOR_D1_UUID> harbor-db harbor-atlas
npx wrangler d1 execute DB --remote --config dist/server/harbor.wrangler.json --file drizzle/0000_careless_mysterio.sql
npx wrangler deploy --config dist/server/harbor.wrangler.json
```
