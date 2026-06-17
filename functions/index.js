const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');

admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// 환경 변수로 설정: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, FROM_EMAIL
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  }
});

const CODE_TTL_SECONDS = 15 * 60; // 15분

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

app.post('/send-code', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'email required' });

    const code = generateCode();
    const now = admin.firestore.Timestamp.now();
    const expiresAt = admin.firestore.Timestamp.fromMillis(now.toMillis() + CODE_TTL_SECONDS * 1000);

    await db.collection('emailCodes').doc(email).set({
      code,
      expiresAt,
      createdAt: now
    });

    // 이메일 전송
    const mailOptions = {
      from: process.env.FROM_EMAIL || process.env.SMTP_USER,
      to: email,
      subject: '회원가입 인증 코드 안내',
      text: `회원가입 인증 코드: ${code}\n\n해당 코드는 ${Math.floor(CODE_TTL_SECONDS/60)}분간 유효합니다.`,
      html: `<p>회원가입 인증 코드: <strong>${code}</strong></p><p>해당 코드는 ${Math.floor(CODE_TTL_SECONDS/60)}분간 유효합니다.</p>`
    };

    // 전송을 시도하되, 실패 시에도 코드 저장은 유지 (클라이언트에서 재시도 가능)
    try {
      await transporter.sendMail(mailOptions);
    } catch (mailErr) {
      console.error('Mail send failed:', mailErr);
      // 실패 응답도 보낼 수 있지만, 보안상 상세 오류는 돌려주지 않음
      return res.status(500).json({ error: '메일 전송 실패' });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: '서버 오류' });
  }
});

app.post('/verify-code', async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) return res.status(400).json({ error: 'email and code required' });

    const doc = await db.collection('emailCodes').doc(email).get();
    if (!doc.exists) return res.json({ verified: false });

    const data = doc.data();
    const now = admin.firestore.Timestamp.now();
    if (data.expiresAt && data.expiresAt.toMillis() < now.toMillis()) {
      // 만료
      await db.collection('emailCodes').doc(email).delete();
      return res.json({ verified: false, reason: 'expired' });
    }

    if (data.code === String(code)) {
      // 검증 성공: 삭제 또는 상태 업데이트
      await db.collection('emailCodes').doc(email).delete();
      return res.json({ verified: true });
    }

    return res.json({ verified: false });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: '서버 오류' });
  }
});

// Cloud Function으로 노출
exports.api = functions.https.onRequest(app);
