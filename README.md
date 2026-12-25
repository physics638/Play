# PLAY

웹 기반 멀티플레이 보드게임·퍼즐 허브 **PLAY**의 소스 저장소입니다.  
루트에는 **PLAY 메인 허브**(14개 플레이 가능 게임 + 준비 중 1개)가 있으며, [`HarborAtlas/`](./HarborAtlas) 폴더에는 별도 앱인 **PLAY original — 항로 (Harbor Atlas, v4)** 원본 소스가 함께 포함되어 있습니다.

> 배포·이식 상세 안내는 각각 [`MIGRATION-KO.md`](./MIGRATION-KO.md)와 [`HarborAtlas/MIGRATION-KO.md`](./HarborAtlas/MIGRATION-KO.md)를 참고하세요.

---

## 구성 개요

| 프로젝트 | 경로 | 설명 | 원본 배포 / 참조 주소 |
| --- | --- | --- | --- |
| **PLAY (메인 허브)** | `/` (`app/(play)`) | 멀티플레이·연습 보드게임 및 퍼즐 허브 (Workers + D1 `game_rooms`) | Workers: `https://play.voyagerootx.workers.dev/` |
| **PLAY original · 항로** | `/harbor` (`app/(harbor)/harbor`) | 항로를 교환해 화물을 옮기는 항해 퍼즐 (`오늘의 항로 · 1인`, `모두의 항로 · 2–4인`, 동일 Worker + D1 `harbor_rooms`) | Workers: `https://play.voyagerootx.workers.dev/harbor` |

