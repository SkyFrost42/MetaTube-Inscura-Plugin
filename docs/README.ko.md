# MetaTube for Inscura

[日本語](../README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [繁體中文（台灣）](README.zh-TW.md) · **한국어**

MetaTube 1.2.0은 직접 운영하는 MetaTube 서버에서 작품 및 인물 메타데이터를 검색하고 상세 정보를 가져오는 플러그인입니다. 플러그인 ID는 `metatube`이며 `media`와 `actor` 기능을 지원합니다. 작성자와 저장소는 기존 [SkyFrost42](https://github.com/SkyFrost42/MetaTube-Inscura-Plugin)를 유지합니다.

## 설치 및 설정

Inscura의 **설정 → 플러그인 → ZIP에서 설치**에서 `metatube-v1.2.0.zip`을 선택합니다. `apiUrl`에 HTTP 또는 HTTPS를 포함한 서버 기본 URL을 입력합니다. `/v1`을 덧붙이지 마세요. 리버스 프록시의 하위 경로는 사용할 수 있습니다. 서버에서 인증을 사용하는 경우 관리자가 설정한 Bearer 토큰을 `apiToken`에 입력하고, 인증을 사용하지 않는 경우 비워 둡니다. 토큰은 Inscura 설정에만 입력하고 소스 코드나 URL에 넣지 마세요.

플러그인을 활성화하면 인증이 적용되는 읽기 전용 `/v1/db/version` 엔드포인트로 연결을 테스트합니다. 이후 스크래핑 화면에서 플러그인과 소스를 선택합니다. 연결 테스트에 성공해도 모든 상위 소스의 작동이 확인되는 것은 아닙니다. 나머지 설정은 기본값으로 시작할 수 있습니다.

| 설정 | 키 | 필수 | 기본값 | 설명 |
| --- | --- | --- | --- | --- |
| 서버 URL | `apiUrl` | 예 | 비어 있음 | http:// 또는 https://를 포함한 MetaTube 기본 URL입니다. |
| Bearer 토큰 (선택) | `apiToken` | 아니요 | 비어 있음 | 관리자에게 받은 토큰입니다. 인증이 꺼져 있으면 비워 두세요. Authorization 헤더로만 보냅니다. |
| 영상 소스 | `movieProviders` | 아니요 | `["default"]` | MetaTube 선택 시에만 사용합니다. 기본값 또는 빈 목록은 서버가 선택하며 직접 선택한 소스가 우선합니다. |
| 배우 소스 | `actorProviders` | 아니요 | `["default"]` | MetaTube 선택 시에만 사용합니다. 빈 값/default는 서버 기본값이며 직접 선택이 우선합니다. |
| 캐시 검색 결과 포함 | `fallback` | 아니요 | `true` | MetaTube에 fallback을 전달해 DB 검색 결과를 보충합니다. 플러그인 재시도가 아닙니다. |
| 상세 모드 | `detailMode` | 아니요 | `"full"` | 전체는 lazy=false, 캐시는 lazy=true를 전송합니다. |
| 이미지 URL 포함 | `includeImages` | 아니요 | `true` | 소스에서 제공하는 이미지를 유지하도록 기본적으로 켜져 있습니다. 이미지 URL을 반환하며, 메타데이터를 적용할 때 Inscura가 지원되는 이미지를 다운로드합니다. 소스의 이미지 이용 약관이 적용됩니다. |
| 이미지 URL 방식 | `imageMode` | 아니요 | `"direct"` | 직접 모드는 원본 이미지를 사용합니다. 프록시 모드는 포스터, 커버, 프로필 사진을 MetaTube에서 가져옵니다. Inscura Server는 사설 이미지 주소를 차단합니다. 갤러리는 항상 원본 URL을 사용합니다. |
| 미리보기 사진 포함 | `includePreviewImages` | 아니요 | `true` | 이미지 URL 포함을 켜야 합니다. |
| 미리보기 사진 최대 수 | `maxPreviewImages` | 아니요 | `20` | 반환할 사진 URL 수를 0~100으로 제한합니다. |
| 미리보기 동영상 URL | `previewVideoMode` | 아니요 | `"auto"` | 자동 모드는 MP4를 예고편으로 사용하고 HLS는 링크로만 보관합니다. HLS 링크에는 출처 사용자 정의 필드가 필요합니다. 끄면 둘 다 제외됩니다. |
| 배우 추가 필드 포함 | `includeActorExtendedFields` | 아니요 | `true` | 제공되는 날짜, 다른 이름, 신체 정보, 특기 및 사용자 지정 속성을 반환합니다. 없는 값은 생략합니다. |
| 출처 사용자 지정 필드 포함 | `includeCustomFields` | 아니요 | `true` | 출처 ID, 평점, 재생 시간(분), 링크를 반환합니다. 개인 평점과 파일 길이는 변경하지 않습니다. |
| 요청 제한 시간 (초) | `requestTimeout` | 아니요 | `30` | 각 요청의 제한 시간은 5~180초입니다. |

## 동작 방식

- MetaTube v1.4.1에는 FC2DB를 포함한 영상 소스 31개와 배우 소스 Gfriends가 있습니다. 직접 선택한 소스가 우선합니다. 통합 검색에서 목록이 비어 있거나 `default`를 포함하면 서버가 소스를 선택합니다.
- 검색어에서 작품 번호 한 개만 식별되면 해당 번호로 검색하고 일치하는 결과만 표시합니다. 서로 다른 번호가 여러 개이면 원래 검색어를 사용합니다. 통합 검색에서 작품 상세 정보 요청이 HTTP 500, 502, 503, 504로 실패하면 지역 제한을 제외하고 같은 소스와 ID로 한 번만 재시도합니다.
- 통합 검색은 실제 소스와 ID를 조합해 영상을 구별하며 선택 및 해제 시 MetaTube를 유지합니다. 개별 소스와 배우는 원본 ID를 사용합니다. 일부 소스에 일시적인 장애가 있어도 다른 결과를 유지합니다. 인증 실패 또는 요청 한도 초과 시 검색을 중단합니다.
- 사설망의 MetaTube에 Inscura Server를 연결할 때는 `direct`를 사용하세요. 기존에 저장한 `proxy` 값은 유지됩니다. 데스크톱에서 `proxy`를 선택하면 MetaTube가 세로 포스터를 잘라 줍니다. 갤러리는 원본 URL을 사용합니다. `includeImages`를 끄면 모든 이미지 링크를 제외합니다. 새 라이브러리에서 스틸 사진, 감독, 예고편을 가져오려면 `photos.still`, `crew`, `previewVideo`를 켜세요.
- FANZA, HEYZO, 1Pondo의 5점 만점 평점을 각각 저장하며 미리보기에는 10점 만점으로 표시합니다. 다른 소스의 양수 점수는 출처와 원본 값을 보존합니다. 재생 시간은 `runtime_minutes`에 기록합니다. 개인 평점과 원본 파일은 변경하지 않습니다.
- Gfriends는 주로 이름, 출처 페이지와 사진을 제공합니다. 번역은 Inscura가 처리합니다.

## 출처 및 검증

2026-12-13에 [MetaTube 공식 소스](https://github.com/metatube-community/metatube-sdk-go/tree/d530c1395cc2c45fa7a4a3947e1104dcc4f37777)의 경로, 인증, 모델, 이미지, FANZA 평가 척도 및 Gfriends 동작을 확인했습니다. 구현은 [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill/tree/94190ee7704e285b2ae243af6ee9d22fbc8fb983)의 MIT 참조 구현을 기반으로 합니다. 저작권 및 라이선스는 루트의 `ATTRIBUTION.md`와 `LICENSE`를 참조하세요. SDK의 Apache-2.0 라이선스가 상위 소스의 메타데이터와 이미지 사용권까지 부여하지는 않습니다. 각 소스의 이용 조건을 따라야 합니다. 공통으로 공개된 요청 한도는 확인되지 않았으며 429 응답 시 나중에 다시 시도하세요.

[검증 기록](../README.md#検証状況)에 실제 API, 별도 이미지 디코딩 및 Inscura Server 설치 결과가 있습니다. 테스트 DNS에서 예약 주소를 반환하여 Server 이미지 미리보기가 403으로 거부되었습니다. 데스크톱 및 브라우저 UI, 이미지 저장, 번역은 확인하지 않았습니다.

## 감사의 말

작품과 인물의 메타데이터 API를 제공하는 [MetaTube](https://github.com/metatube-community/metatube-sdk-go)에 감사드립니다. 이 API를 통해 직접 운영하는 서버에서 플러그인에 필요한 정보를 가져올 수 있습니다.

미디어 라이브러리와 플러그인 기능, 개발 규격을 제공하는 [Inscura](https://inscura.app)에도 감사드립니다. 참조 구현과 검증 도구는 [Inscura Scraper Skill](https://github.com/InscuraApp/inscura-scraper-skill)을 활용했습니다.

## 개발 및 업그레이드

Node.js 18.13 이상을 사용하며 npm 의존성 설치는 필요하지 않습니다. `src/client.js`, `src/index.js`와 `manifest.json`을 편집합니다. `npm run build`, `npm run validate`, `npm test`, `npm run pack`으로 빌드, 검증, 테스트 및 패키징을 수행합니다. 공식 도구와 테스트는 `vendor/inscura-scraper-skill/`에 포함되어 있으며 합성 테스트 데이터는 설치 패키지에서 제외됩니다.

1.2.0은 플러그인 ID를 유지하고 이전 리뷰 설정을 무시합니다. 리뷰를 요청하지 않으며 평점은 작품 상세 정보에서 가져옵니다. 기존 사용자 정의 필드를 이전하거나 삭제하지 않습니다. [업데이트 메모](UPGRADE.md)를 참조하세요.
