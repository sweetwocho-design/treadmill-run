# Supabase 준비하기 (사용자가 직접)

같이 달리기의 **A4 단계부터** 필요해요. A1~A3는 계정 없이 만들 수 있으니 천천히 해도 돼요.
대시보드 메뉴 이름은 바뀔 수 있어서, 비슷한 이름을 찾으면 돼요.

## 1. 계정 확인 / 만들기
- https://supabase.com 에 들어가 로그인. 계정이 없으면 GitHub 계정으로 가입하면 편해요.
- 무료(Free) 플랜으로 충분해요. 카드 등록은 하지 않아도 돼요.

## 2. 프로젝트 만들기
- "New project" → 이름: `treadmill-run` 같은 것
- 지역(Region): **서울(Northeast Asia)** — 가까울수록 친구 움직임이 덜 늦어요
- 데이터베이스 비밀번호: 아무거나 길게 만들고 따로 보관(앱에는 안 씀)

## 3. 익명 로그인 켜기
- Authentication → Sign In / Providers(또는 Settings) → **"Allow anonymous sign-ins"** 켜기

## 4. 저에게 알려 줄 것 (2개)
- **Project URL** (예: `https://abcd1234.supabase.co`)
- **Publishable 키** (`sb_publishable_...`로 시작, 옛 화면에선 `anon` `public` 키)
  - 위치: Project Settings → API Keys

> ⚠️ **secret 키(`sb_secret_...` 또는 `service_role`)는 절대 알려 주지 마세요.** 그건 모든 권한을 가진 열쇠라 앱에 들어가면 안 돼요. Publishable 키는 원래 공개용이라 괜찮아요.

## 알아 둘 것
- 무료 프로젝트는 **일주일쯤 안 쓰면 잠겨요.** 그러면 대시보드에서 "Restore"를 누르면 다시 켜져요.
