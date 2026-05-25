Portfolio Auth Server
Node.js와 PostgreSQL을 이용한 수업용 인증 서버입니다.
이 서버는 학생들이 직접 백엔드를 배포하지 않고, 프론트엔드에서 서버 API를 호출하는 연습을 하기 위한 목적으로 사용합니다.
서버 기본 페이지에는 다음 문구가 출력됩니다.

Render 서버
https://portfolio-auth-server.onrender.com


> 환영합니다.  
> (스마트웹&콘텐츠개발)UIUX 웹디자인&웹퍼블리셔 개발자 양성과정(영상)의 서버입니다.
---
1. 사용 기술
구분	기술
서버	Node.js
서버 프레임워크	Express
DB	PostgreSQL
비밀번호 암호화	bcrypt
로그인 토큰	JSON Web Token
배포	Render
버전 관리	GitHub
---
2. 프로젝트 구조
```text
portfolio-auth-server/
├─ server.js
├─ package.json
├─ package-lock.json
├─ .env
├─ .gitignore
└─ node_modules/
```
각 파일의 역할은 다음과 같습니다.
파일 / 폴더	설명
`server.js`	서버 코드가 들어 있는 메인 파일입니다.
`package.json`	프로젝트 정보와 실행 명령어가 들어 있습니다.
`package-lock.json`	설치된 패키지 버전 정보가 기록됩니다.
`.env`	DB 주소, JWT 비밀키 같은 설정값을 저장합니다.
`.gitignore`	GitHub에 올리지 않을 파일을 지정합니다.
`node_modules/`	설치된 라이브러리 폴더입니다.
`.env`와 `node_modules/`는 GitHub에 올리지 않습니다.
---
3. 제공 API 목록
번호	Method	URL	설명
1	GET	`/`	서버 기본 페이지 확인
2	POST	`/api/auth/register`	회원가입
3	POST	`/api/auth/login`	로그인
4	GET	`/api/me`	내 정보 확인
5	POST	`/api/admin/truncate-users`	관리자용 users 테이블 초기화
`/api/admin/truncate-users`는 관리자 전용 API입니다.  
학생 프론트엔드 코드에 `RESET_KEY`를 절대 넣지 않습니다.
---
4. 설치 방법
프로젝트 폴더에서 아래 명령어를 실행합니다.
```bash
npm install
```
이 명령어는 `package.json`에 적힌 서버 실행에 필요한 라이브러리를 설치합니다.
---
5. 환경변수 설정
프로젝트 루트에 `.env` 파일을 만듭니다.
로컬 PC에서 Render PostgreSQL에 접속해 테스트할 경우에는 External Database URL을 사용합니다.
```env
PORT=3000
DATABASE_URL=Render_PostgreSQL_External_Database_URL
JWT_SECRET=my-class-auth-secret-2026
DB_SSL=true
RESET_KEY=my-db-reset-secret-2026
```
Render에 배포된 서버에서 Render PostgreSQL에 접속할 경우에는 Render의 Environment Variables에 아래 값을 등록합니다.
```env
DATABASE_URL=Render_PostgreSQL_Internal_Database_URL
JWT_SECRET=my-class-auth-secret-2026
DB_SSL=false
RESET_KEY=my-db-reset-secret-2026
```
Render에서는 `PORT`를 직접 등록하지 않아도 됩니다.  
Render가 서버 실행 시 포트 값을 자동으로 제공합니다.
---
6. 실행 방법
로컬에서 서버를 실행합니다.
```bash
npm start
```
정상 실행되면 터미널에 다음과 같이 출력됩니다.
```text
users 테이블 준비 완료
서버 실행 중: 3000
```
브라우저에서 아래 주소로 접속합니다.
```text
http://localhost:3000
```
서버 안내 페이지가 보이면 정상입니다.
---
7. DB 테이블
서버가 실행될 때 `users` 테이블이 없으면 자동으로 생성합니다.
```sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```
비밀번호는 원문 그대로 저장하지 않습니다.  
`bcrypt`를 이용해 암호화한 뒤 `password_hash` 컬럼에 저장합니다.
---
8. API 사용 방법
8-1. 서버 기본 페이지
```http
GET /
```
브라우저에서 서버 주소로 접속하면 안내 페이지가 출력됩니다.
로컬 주소:
```text
http://localhost:3000
```
---
8-2. 회원가입
```http
POST /api/auth/register
```
요청 데이터:
```json
{
  "username": "student01",
  "password": "1234",
  "name": "홍길동"
}
```
PowerShell 테스트:
```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/api/auth/register" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"username":"student01","password":"1234","name":"홍길동"}'
```
성공 응답 예시:
```json
{
  "message": "회원가입 성공",
  "user": {
    "id": 1,
    "username": "student01",
    "name": "홍길동",
    "created_at": "2026-05-25T00:00:00.000Z"
  }
}
```
---
8-3. 로그인
```http
POST /api/auth/login
```
요청 데이터:
```json
{
  "username": "student01",
  "password": "1234"
}
```
PowerShell 테스트:
```powershell
$login = Invoke-RestMethod `
  -Uri "http://localhost:3000/api/auth/login" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"username":"student01","password":"1234"}'

