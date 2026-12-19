# PLAY v50 외부 실행 안내

공개 주소 https://play.voyagerootx.chatgpt.site/  
원본 커밋 d34a2f8d061511edf3b5962d489fa195a0ddec3b

모든 명령은 압축을 푼 PLAY 디렉터리에서 실행한다. 원본 소스와 public, 숨김 설정, 배포용 dist 및 생성된 next-env.d.ts를 포함했다. 이 안내와 migration/workers-config.mjs는 이식용으로 추가했다. 의존성 설치 폴더, Git 이력, 빌드 캐시와 로컬 도구 상태, DB 데이터 및 배포 인증정보는 포함하지 않았다. .openai/hosting.json의 project_id는 원본 Sites 식별자다. 외부 배포 시 이 파일에서 읽는 d1 설정은 유지한다.

## 필요한 설정

| 구분 | 값과 역할 |
|---|---|
| 런타임 필수 바인딩 | Cloudflare D1 한 개를 DB라는 이름으로 바인딩한다. 문자열 환경변수 DB를 만드는 것만으로는 작동하지 않는다. |
| 필수 앱 환경변수 | 없음. 기본 빌드의 vars는 비어 있다. 별도 API 키나 인증 서비스 키는 사용하지 않는다. |
| Worker | worker/index.ts가 진입점이다. 빌드 후 dist/server/index.js, 정적 경로 dist/client, 호환일 2026-05-15, nodejs_compat 플래그를 사용한다. |
| DB 구조 | drizzle/0000_workable_weapon_omega.sql에서 game_rooms와 creator 고유 인덱스, expires_at 인덱스를 생성한다. 방 코드, 생성자 식별값, revision, 만료 시간, 게임 상태를 저장한다. |
| 기타 저장소 | KV, Durable Objects, R2, Queues, Vectorize가 필요하지 않다. 타입의 BUCKET은 선택 항목이며 실제 R2 설정은 null이다. |
| 로컬 개발 | CONNECTORS는 개발 서버의 미리보기용이다. SITES_RUNTIME_ROOT, CODEX_SANDBOX, WRANGLER_LOG_PATH 등은 개발 도구용이며 필수 앱 변수가 아니다. |
| 배포 인증 | 로컬 Wrangler 로그인 또는 CI의 CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID를 사용한다. 계정별 배포 인증값은 소스에 기록하지 않는다. |
| 브라우저 저장소 | 닉네임, 방별 참가 정보, 일부 연습 상태는 원래 도메인의 브라우저에 남는다. 이전 호스트에서 자동 이전되지 않는다. |

## 로컬 실행

Node.js 22.13.0 이상과 npm을 사용한다. Node.js 24.24.0에서 설치, 빌드, 로컬 D1 초기화, 테스트 44개를 확인했다.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_workable_weapon_omega.sql
npm start
```

SQL은 새 DB에 한 번만 적용한다. 이후에는 npm start로 다시 실행한다. 개발 중에는 npm run dev를 사용할 수 있다. 테스트 명령은 node --test tests/*.test.mjs 이다.

## Cloudflare Workers로 옮기기

vite.config.ts에서 생성하는 dist/server/wrangler.json의 데이터베이스 ID는 0으로 채워진 예시다. 새 D1을 만든 뒤 반환된 UUID를 아래 YOUR_D1_UUID 자리에 넣는다. 기존 DB가 있다면 생성 단계를 생략하고 이름과 UUID를 맞춘다.

```sh
npx wrangler login
npx wrangler d1 create play-db
node migration/workers-config.mjs YOUR_D1_UUID play-db play
npx wrangler d1 execute DB --remote --config dist/server/play.wrangler.json --file drizzle/0000_workable_weapon_omega.sql
npx wrangler deploy --config dist/server/play.wrangler.json
```

처음 두 명령은 계정과 DB가 준비됐으면 생략한다. 원격 SQL 실행은 비어 있는 새 DB에 한 번만 한다. 마지막 인수 play는 Worker 이름이므로 같은 이름의 기존 서비스를 덮어쓰지 않도록 확인한다. 다시 빌드하면 dist가 바뀌므로 설정 생성 명령도 다시 실행한다. 실제 외부 계정 배포는 진행하지 않았다.

## Vercel로 옮기기

현재 npm run build는 Vinext와 Cloudflare Worker용이다. public이나 dist/client만 올리면 방 생성, 참가 및 서버 연습이 작동하지 않는다.

- app/api/table/route.ts와 db/index.ts의 cloudflare:workers 및 D1 의존성을 교체한다. app/api/similarity/route.ts는 저장된 한국어 벡터와 사전을 사용한다.
- 예를 들어 PostgreSQL을 선택하면 서버 환경변수 DATABASE_URL을 새로 읽도록 구현하고, game_rooms 스키마와 인덱스를 옮긴다. expires_at에 밀리초를 저장할 충분한 정수형을 쓴다. INSERT OR IGNORE, 물음표 매개변수, prepare/bind/first/run과 meta.changes를 새 드라이버에 맞게 바꾼다. revision을 비교하는 조건부 쓰기와 재시도를 유지한다.
- Next.js로 전환할 경우 개발 및 빌드 명령, 타입 설정, 배포 대상과 API 런타임을 함께 조정한다. 별도 대안으로 API는 Workers에 유지하고 Vercel 쪽에서 /api 요청을 해당 Worker로 프록시할 수 있다. 프런트엔드의 빌드 방식은 따로 맞춘다.
- 이 ZIP은 원본 Workers용이며 Vercel 전환 코드는 포함하지 않는다.

## 참고

- https://developers.cloudflare.com/d1/get-started/
- https://developers.cloudflare.com/workers/wrangler/system-environment-variables/
