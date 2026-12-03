# 꿀벌컴퍼니 사건 파일 — Cloudflare Workers 배포 (Git 연동)

```
├─ public/                   화면 파일 (배포됨)
│  ├─ index.html             허브: 사건 목록 (/)
│  ├─ img/                   허브 이미지
│  └─ tangbisil/             사건 #1 탕비실 노트북 실종 사건 (/tangbisil/)
├─ src/                      AI 서버
│  ├─ worker.js              진입점: /api/<사건>/chat 은 서버로, 나머지는 화면 파일로
│  ├─ lib/                   공통: Gemini 호출(재시도·실패 로그), 사용량 보호, 응답 도우미
│  └─ games/                 사건별 서버 로직 (index.js에 등록)
├─ assets/                   원본 이미지 (배포 안 됨)
└─ wrangler.toml             설정 (Worker 이름, 실행 지역, 모델, 사용량 한도, 로그)
```

## 새 사건 추가하기

1. 화면: `public/<사건>/index.html` (+ 데이터 파일)
2. 서버: `src/games/<사건>.js`에 `makePrompt(body)`와 `cleanReply(text, suspect)`를 만들고 `src/games/index.js`에 등록
3. 화면에서 부르는 주소: `/api/<사건>/chat`
4. 허브(`public/index.html`)에 카드 추가

## 배포 (GitHub 연동)

1. 이 폴더를 GitHub 저장소에 push 해요 (비공개 저장소 권장).
2. Cloudflare 대시보드 → Workers & Pages → 만들기 → Worker → Git 저장소 연결.
   - 배포 명령: `npx wrangler deploy` (기본값 그대로)
   - 빌드 명령: 비워 두기
3. `wrangler.toml`의 `name`이 대시보드의 Worker 이름과 같은지 확인해요.
4. 이후에는 `git push`만 하면 자동으로 다시 배포돼요.

## Gemini API 키 등록

대시보드 → Workers & Pages → `tangbisil` → 설정(Settings) → 변수 및 비밀(Variables and Secrets) → 추가

- 유형: **Secret**
- 이름: `GEMINI_API_KEY`
- 값: AI Studio에서 복사한 키

저장 후 한 번 다시 배포(재시도 또는 git push)해야 반영돼요. 키는 저장소에 절대 넣지 마세요.

## (권장) 사용량 카운터용 KV

대시보드 → 저장소 및 데이터베이스 → KV → 네임스페이스 만들기(이름 예: `tangbisil-rl`) → 생성된 ID를 `wrangler.toml` 맨 아래 주석을 풀고 붙여 넣은 뒤 push.

```toml
[[kv_namespaces]]
binding = "RL"
id = "생성된_ID"
```

건너뛰어도 동작하지만 한도 계산이 서버 인스턴스마다 따로라 느슨해요.

## 사용량 보호 (wrangler.toml의 [vars])

| 값 | 기본 | 뜻 |
|---|---|---|
| RL_PER_HOUR | 60 | IP 한 곳당 1시간 질문 수 |
| RL_PER_DAY | 200 | IP 한 곳당 하루 질문 수 |
| RL_GLOBAL_DAY | 2000 | 사이트 전체 하루 질문 수 |
| GEMINI_MODEL | gemini-3.1-flash-lite | 사용할 모델 |

## 실행 지역 (placement)

`[placement] region = "aws:us-east-1"` 로 Worker를 미국 동부에서 실행해요. 사용자 가까운 서버(예: 홍콩)에서 실행되면 Gemini가 지원하지 않는 지역이라 요청을 거절하기 때문이에요.

## 잘 안 될 때

- 대시보드 → 관찰 가능성 → 로그에서 `[gemini]`로 시작하는 줄을 찾으면 실패 이유(상태 코드, 오류 내용)가 보여요.
- 일시적 오류(500/502/503/504, 연결 실패)는 서버가 최대 2번 다시 시도해요. 그래도 실패하면 화면에 "AI 연결이 잠시 불안정해서…" 안내가 한 번 나오고 준비된 대사로 답해요.
- Git push 후 배포가 안 되면 대시보드 → 설정 → 빌드에 "Git 계정에서 연결이 끊어졌습니다" 안내가 있는지 확인하세요. GitHub의 Cloudflare Workers and Pages 앱 권한을 다시 연결해야 해요.

- 홈 화면에 "AI 연결이 안 돼서…"가 보이면 API 키 등록과 재배포를 확인하세요.
- 질문하면 정해진 대사만 나오고 로그에 Gemini 404가 보이면 `GEMINI_MODEL`을 AI Studio에 있는 모델 이름으로 바꾸고 push 하세요.
