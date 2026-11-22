# 개발 현황 · 2026-11-22
|Work|확인된 범위|다음 인계 조건|
|---|---|---|
|00|GitHub 접근 조회, 소스 조사, 문서 5종 초안|문서 브랜치 검토 및 기본 브랜치 병합 승인|
|01|시설점검_웹앱_v2.zip의 styles.css, 시설점검_v2_SQLite_연결판.zip의 config.js, 시설점검_v2_기기자동식별_준비판.zip의 index.html·app.js·server.js를 조합해 시험|운영 설치본의 코드 버전 대조, 실기기 인증·사진·인쇄 회귀 검증|
|02|GreenCare_Staff.html 단일 파일. 도면 이미지·좌표와 앱 코드 동봉. IndexedDB GreenCareStaff v1의 jobs 저장소 확인|도면 분리, 원래 출처의 기존 기록 및 사진 복원 시험|
|03|담당 범위 정의|비식별 시험 도면과 검증된 연결 자료 확보|
|04|담당 범위 정의|보고서 연동 대상과 읽기 권한 확정|
|05|담당 범위 정의|업무 범위와 개인정보 접근 기준 확정|
|06|담당 범위 정의|설비 필드와 모듈 간 참조 규격 확정|

## 저장소 개설 전 GitHub 조회
liveref 설치 연결과 반환된 저장소 11개의 조회·푸시 권한 표시를 확인했다. 비공개는 season, season2, - 이고 공개는 kapt-mcp-server, ryusol_planner, Quiz, Quiz-s, Quiz-z, park-mini, 1600, forena-as-app이다. 포털용 저장소의 명시적 지정은 확인되지 않았다. 체크아웃과 원격 변경은 수행하지 않았다. 기존 저장소의 전체 커밋 이력에 대한 개인정보 감사도 수행하지 않았다.

## 운영본과 확보본의 차이
점검 준비판은 업데이트용 구성이다. server.js는 DB와 사진 폴더가 이미 있어야 시작하며 세 테이블의 필수 열을 검사한다. DB 자체와 운영 기기 매핑은 시험에 쓰지 않았다. 시설점검 기본 ZIP의 supabase.sql은 이번 SQLite 검증에 사용하지 않았다. 조경수 기록은 HTML 파일만으로 확보되지 않는다.

## 공식 저장소 개설
비공개 저장소 liveref/facility-portal을 개설했다. WORK 00 문서 5종의 검토 브랜치는 work/00-integration/foundation이다.
