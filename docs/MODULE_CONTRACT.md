# WORK 01~06 모듈 연결 규격 · 초안 0.1
## 소유 범위 및 연결 제안
| Work | 업무 | 소유 디렉터리(신규 작업 기준) | 직원 진입 주소 | 기능 브랜치 접두어 |
|---|---|---|---|---|
|01|층별 시설점검|modules/inspection|/ (기존)|work/01-inspection|
|02|조경수 유지관리|modules/landscape|/modules/landscape/|work/02-landscape|
|03|3D 설비지도|modules/map3d|/modules/map3d/|work/03-map3d|
|04|문서·보고서|modules/reports|/modules/reports/|work/04-reports|
|05|예약·민원|modules/requests|/modules/requests/|work/05-requests|
|06|설비대장|modules/assets|/modules/assets/|work/06-assets|

## WORK 00에 제출할 인터페이스
모듈마다 module.json에 id, label, entry, contractVersion, permissions를 선언한다. 예시는 {"id":"landscape","label":"조경수 유지관리","entry":"/modules/landscape/","contractVersion":1,"permissions":["landscape.read","landscape.write"]} 이다. 선언은 필요한 권한 목록이며 권한 부여가 아니다. WORK 00이 중복 ID·경로, 허용되지 않은 진입 주소 및 버전을 확인한 후 등록한다. 사용자 화면에는 label만 사용한다.

신규 API 경로는 /api/v1/<id>/ 아래에 둔다. 각 담당 Work는 메서드·경로·요청 필드·응답 예·필요 권한·저장소·실패 시 상태를 PR에 명시한다. 조회와 파일 다운로드에는 read, 생성·수정에는 write를 서버에서 검사하고 자원 범위도 확인한다. 입력 오류는 400, 권한 거부는 403, 없는 자원은 404, 충돌은 409로 처리한다. 직원에게는 한국어 오류와 가능한 조치만 알린다. 목록·사진·도면 파일도 같은 경계를 따른다. 기존 점검 API의 경로·본문·응답은 기존 호출 규격을 따른다.

서버는 연결된 기기에서 직원 정보를 결정한다. 공용 사무실 PC의 직원 선택은 작업자 기록용이다. 클라이언트의 이름·역할 값으로 권한을 높일 수 없어야 한다. 새 모듈은 기존 HTTP 리스너를 재사용한다. 인증 판정, 공통 메뉴, 보고서 공통 인터페이스 변경은 WORK 00에 제안한다.

## 개발·인수 기준
- 스타일과 브라우저 저장 키를 모듈 범위에 둔다. 기존 저장 키 변경 시 마이그레이션 및 복구 검증을 제출한다.
- DB 변경은 대상 파일, 이전·새 버전, 트랜잭션 범위, 실패·재시도 결과를 제시한다. 사진과 DB가 따로 기록되는 경우 중간 실패 후 복구 경로를 시험한다.
- 직원 핵심 흐름을 좁은 화면과 사무실 PC에서 확인한다. 권한이 없는 API 직접 요청, 목록/첨부 접근도 시험한다. 운영 화면에 내부 ID, 로그, 진단 기능을 노출하지 않는다.
- WORK 03은 설비 연결·밸브·접근 경로별 도면 출처와 현장 확인 상태를 관리한다. 미검증 연결은 조작 안내에서 제외한다.
- 각 PR에 변경 파일, 시험 데이터, 실행한 테스트·결과, 미검증 사항, 기존 화면·저장·권한 영향, 되돌리는 방법을 포함한다.
