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
        body {
          margin: 0;
          height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          font-family: Arial, sans-serif;
          background-color: #f5f5f5;
        }

        .box {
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
          font-size: 18px;
          color: #555;
        }
      </style>
    </head>
    <body>
      <div class="box">
        <h1>환영합니다.</h1>
        <p>
          (스마트웹&amp;콘텐츠개발)UIUX 웹디자인&amp;웹퍼블리셔 개발자 양성과정(영상)의 서버입니다.
        </p>
      </div>
    </body>
    </html>
  `);
});

// 2. 회원가입
app.post("/api/auth/register", async function (req, res) {
  try {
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

    res.status(201).json({
      message: "회원가입 성공",
      user: result.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "이미 사용 중인 아이디입니다.",
      });
    }

    console.error(error);
    res.status(500).json({
      message: "서버 오류가 발생했습니다.",
    });
  }
});

// 3. 로그인
app.post("/api/auth/login", async function (req, res) {
  try {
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
      return res.status(401).json({
        message: "아이디 또는 비밀번호가 올바르지 않습니다.",
      });
    }

    const user = result.rows[0];

    const isValid = await bcrypt.compare(password, user.password_hash);

    if (!isValid) {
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
    console.error(error);
    res.status(500).json({
      message: "서버 오류가 발생했습니다.",
    });
  }
});

// 4. 내 정보 확인
app.get("/api/me", auth, function (req, res) {
  res.json({
    message: "내 정보 확인 성공",
    user: req.user,
  });
});

// DB 데이터 초기화 API
app.post("/api/admin/truncate-users", async function (req, res) {
  try {
    const resetKey = req.headers["x-reset-key"];
    const { confirm } = req.body;

    if (resetKey !== process.env.RESET_KEY) {
      return res.status(403).json({
        message: "초기화 권한이 없습니다.",
      });
    }

    if (confirm !== "TRUNCATE") {
      return res.status(400).json({
        message: "confirm 값으로 TRUNCATE를 보내야 합니다.",
      });
    }

    await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE;");

    res.json({
      message: "users 테이블 데이터가 초기화되었습니다.",
    });
  } catch (error) {
    console.error(error);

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
