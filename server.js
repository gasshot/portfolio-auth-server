const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

// JSON 요청 허용
app.use(express.json());

// 외부 프론트 요청 허용
app.use(cors());

// 요청 기록 미들웨어
app.use(function (req, res, next) {
  const startTime = Date.now();

  res.on("finish", function () {
    const duration = Date.now() - startTime;

    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`,
    );
  });

  next();
});

// DB 연결
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
});

// DB 테이블 자동 생성
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  console.log("users 테이블 준비 완료");
}

// 로그인 확인 함수
function auth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      message: "로그인이 필요합니다.",
    });
  }

  const token = authHeader.replace("Bearer ", "");

  try {
    const user = jwt.verify(token, JWT_SECRET);
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "토큰이 올바르지 않습니다.",
    });
  }
}

// 1. 서버 기본 페이지
app.get("/", function (req, res) {
  res.send(`
    <!DOCTYPE html>
    <html lang="ko">
    <head>
      <meta charset="UTF-8" />
      <title>서버 안내</title>
      <style>
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          min-height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          font-family: Arial, sans-serif;
          background-color: #f5f5f5;
        }

        .box {
          width: 420px;
          padding: 40px;
          background-color: white;
          border-radius: 12px;
          text-align: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
        }

        h1 {
          margin-bottom: 16px;
          color: #333;
        }

        p {
          font-size: 16px;
          color: #555;
          line-height: 1.6;
        }

        .admin-area {
          margin-top: 32px;
          padding-top: 24px;
          border-top: 1px solid #ddd;
        }

        input {
          width: 100%;
          padding: 12px;
          margin-top: 8px;
          margin-bottom: 12px;
          border: 1px solid #ccc;
          border-radius: 8px;
          font-size: 14px;
        }

        button {
          width: 100%;
          padding: 12px;
          border: none;
          border-radius: 8px;
          background-color: #d93025;
          color: white;
          font-size: 15px;
          cursor: pointer;
        }

        button:hover {
          background-color: #b3261e;
        }

        #result {
          margin-top: 16px;
          padding: 12px;
          min-height: 44px;
          background-color: #f7f7f7;
          border-radius: 8px;
          color: #333;
          font-size: 14px;
          text-align: left;
          white-space: pre-wrap;
        }

        .warning {
          font-size: 13px;
          color: #777;
        }
      </style>
    </head>
    <body>
      <div class="box">
        <h1>환영합니다.</h1>

        <p>
          (스마트웹&amp;콘텐츠개발)UIUX 웹디자인&amp;웹퍼블리셔 개발자 양성과정(영상)의 서버입니다.
        </p>

        <div class="admin-area">
          <h2>DB 초기화</h2>

          <p class="warning">
            users 테이블의 모든 회원 데이터가 삭제됩니다.<br />
            수업 테스트용으로만 사용하십시오.
          </p>

          <input
            id="resetKey"
            type="password"
            placeholder="RESET_KEY를 입력하세요"
          />

          <button id="resetBtn">DB 초기화 실행</button>

          <div id="result">초기화 결과가 여기에 표시됩니다.</div>
        </div>
      </div>

      <script>
        const resetBtn = document.getElementById("resetBtn");
        const resetKeyInput = document.getElementById("resetKey");
        const resultBox = document.getElementById("result");

        resetBtn.addEventListener("click", async function () {
          const resetKey = resetKeyInput.value;

          if (!resetKey) {
            resultBox.textContent = "RESET_KEY를 입력하세요.";
            return;
          }

          const isConfirmed = confirm(
            "정말 DB를 초기화하시겠습니까? users 테이블의 모든 데이터가 삭제됩니다."
          );

          if (!isConfirmed) {
            resultBox.textContent = "초기화를 취소했습니다.";
            return;
          }

          try {
            resultBox.textContent = "DB 초기화 요청 중입니다...";

            const response = await fetch("/api/admin/truncate-users", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-reset-key": resetKey,
              },
              body: JSON.stringify({
                confirm: "TRUNCATE",
              }),
            });

            const data = await response.json();

            resultBox.textContent =
              "상태 코드: " + response.status + "\\n" +
              "메시지: " + data.message;
          } catch (error) {
            resultBox.textContent = "요청 중 오류가 발생했습니다.";
          }
        });
      </script>
    </body>
    </html>
  `);
});

// 2. 회원가입
app.post("/api/auth/register", async function (req, res) {
  try {
    console.log("[회원가입 요청]", req.body.username);

    const { username, password, name } = req.body;

    if (!username || !password || !name) {
      return res.status(400).json({
        message: "아이디, 비밀번호, 이름을 모두 입력하세요.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `
      INSERT INTO users (username, password_hash, name)
      VALUES ($1, $2, $3)
      RETURNING id, username, name, created_at
      `,
      [username, passwordHash, name],
    );

    console.log("[회원가입 성공]", result.rows[0].username);

    res.status(201).json({
      message: "회원가입 성공",
      user: result.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      console.log("[회원가입 실패] 이미 사용 중인 아이디");

      return res.status(409).json({
        message: "이미 사용 중인 아이디입니다.",
      });
    }

    console.error("[회원가입 오류]", error);

    res.status(500).json({
      message: "서버 오류가 발생했습니다.",
    });
  }
});

// 3. 로그인
app.post("/api/auth/login", async function (req, res) {
  try {
    console.log("[로그인 요청]", req.body.username);

    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        message: "아이디와 비밀번호를 입력하세요.",
      });
    }

    const result = await pool.query(
      `
      SELECT id, username, password_hash, name
      FROM users
      WHERE username = $1
      `,
      [username],
    );

    if (result.rows.length === 0) {
      console.log("[로그인 실패] 존재하지 않는 아이디:", username);

      return res.status(401).json({
        message: "아이디 또는 비밀번호가 올바르지 않습니다.",
      });
    }

    const user = result.rows[0];

    const isValid = await bcrypt.compare(password, user.password_hash);

    if (!isValid) {
      console.log("[로그인 실패] 비밀번호 불일치:", username);

      return res.status(401).json({
        message: "아이디 또는 비밀번호가 올바르지 않습니다.",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        name: user.name,
      },
      JWT_SECRET,
      {
        expiresIn: "2h",
      },
    );

    console.log("[로그인 성공]", user.username);

    res.json({
      message: "로그인 성공",
      token: token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
      },
    });
  } catch (error) {
    console.error("[로그인 오류]", error);

    res.status(500).json({
      message: "서버 오류가 발생했습니다.",
    });
  }
});

// 4. 내 정보 확인
app.get("/api/me", auth, function (req, res) {
  console.log("[내 정보 확인]", req.user.username);

  res.json({
    message: "내 정보 확인 성공",
    user: req.user,
  });
});

// 5. DB 데이터 초기화 API
app.post("/api/admin/truncate-users", async function (req, res) {
  try {
    console.log("[DB 초기화 요청]");

    const resetKey = req.headers["x-reset-key"];
    const { confirm } = req.body;

    if (resetKey !== process.env.RESET_KEY) {
      console.log("[DB 초기화 실패] RESET_KEY 불일치");

      return res.status(403).json({
        message: "초기화 권한이 없습니다.",
      });
    }

    if (confirm !== "TRUNCATE") {
      console.log("[DB 초기화 실패] confirm 값 불일치");

      return res.status(400).json({
        message: "confirm 값으로 TRUNCATE를 보내야 합니다.",
      });
    }

    await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE;");

    console.log("[DB 초기화 성공] users 테이블 데이터 삭제 완료");

    res.json({
      message: "users 테이블 데이터가 초기화되었습니다.",
    });
  } catch (error) {
    console.error("[DB 초기화 오류]", error);

    res.status(500).json({
      message: "DB 초기화 중 오류가 발생했습니다.",
    });
  }
});

// 서버 실행
initDB()
  .then(function () {
    app.listen(PORT, function () {
      console.log("서버 실행 중: " + PORT);
    });
  })
  .catch(function (error) {
    console.error("DB 연결 또는 테이블 생성 실패");
    console.error(error);
  });