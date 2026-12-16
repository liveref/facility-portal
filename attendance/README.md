# FORENA ATTENDANCE 1.0
NFC URL 기반 출퇴근 기록 MVP. Node.js 24.x, 내장 HTTP, node:sqlite, Vanilla JS.

## 직원 초기값
1 관리소장, 2 미화원 1, 3 미화원 2, 4 기전직원 1, 5 기전직원 2, 6 경비원 1, 7 경비원 2.
기전/경비는 격일 교대입니다. anchor_date는 기전직원 1과 경비원 1의 첫 근무일로, 현장 교대표와 대조 후 관리자 화면에서 변경하세요.

## 실행 (PowerShell, attendance 폴더에서)
$env:PORT="3001"
$env:BASE_PATH="/attendance"
$env:DB_PATH="C:\FacilityInspection\data\attendance.db"
$env:ADMIN_PASSWORD="12자_이상의_별도_관리자_비밀번호"
$env:SECURE_COOKIE="true"
node .\server.js

HTTPS 리버스 프록시 또는 기존 서버 라우팅에서 /attendance/*를 3001 포트로 전달하고, NFC 태그에는 최종 HTTPS URL의 /attendance/ 주소를 기록합니다. 기본 관리자 비밀번호와 직원 PIN은 없습니다. 관리자 로그인 후 직원별 PIN을 등록하세요.

## MVP 제한 및 주의
NFC 태그는 URL을 여는 용도이며 실제 태그 접촉 자체를 암호학적으로 증명하지 않습니다. 현재 MVP에는 PDF, 수정/삭제 UI, 월간 집계, 자동 백업, 근로시간/임금 계산, 일근자의 요일별 휴무표가 없습니다. 화면 상태는 단순 출근 기록 기준이며, 실제 배포 전 교대 기준일·동시 기록·시간대·보안·백업 복구 검증이 필요합니다. DB는 별도 경로로 백업하고 WAL 사용 중에는 앱 중지 또는 SQLite 온라인 백업을 이용하세요.