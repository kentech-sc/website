# KENTECH Student Council Website

KENTECH 학생회 웹사이트 저장소입니다. 내부 개발자 기준으로 로컬 실행, 구조 파악, 운영 포인트를 빠르게 확인할 수 있도록 정리한 README입니다.

## 프로젝트 개요

이 프로젝트는 SvelteKit 기반의 학생회 웹 애플리케이션입니다. 현재 코드 기준으로 아래 기능을 제공합니다.

- 게시판
  - `/boards/free`
  - `/boards/notice`
- 동아리 소개
  - `/clubs`: 누구나 조회할 수 있는 동아리 소개 목록. 분야별로 묶어 이름순으로 보여 주고, 검색 엔진에도 이 경로만 공개한다.
  - `/admin/clubs`: 사용자 관리 권한자와 동아리연합회 계정이 동아리를 등록하고 공개 상태를 관리
  - 사용자 관리 권한자가 가입된 동아리연합회 계정에 관리 권한을 부여하거나 회수한다.
  - 동아리연합회가 동아리를 등록하고 첫 동아리장을 지정한다. 이후에는 동아리장이 소개 화면에서 다음 동아리장에게 직접 넘기고, 동아리장이 없거나 잘못 넘긴 경우 동아리연합회가 다시 지정한다.
  - 소개는 동아리장과 동아리를 관리하는 계정만 수정할 수 있다.
  - 비활성화한 동아리는 목록과 검색에서 숨긴다.
- 회칙·세칙
  - `/bylaws`: 개정되면 새 글을 쓰지 않고 기존 글의 첨부파일을 바꾼다.
- 수정 기록 (동아리 소개, 회칙·세칙)
  - 화면에는 마지막 수정일만 보인다.
  - 바꾸기 전 내용은 `app.activity_logs`의 `before_snapshot`에 남고, 그때의 첨부파일도 자동 정리에서 제외된다. 잘못 고치면 운영진이 이 기록으로 복구한다.
