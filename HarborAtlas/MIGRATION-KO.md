# 오늘의 항로 · 모두의 항로 | Sites v4
원본 커밋 e17773dd6f1c28a8d44688ea9057a6c4a87bc3c1. HarborAtlas 폴더에서 실행한다. public/PLAY-Rulebook.pdf가 규칙서다. dist는 빌드 결과이며 재빌드하면 교체된다.

## 로컬 실행
Node.js 22.13 이상과 npm을 준비한다. 새 로컬 DB에만 CREATE TABLE을 한 번 실행한다.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_careless_mysterio.sql
node --test tests/*.test.mjs
npm start
```

출력된 주소에 /#daily 또는 /#crew 를 붙인다. 개발 서버는 npm run dev로 실행한다. 온라인 기능은 서로 다른 브라우저에서 방 생성과 코드 참가로 확인한다.

## 저장소와 환경변수
- 앱에서 필수로 읽는 비밀 환경변수는 없다. 온라인 방에는 D1 바인딩 DB가 필요하다. KV, R2, Durable Objects, 별도 DB는 사용하지 않는다.
- app/api/harbor/route.ts가 harbor_rooms의 code(기본키), version(동시 수정 검사), data(방 상태)를 읽고 쓴다. 운영 DB 내용, 참여 토큰, 사용자 브라우저의 저장 기록은 포함하지 않는다. 도메인이 바뀌면 브라우저 기록도 자동 이전되지 않는다.
- .openai/hosting.json은 원본 Sites 설정이다. 외부에서는 자신의 리소스를 연결한다. 원본의 비공개 제한은 자동 이전되지 않는다. 비공개 유지 시 배포 전에 별도 접근 제어를 구성하고 기본 주소, API, PDF 등 모든 경로를 보호한다.

## Cloudflare Workers
Wrangler 로그인 또는 CI의 CLOUDFLARE_API_TOKEN 및 CLOUDFLARE_ACCOUNT_ID로 인증한다. 인증값은 소스에 넣지 않는다. 다음은 새 DB 기준이다.

```sh
npx wrangler login
npx wrangler d1 create harbor-db
```

생성 결과의 실제 UUID로 YOUR_D1_UUID를 바꾼다. vite.config.ts를 이용한 빌드가 dist/server/wrangler.json을 만든다. 아래 도우미는 원본을 유지하고 외부용 설정을 따로 만든다. 빌드할 때마다 도우미를 다시 실행한다. 기존 테이블이 있다면 초기 SQL 실행을 건너뛴다.

```sh
node migration/workers-config.mjs YOUR_D1_UUID harbor-db harbor-atlas
npx wrangler d1 execute DB --remote --config dist/server/harbor.wrangler.json --file drizzle/0000_careless_mysterio.sql
npx wrangler deploy --config dist/server/harbor.wrangler.json
```

## Vercel
현재 빌드는 Workers용이다. 프런트만 이전한다면 /api/harbor 요청을 별도 Workers 백엔드로 프록시하고 접근 권한을 맞춘다. 전체를 이전한다면 빌드 및 실행 스크립트를 Next.js 환경에 맞추고 Cloudflare 전용 모듈과 env.DB를 교체한다. 예를 들어 PostgreSQL을 연결할 때 서버 환경변수 DATABASE_URL을 추가하고 SQL 매개변수 문법과 결과 처리도 변경한다. version 조건부 UPDATE가 0행을 수정하면 HTTP 409를 반환하는 로직을 유지한다. 외부 배포 및 Vercel 변환은 수행하지 않았다.