$login
```
성공 응답 예시:
```json
{
  "message": "로그인 성공",
  "token": "JWT_TOKEN_VALUE",
  "user": {
    "id": 1,
    "username": "student01",
    "name": "홍길동"
  }
}
```
---
8-4. 내 정보 확인
```http
GET /api/me
```
로그인 후 받은 토큰을 요청 헤더에 넣어야 합니다.
```text
Authorization: Bearer JWT_TOKEN_VALUE
```
PowerShell 테스트:
```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/api/me" `
  -Method GET `
  -Headers @{ Authorization = "Bearer " + $login.token }
```
성공 응답 예시:
```json
{
  "message": "내 정보 확인 성공",
  "user": {
    "id": 1,
    "username": "student01",
    "name": "홍길동"
  }
}
```
---
8-5. 관리자용 users 테이블 초기화
```http
POST /api/admin/truncate-users
```
이 API는 `users` 테이블을 삭제하지 않습니다.  
테이블 구조는 유지하고, 안의 데이터만 모두 비웁니다.  
또한 `id` 자동 증가 번호를 다시 1부터 시작하게 합니다.
실행 SQL:
```sql
TRUNCATE TABLE users RESTART IDENTITY CASCADE;
```
PowerShell 테스트:
```powershell
Invoke-RestMethod `
  -Uri "http://localhost:3000/api/admin/truncate-users" `
  -Method POST `
  -ContentType "application/json" `
  -Headers @{ "x-reset-key" = "my-db-reset-secret-2026" } `
  -Body '{"confirm":"TRUNCATE"}'
```
성공 응답 예시:
```json
{
  "message": "users 테이블 데이터가 초기화되었습니다."
}
```
주의할 점:
```text
RESET_KEY는 학생 프론트엔드 코드에 넣으면 안 됩니다.
관리자가 Postman, Thunder Client, PowerShell 같은 도구에서만 사용합니다.
```
---
9. GitHub 업로드
```bash
git init
git add .
git commit -m "Create auth server"
git branch -M main
git remote add origin GitHub_저장소_주소
git push -u origin main
```
`.gitignore`에는 아래 내용이 있어야 합니다.
```text
node_modules
.env
```
---
10. Render 배포 순서
1단계. Render PostgreSQL 생성
Render Dashboard에서 PostgreSQL DB를 생성합니다.
```text
New
→ Postgres
→ Database 생성
```
DB 이름 예시:
```text
portfolio_auth
```
User 예시:
```text
portfolio_auth_user
```
---
2단계. Render Web Service 생성
Render Dashboard에서 Web Service를 생성합니다.
```text
New
→ Web Service
→ GitHub 저장소 연결
```
설정값은 다음과 같습니다.
항목	값
Build Command	`npm install`
Start Command	`npm start`
---
3단계. Environment Variables 등록
Render Web Service의 Environment 메뉴에서 아래 값을 등록합니다.
```env
DATABASE_URL=Render_PostgreSQL_Internal_Database_URL
JWT_SECRET=my-class-auth-secret-2026
DB_SSL=false
RESET_KEY=my-db-reset-secret-2026
```
---
11. 배포 후 확인 주소
Render 배포 후 생성된 주소가 아래와 같다고 가정합니다.
```text
https://portfolio-auth-server.onrender.com
```
확인할 API는 다음과 같습니다.
```text
GET  https://portfolio-auth-server.onrender.com/

POST https://portfolio-auth-server.onrender.com/api/auth/register

POST https://portfolio-auth-server.onrender.com/api/auth/login

GET  https://portfolio-auth-server.onrender.com/api/me

POST https://portfolio-auth-server.onrender.com/api/admin/truncate-users
```
---
12. 학생 프론트엔드에서 사용할 핵심 흐름
학생들은 서버를 직접 만들지 않습니다.  
학생들은 프론트엔드에서 이 서버 API를 호출합니다.
흐름은 다음과 같습니다.
```text
1. 회원가입 폼에서 아이디, 비밀번호, 이름 입력
2. jQuery AJAX로 /api/auth/register 요청
3. 로그인 폼에서 아이디, 비밀번호 입력
4. jQuery AJAX로 /api/auth/login 요청
5. 로그인 성공 시 token을 localStorage에 저장
6. /api/me 요청 시 Authorization 헤더에 token을 넣어 내 정보 확인
```
---
13. 주의사항
`.env` 파일은 GitHub에 올리지 않습니다.
`DATABASE_URL`, `JWT_SECRET`, `RESET_KEY`는 외부에 공개하지 않습니다.
`RESET_KEY`는 학생 코드에 절대 넣지 않습니다.
Render에 배포할 때는 Environment Variables에 설정값을 직접 등록합니다.
로컬 테스트는 External Database URL을 사용합니다.
Render 배포 서버는 Internal Database URL을 사용합니다.