- 소통창구
  - `/channel/petitions`
  - `/channel/feedback`
  - [감사원 익명 제보](https://forms.gle/k68tcwkFzvnb4qM36) (외부 Google Form, 사이트 로그인 불필요)
- 학업
  - `/academic/records`
  - `/academic/timetable`
  - `/academic/reviews`
  - `/academic/reviews/[reviewId]`
  - `/admin/offerings`: 개설 강의 관리 권한자의 엑셀 가져오기
- 검색 (로그인 필요)
  - `/search`
- 미니게임
  - `/games`: 순발력(5회 평균), 절대색감(30초), 절대음감(30초), 분리수거(30초), 종목별 주간·역대 랭킹
  - `/life/meetups`: 후보 날짜나 요일에서 가능한 시간을 모으는 일정 조율. 로그인 사용자만 쓰고 링크로 공유
  - 로그인한 사용자의 순위는 서버에서 검증한 라운드로 집계하며, 연습 모드에서는 기록을 저장하지 않음
  - 순발력은 버튼을 누른 시점까지 브라우저에서 측정하고, 서버에서 신호와 왕복 지연을 이용해 시간 범위를 검증함 (측정값의 조작은 완전히 방지할 수 없음)
  - 순위표에서 프로필에 등록한 하우스를 닉네임 앞에 표시
  - 주간 집계는 월요일 00:00 KST 기준이며, 동점은 공동 순위로 표시하고 먼저 기록한 사용자를 위에 표시
- 행사
  - **배포 순서**: 이 기능을 배포하기 전에 `npm run db:migrate`를 먼저 적용한다. 강의평가 작성이 응모권을 발급하며 `app.events`를 조회하므로, 테이블이 없으면 강의평가 작성 자체가 실패한다
  - `/events/pinball`: 강의평가 이벤트 핀볼 즉석 추첨. 강의평가 1건에 응모권 1장, 도전 결과는 서버가 정하고 그 결과의 시드로 공을 굴려 보여 줌(결정적 물리, `src/lib/shared/pinball`)
  - 응모권 적립 기간은 2026-12-01 00:00 ~ 2026-12-08 18:00 KST. 20명이 당첨되면 도전은 조기 종료되지만, 당첨 여부와 관계없이 기간 내 새 강의평가의 응모권은 적립됨
  - `/admin/events`: 당첨자·응모권 관리(수령 체크, 당첨 취소, 응모권 무효, 응모 제한). dev 관리자만 접근
  - 시드 목록은 `npm run pinball:seeds`로 만든다. 물리를 바꾸면 `PINBALL_ENGINE_VERSION`을 올린 뒤 다시 만든다
- 프로필 및 운영 관리
  - `/profile`
- `/life/meetups` (로그인 필요, 로그인 후 공유 링크로 돌아옴)
  - `/admin`
- 로그인
  - `/signin`

홈 화면(`/`)에서는 공지, 청원, 문의·건의, 강의평가 목록 일부를 모아 보여줍니다.

## 최근 서버 동작 기준

- 작성 도배 방지
  - 게시글/강의평가/청원/문의·건의 작성은 `article` 버킷으로 묶여 15초 쿨다운을 공유합니다.
  - 댓글 작성은 `comment` 버킷으로 3초 쿨다운을 사용합니다.
- 콘텐츠 활동 로그
  - 게시글, 댓글, 강의평가와 공개 소통 글의 성공한 생성·수정·삭제만 기록합니다.
  - 로그는 append-only 테이블인 `activity_logs`에 저장합니다.
- 사용자 포인트
  - 게시글 작성 `+5` 하루 1회
  - 댓글 작성 `+1` 하루 5회
  - 게시글 좋아요 획득 `+1`
  - 강의평가 작성 `+20` 하루 1회
  - 청원 작성 `+5` 하루 1회
  - 청원 동의 획득 `+2`
- 청원
  - 작성 후 30일 안에 작성자를 제외한 10명이 동의하면 검토 대기로 바뀝니다. 기준값은 `src/lib/shared/petition.ts`에서 관리하며 화면 안내도 같은 값을 씁니다.
  - 동의 취소는 진행 중일 때만 가능합니다. 검토 대기부터 답변 전까지는 추가 동의만 받습니다.
  - 동의자의 실명과 일부를 가린 아이디는 로그인한 모든 사용자에게 공개하며, 동의자의 내부 ID는 내려주지 않습니다.
  - 목록·홈·검색은 저장된 상태에 기간과 인원을 반영해 표시합니다.
  - 일일 한도는 KST 날짜 기준으로 계산하고, 상태는 사용자당 한 행의 `point_states`에 저장합니다.

## 기술 스택

- 프레임워크: SvelteKit 2, Svelte 5, Vite 8
- 언어: TypeScript
- 스타일: SCSS, Prettier
- 데이터베이스: Supabase PostgreSQL, Drizzle ORM, `pg`
- 인증: Auth.js for SvelteKit, Google OAuth
- 파일 저장: Cloudflare R2, `secure-s3-storage@3`
- 에러 추적: Sentry for SvelteKit
- 배포 타깃: Vercel 어댑터

## 로컬 실행

### 선행 조건

- Node.js 24
- PostgreSQL 접근 가능 환경
- Google OAuth 클라이언트
- Cloudflare R2 endpoint와 접근 키

### 실행 순서

1. 의존성 설치

```powershell
npm install
```

2. 루트 `.env` 파일 구성

필수 환경 변수는 아래 `환경 변수` 섹션을 기준으로 채웁니다.

3. 스키마 마이그레이션

```powershell
npm run db:migrate
```

`0000_initial`은 이전 마이그레이션을 하나로 합친 것이며, 이미 적용된 DB에서는 건너뜁니다. 배포할 때는 코드를 올리기 전에 마이그레이션을 먼저 적용합니다.

4. 개발 서버 실행

```powershell
npm run dev
```

5. 타입 및 Svelte 검사

```powershell
npm run check
```

## 환경 변수

아래 키들은 현재 코드에서 사용하거나 빌드/배포 시 필요한 항목입니다.

| 이름                        | 용도                                                                                |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `DATABASE_URL`              | 앱 런타임 연결 문자열. Vercel에서는 Supabase transaction pooler(6543)를 사용합니다. |
| `DIRECT_DATABASE_URL`       | 마이그레이션용 연결 문자열. direct 또는 session pooler(5432)를 사용합니다.          |
| `GOOGLE_ID`                 | Google OAuth 클라이언트 ID입니다.                                                   |
| `GOOGLE_SECRET`             | Google OAuth 클라이언트 시크릿입니다.                                               |
| `AUTH_SECRET`               | Auth.js 세션/토큰 서명에 사용하는 비밀값입니다.                                     |
| `SENTRY_AUTH_TOKEN`         | Sentry 소스맵 업로드에 사용하는 토큰입니다.                                         |
| `STORAGE_BUCKET`            | 런타임 object storage의 bucket 이름입니다.                                          |
| `STORAGE_ENDPOINT`          | bucket을 제외한 S3-compatible API endpoint입니다.                                   |
| `STORAGE_PUBLIC_BASE_URL`   | 브라우저가 파일을 조회하는 공개 base URL입니다.                                     |
| `STORAGE_REGION`            | provider의 S3 region입니다. R2는 `auto`를 사용합니다.                               |
| `STORAGE_ACCESS_KEY_ID`     | 런타임 storage access key ID입니다.                                                 |
| `STORAGE_SECRET_ACCESS_KEY` | 런타임 storage secret access key입니다.                                             |
| `STORAGE_SIGNING_SECRET`    | presigned 업로드 완료 token에 사용하는 별도 서명 비밀값입니다.                      |
| `STORAGE_FORCE_PATH_STYLE`  | path-style S3 주소가 필요한 provider에서만 `true`로 설정합니다.                     |
| `STORAGE_SESSION_TOKEN`     | 임시 credential을 사용할 때만 설정합니다.                                           |

## 주요 스크립트

| 스크립트              | 설명                                                              |
| --------------------- | ----------------------------------------------------------------- |
| `npm run dev`         | Vite 개발 서버를 실행합니다.                                      |
| `npm run build`       | 프로덕션 빌드를 생성합니다.                                       |
| `npm run preview`     | 빌드 결과를 로컬에서 미리 확인합니다.                             |
| `npm run check`       | `svelte-kit sync` 후 `svelte-check`를 실행합니다.                 |
| `npm run db:generate` | Drizzle 스키마 변경으로부터 SQL 마이그레이션을 생성합니다.        |
| `npm run db:migrate`  | `DIRECT_DATABASE_URL` 대상에 대기 중인 마이그레이션을 적용합니다. |
| `npm run db:studio`   | Drizzle Studio를 실행합니다.                                      |
| `npm run fix`         | Prettier와 ESLint 자동 수정을 한 번에 실행합니다.                 |

## 프로젝트 구조

```text
src/
├─ routes/          SvelteKit 라우트와 페이지 엔트리
├─ components/      여러 라우트에서 재사용하는 UI 컴포넌트
├─ lib/
│  ├─ types/        공용 타입 정의
│  ├─ shared/       client/server 공용 유틸과 공통 규칙 표현
│  ├─ server/       서버 전용 초기화, PostgreSQL 스키마, 스토리지, 에디터 유틸
│  ├─ repositories/ DB CRUD와 query 계층
│  ├─ rules/        도메인 규칙 함수
│  ├─ services/     단일 도메인 단위 작업 조합
│  └─ usecase/      여러 서비스 조합, 최종 화면 데이터 구성, 트랜잭션 경계
└─ style/           전역 스타일, 토큰, shared SCSS
```

레이어별 책임 상세 규칙은 [ARCHITECTURE_GUIDE.md](./ARCHITECTURE_GUIDE.md)를 기준으로 봅니다.

## 권한 및 접근 흐름

Google 로그인을 사용하되 `@kentech.ac.kr` Workspace 계정만 허용합니다. Google `sub`는
`private.user_identities`에 저장하고, 게시글·댓글 등 모든 도메인 관계는 `app.users.id`
내부 UUID를 참조합니다. 이메일은 재사용될 수 있으므로 사용자 식별 키로 사용하지 않습니다.

### 사용자 그룹

- `guest`
  - 비로그인 사용자입니다.
- `user`
  - 자유게시판 작성, 댓글 작성, 게시글 좋아요, 청원 작성/서명, 문의·건의, 강의평가 작성이 가능합니다.
- `moderator`
  - 게시글/댓글 관리, 공지/회칙 게시판 작성, 전체 푸시 발송 권한이 추가됩니다.
- `manager`
  - 강의평가 관리, 청원 관리/응답, 강의/교수 관리, 사용자 관리 권한이 추가됩니다.
- `dev`
  - 개발 운영용 권한 그룹으로, 게시판/댓글 관리와 강의/교수/사용자 관리, 이벤트 관리 권한을 가집니다.

### 로그인 필요 경로

아래 경로는 비로그인 사용자가 접근하면 `/signin?redirectTo=<경로+쿼리스트링>`으로 리다이렉트되고, 로그인 후 원래 주소로 돌아옵니다. 목록은 `src/lib/shared/auth-redirect.ts`의 `LOGIN_REQUIRED_PATHS` 하나로 관리합니다.

- `/channel/petitions`
- `/channel/feedback/new`
- `/academic`
- `/admin`
- `/profile`
- `/life/meetups`, `/events`
- `/boards/free/new`, `/boards/notice/new`, `/bylaws/new`
- `/boards/free/[postId]/edit`, `/boards/notice/[postId]/edit`, `/bylaws/[postId]/edit`

`redirectTo`는 같은 사이트 경로만 받습니다(외부 주소, `/signin` 자신은 무시). 이미 로그인한 상태로 `/signin?redirectTo=...`에 오면 그 경로로 바로 보냅니다.

목록/상세 조회는 일부 게스트 접근이 가능하지만, 작성·수정·운영 액션은 서버 권한 체크를 통과해야 합니다.

## 콘텐츠 및 파일 처리

- 게시글과 청원·문의·건의 작성 폼은 공용 에디터를 사용합니다.
- 에디터 파일은 presigned URL을 이용해 브라우저에서 S3-compatible storage로 직접 전송됩니다.
- 파일 하나는 최대 20MB, 한 번의 선택은 최적화 후 합계 50MB까지 허용합니다.
- 큰 본문 이미지는 브라우저에서 최대 2560px WebP로 조건부 최적화합니다.
- 업로드는 최대 두 개씩 처리하며, 서버의 완료 검증을 통과한 파일만 최종 경로와 DB에 저장합니다.
- 사용자별 업로드 준비 요청에는 5초의 쿨다운을 적용합니다.
- 업로드된 파일은 `file meta`로 관리되며, 본문 이미지와 첨부 파일이 최종 저장 전에 정규화됩니다.
- 본문 이미지에는 `data-file-id`가 연결되고, 저장 시 실제 접근 가능한 경로로 치환됩니다.
- 이미지 외 첨부 파일과 본문 이미지 사용 파일을 합쳐 article과 연결합니다.
- 파일 연결은 `post_files`, `submission_files` 관계 테이블에 저장합니다.
- 24시간 이상 article과 연결되지 않은 완료 파일은 매일 Vercel Cron으로 정리합니다.
- 완료되지 않은 `_pending/` 객체는 object storage lifecycle 규칙으로 정리합니다.
- 현재 스토리지 카테고리는 이미지와 문서 파일 업로드를 기준으로 구성되어 있습니다.

## 내부 상태 테이블

- `throttles`
  - 사용자별 글·댓글 작성 및 업로드 준비 요청의 쿨다운 상태를 저장합니다.
- `activity_logs`
  - 콘텐츠 생성/수정/삭제 감사 로그를 저장합니다.
- `point_states`
  - 사용자별 일일 포인트 적립 한도 상태를 저장합니다.

## 배포 및 관측

- SvelteKit 어댑터는 `@sveltejs/adapter-vercel`을 사용합니다.
- Vite 설정에 Sentry 플러그인이 연결되어 있어 배포 시 소스맵 업로드 구성을 사용할 수 있습니다.
- 서버 시작 시 `src/hooks.server.ts`의 `init`에서 아래 초기화가 실행됩니다.
  - PostgreSQL 연결 풀 초기화
  - S3-compatible 스토리지 초기화
- 런타임 에러는 Sentry 핸들러를 통해 수집되도록 구성되어 있습니다.

## 참고 문서

- [ARCHITECTURE_GUIDE.md](./ARCHITECTURE_GUIDE.md)
  - 레이어 책임, import 방향, repository/service/usecase 경계를 확인할 때 봅니다.
- [DATABASE_GUIDE.md](./DATABASE_GUIDE.md)
  - DB 연결, 사용자 identity, RLS, 마이그레이션과 트랜잭션 규칙을 확인할 때 봅니다.
- [STYLE_GUIDE.md](./STYLE_GUIDE.md)
  - SCSS 배치, rem 단위 규칙, selector 정책, shared style 기준을 확인할 때 봅니다.