- **스택 (공통):** Next.js 16 (App Router) / React 19 / TypeScript / Tailwind CSS v4 / [vinext](https://github.com/cloudflare/vinext) / Cloudflare Workers + D1 (Drizzle ORM)
- **요구 환경:** Node.js `>= 22.13.0`, npm
- **빌드 산출물:** `dist/`, `next-env.d.ts`, `.wrangler/`, `.sites-runtime/` 등은 `.gitignore`에 의해 Git에서 제외됩니다.
- **루트 분리 설정:** `HarborAtlas/`는 독립된 `package.json`을 가진 별도 앱이므로 루트 [`tsconfig.json`](./tsconfig.json)과 [`eslint.config.mjs`](./eslint.config.mjs)에서 제외되어 있습니다.

---

## 수록 게임 목록

### 1. PLAY 메인 허브 (`./`)

#### 플레이 가능 게임 (14종)

| ID | 게임명 | 분류 / 장르 | 인원 | 한 줄 소개 |
| --- | --- | --- | --- | --- |
| `heavy13` | 무거운 13 | 감옥 매치 · 수 싸움 | 2–6인 | 상대의 바위를 예측하는 무게 싸움 (합 13 이상 벌점) |
| `secret-code` | 비밀 코드 | 유배지 매치 · 논리 추리 | 2–6인 | 숫자·색·도형 단서를 해석해 5장 암호 조합을 완성 |
| `loop-fence` | 울타리 치기 | 유배지 매치 · 공간 퍼즐 | 2–6인 | 숫자 단서에 맞춰 격자 위에 하나의 고리를 완성 |
| `wall-go-1` | 벽바둑 1 | 시즌 2 · 감옥 매치 · 영역 전략 | 2–4인 | 말을 이동하고 도착 칸 한쪽에 벽을 세워 영역 확보 |
| `wall-go-2` | 벽바둑 2 | 시즌 3 · 감옥 매치 · 영역 전략 | 2–4인 | 직진(네모)·꺾기(동그라미) 말과 벽으로 영역 확보 |
| `symmetry` | 대칭 퍼즐 | 유배지 매치 · 도형 퍼즐 | 2–6인 | 조각을 돌리고 옮겨 반으로 접었을 때 겹치는 도형 완성 |
| `russian-roulette` | 러시안 룰렛 | play 변형 · 위험 관리 · 기억 | 4·6인 | 크레딧으로 단서를 얻고 바뀐 신호를 추적 |
| `equation-traffic` | 수식 신호등 | play 변형 · 수리 · 논리 | 2–6인 | 비공개 9칸 등식을 만들고 상대 등식을 6회 내 추리 |
| `world-flags` | 만국기 | play 변형 · 관찰 · 논리 | 2–6인 | 250개 국기 중 10장을 보고 후보 30장에서 5장 찾기 |
| `hidden-word` | 히든 워드 | play 변형 · 단어 추리 | 2–6인 | 출제자 교대, 한글 단어 유사도 단서로 정답 추리 |
| `equation-tower` | 수식의 탑 | play 변형 · 수리 퍼즐 | 2–6인 | 블록 묶음을 옮기고 뒤집어 목표 층수와 계산값 맞추기 |
| `piggy-bank` | 돼지 저금통 | play 변형 · 기억 · 심리전 | 2–6인 | 세 저금통에 흑·백 동전을 넣고 답을 의심하는 심리전 |
| `card-janggi` | 카드 장기 | play 변형 · 카드 전략 | 2인 | 행마 카드 5장을 비공개 배열해 상대 장 포획·진입 |
| `color-link` | 컬러 링크 | play 변형 · 경로 퍼즐 | 2인 | 두 색 말을 놓고 상대 배치의 연결 가능성을 겨룸 |

#### 준비 중 (1종)

| ID | 게임명 | 장르 |
| --- | --- | --- |
| `point-omok` | 포인트 오목 | 보드 전략 |

### 2. PLAY original (`./HarborAtlas`)

| ID | 게임명 | 장르 | 인원 | 모드 |
| --- | --- | --- | --- | --- |
| `harbor` | 항로 (Harbor Atlas) | 항해 퍼즐 | 1–4인 | 오늘의 항로 · 1인 (53개 보드) / 모두의 항로 · 2–4인 (9개 멀티 차트) |

자세한 구조와 규칙서는 [`HarborAtlas/README.md`](./HarborAtlas/README.md) 및 [`HarborAtlas/public/PLAY-Rulebook.pdf`](./HarborAtlas/public/PLAY-Rulebook.pdf)를 참고하세요.

---

## 디렉터리 구조

```text
Play/
├── app/                     # PLAY 메인 허브 App Router 페이지, CSS, API
│   ├── api/table/route.ts   #   온라인 방 생성·참가·진행 API (D1 `game_rooms`)
│   ├── api/similarity/      #   히든 워드용 한글 단어 유사도 API
│   └── similarity/page.tsx  #   한글 단어 유사도 도구 페이지
├── components/              # 로비, 게임 테이블, 규칙서, UI 컴포넌트
├── db/                      # Drizzle 스키마 (`game_rooms`) 및 DB 헬퍼
├── drizzle/                 # D1 마이그레이션 SQL (`0000_workable_weapon_omega.sql`)
├── lib/                     # 게임 엔진, 카탈로그(`game-catalog.ts`, `original-catalog.ts`, `extra-games.ts`, `lobby-catalog.ts`)
├── migration/               # Cloudflare Workers 설정 생성 도우미 (`workers-config.mjs`)
├── public/                  # 로비·게임 이미지, 폰트, `PLAY-Rulebook.pdf`
├── scripts/                 # 개발·빌드·설치 실행 스크립트
├── tests/                   # PLAY 단위 테스트 (`node --test tests/*.test.mjs`)
├── worker/                  # Cloudflare Worker 진입점 (`worker/index.ts`)
├── MIGRATION-KO.md          # PLAY 외부 실행 및 배포 안내
└── HarborAtlas/             # PLAY original — 항로 (Harbor Atlas, v4) 독립 소스
    ├── app/api/harbor/      #   온라인 방 API (D1 `harbor_rooms`)
    ├── db/ & drizzle/       #   `harbor_rooms` 스키마 및 마이그레이션 SQL
    ├── lib/atlas/           #   항해·조류·차트·미니어처·UI 엔진
    ├── migration/           #   Harbor Workers 설정 생성 도우미
    ├── public/              #   해도 JSON 데이터, `PLAY-Rulebook.pdf`, 이미지
    ├── tests/               #   항로 단위 테스트 (`node --test tests/*.test.mjs`)
    ├── MIGRATION-KO.md      #   항로 외부 실행 및 배포 안내
    └── README.md            #   항로 개요
```

---

## 데이터·API 구조

| 앱 | API 엔드포인트 | D1 바인딩 | 테이블 / 컬럼 |
| --- | --- | --- | --- |
| **PLAY** | `POST /api/table` | `DB` | `game_rooms` (`code` PK, `creator` UNIQUE, `revision`, `expires_at`, `state`) |
| **PLAY** | `POST /api/similarity` | 없음 | 저장된 한글 벡터/사전으로 단어 연관도 계산 |
| **항로 (HarborAtlas)** | `POST /api/harbor` | `DB` | `harbor_rooms` (`code` PK, `version`, `data`) |

- 별도 필수 비밀 환경변수(API 키 등)는 없습니다.
- `.openai/hosting.json`의 `project_id`는 원본 ChatGPT Sites 식별자이며, 외부 Cloudflare Workers 배포 시에는 직접 만든 D1 데이터베이스 UUID를 `migration/workers-config.mjs`로 주입합니다.

---

## 로컬 실행 및 테스트

### PLAY 메인 허브 (저장소 루트)

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_workable_weapon_omega.sql
node --test tests/*.test.mjs
npm start
```

개발 서버는 `npm run dev`로 실행합니다.

### PLAY original · 항로 (`HarborAtlas/`)

```sh
cd HarborAtlas
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_careless_mysterio.sql
node --test tests/*.test.mjs
npm start
```

> `HarborAtlas`의 단위 테스트(`node --test tests/*.test.mjs`)는 `npm ci` 없이도 단독 실행됩니다.  
> 출력 주소에 `/#daily`(오늘의 항로) 또는 `/#crew`(모두의 항로)를 붙여 진입합니다.

---

## Cloudflare Workers 배포 안내

GitHub 저장소에는 소스와 설정 도우미만 포함되어 있으며, 실제 Cloudflare Workers 반영은 **Wrangler 로그인** 또는 **CI 환경변수**(`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`)가 있는 환경에서 직접 실행해야 합니다.

### PLAY 배포

```sh
# 최초 1회: D1 생성 및 스키마 적용
npx wrangler d1 create play-db
node migration/workers-config.mjs <PLAY_D1_UUID> play-db play
npx wrangler d1 execute DB --remote --config dist/server/play.wrangler.json --file drizzle/0000_workable_weapon_omega.sql

# 배포 (재빌드할 때마다 workers-config.mjs 다시 실행)
npm run build
node migration/workers-config.mjs <PLAY_D1_UUID> play-db play
npx wrangler deploy --config dist/server/play.wrangler.json
```

### 통합 Worker + 공통 Google OAuth 로그인

- PLAY(`/`)와 항로(`/harbor`)는 **단일 Cloudflare Worker** (`https://play.voyagerootx.workers.dev`)와 **단일 D1 DB** (`play-db`)에서 함께 동작하여 `HttpOnly; Secure; SameSite=Lax` 세션 쿠키(`play_session`)를 도메인 비용 없이 공유합니다.
- D1 테이블: `game_rooms`, `harbor_rooms`, `users`(id, google_sub, email, nickname, nickname_set, avatar_url, created_at), `sessions`(token, user_id, expires_at).
- 인증 API: `GET /api/auth/google`, `GET /api/auth/callback`, `GET|PATCH /api/auth/me`, `POST /api/auth/logout`.
- 마이그레이션 적용: `npx wrangler d1 execute DB --remote --config dist/server/play.wrangler.json --file drizzle/0001_auth_and_harbor.sql`
- Google OAuth 시크릿 등록:
  - 승인된 JavaScript 원본: `https://play.voyagerootx.workers.dev`
  - 승인된 리디렉션 URI: `https://play.voyagerootx.workers.dev/api/auth/callback`
  - `npx wrangler secret put GOOGLE_CLIENT_ID --name play`
  - `npx wrangler secret put GOOGLE_CLIENT_SECRET --name play`
  - 비로그인 사용자도 기존 게임 플레이가 가능합니다.
