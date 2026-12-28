const http = require("http");
const crypto = require("crypto");
const WebSocket = require("ws");

const PORT = process.env.PORT || 8080;
const TARGET_SCORE = 10;
const MAX_VOLT = 10;

const DRUG_QUESTIONS_50 = [
  { id: 1, q: "สารเสพติดประเภทใดที่ออกฤทธิ์กดประสาทส่วนกลางโดยตรง?", a: ["เฮโรอีน", "ยาบ้า", "กัญชาสังเคราะห์แบบกระตุ้น", "คาเฟอีนเข้มข้น"], c: 0, why: "เฮโรอีนกดระบบประสาทส่วนกลาง ทำให้หายใจช้าลงและเสี่ยงเสียชีวิต" },
  { id: 2, q: "สารเสพติดใดจัดเป็นกลุ่มกระตุ้นประสาท?", a: ["ยาบ้า (แอมเฟตามีน)", "มอร์ฟีน", "ฝิ่นดิบ", "ไดอะซีแพม"], c: 0, why: "ยาบ้ากระตุ้นระบบประสาทส่วนกลาง ทำให้นอนไม่หลับ ใจสั่น และระแวง" },
  { id: 3, q: "อาการถอนยา (Withdrawal) เกิดขึ้นเมื่อใด?", a: ["เมื่อหยุดใช้สารเสพติดที่ร่างกายเคยชิน", "ทันทีหลังดื่มน้ำเปล่า", "หลังออกกำลังกายเบา ๆ", "เมื่อนอนครบ 8 ชั่วโมง"], c: 0, why: "เมื่อร่างกายปรับตัวแล้ว หากหยุดกะทันหันจะเกิดอาการถอนยา" },
  { id: 4, q: "นิโคตินในบุหรี่ไฟฟ้ามีผลต่อสมองวัยรุ่นอย่างไร?", a: ["รบกวนการพัฒนาสมองและเพิ่มความเสี่ยงเสพติด", "ทำให้ความจำถาวรดีขึ้น", "ลดความเสี่ยงโรคหัวใจ", "ไม่มีผลต่อระบบประสาท"], c: 0, why: "นิโคตินกระตุ้นวงจรเสพติดและกระทบสมาธิในสมองที่กำลังพัฒนา" },
  { id: 5, q: "ข้อใดคืออันตรายของการใช้สารระเหย (ทินเนอร์/กาว)?", a: ["ทำลายเซลล์สมอง ตับ และไตอย่างถาวร", "ช่วยให้ปอดแข็งแรงขึ้น", "รักษาอาการปวดฟันได้", "เพิ่มออกซิเจนในเลือด"], c: 0, why: "สารระเหยทำลายเนื้อเยื่อประสาทและอวัยวะภายในอย่างรุนแรง" },
  { id: 6, q: "การใช้เข็มฉีดยาร่วมกันเสี่ยงต่อโรคใดมากที่สุด?", a: ["HIV และไวรัสตับอักเสบ B/C", "ไข้หวัดใหญ่ตามฤดูกาล", "โรคกระเพาะอาหาร", "ตาแดงจากฝุ่น"], c: 0, why: "เลือดที่ตกค้างในเข็มสามารถแพร่เชื้อ HIV และไวรัสตับอักเสบได้" },
  { id: 7, q: "ภาวะ 'โอเวอร์โดส' (Overdose) หมายถึงอะไร?", a: ["ได้รับสารเกินขนาดจนระบบหายใจหรือหัวใจล้มเหลว", "กินวิตามินเกิน 1 เม็ด", "ดื่มน้ำอัดลม 1 กระป๋อง", "นอนหลับนานเกินไป"], c: 0, why: "การใช้สารเกินขนาดทำให้ระบบหายใจหรือหัวใจล้มเหลวเฉียบพลัน" },
  { id: 8, q: "สารออกฤทธิ์หลักในกัญชาที่ทำให้เกิดอาการมึนเมาคืออะไร?", a: ["THC", "วิตามินซี", "แคลเซียม", "เมลาโทนิน"], c: 0, why: "THC ออกฤทธิ์ต่อจิตประสาท ทำให้รับรู้ผิดเพี้ยน" },
  { id: 9, q: "ยาอี / ยาเลิฟ จัดอยู่ในกลุ่มใดเป็นหลัก?", a: ["กระตุ้นและหลอนประสาท", "ยาปฏิชีวนะ", "ยาแก้แพ้", "ยาลดกรด"], c: 0, why: "ยาอีทำให้เคลิ้มสุขและหลอนประสาท อุณหภูมิร่างกายสูงอันตราย" },
  { id: 10, q: "พฤติกรรมใดช่วยป้องกันการติดสารเสพติดได้ดีที่สุด?", a: ["ปฏิเสธอย่างชัดเจนและหาทางออกที่ปลอดภัย", "ทดลองเสพครั้งเดียวเพื่อดูอาการ", "เก็บตัวเงียบไม่คุยกับใคร", "พึ่งพาเพื่อนให้หายาให้"], c: 0, why: "การปฏิเสธชัดเจนและมีทักษะจัดการความเครียดช่วยลดความเสี่ยงได้มาก" }
];

const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("CLEARVIEW Quiz Duel WebSocket Server Running");
});

const wss = new WebSocket.Server({ server });

function sanitizeCode(raw) {
  return String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
}

function generateCode() {
  let code = "";
  do {
    code = "EE" + Math.floor(1000 + Math.random() * 9000);
  } while (rooms.has(code));
  return code;
}

function shuffleDeck() {
  const pool = [...DRUG_QUESTIONS_50];
  while (pool.length < 50) {
    const base = DRUG_QUESTIONS_50[pool.length % DRUG_QUESTIONS_50.length];
    pool.push({ ...base, id: pool.length + 1 });
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

function send(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function removeFromRoom(ws) {
  const code = ws.roomCode;
  if (!code || !rooms.has(code)) return;
  const room = rooms.get(code);
  room.players = room.players.filter((p) => p !== ws);
  ws.roomCode = null;

  for (const peer of room.players) {
    send(peer, { type: "opponent_left", code });
  }
  if (room.players.length === 0) {
    rooms.delete(code);
  }
}

wss.on("connection", (ws) => {
  ws.id = crypto.randomUUID();
  ws.name = "PLAYER";
  ws.roomCode = null;
  ws.score = 0;
  ws.volt = MAX_VOLT;

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    if (msg.type === "hello") {
      ws.name = String(msg.name || "PLAYER").trim().toUpperCase().slice(0, 14) || "PLAYER";
      return;
    }

    if (msg.type === "create_room") {
      removeFromRoom(ws);
      const requested = sanitizeCode(msg.code || msg.roomCode);
      const code = requested && !rooms.has(requested) ? requested : generateCode();

      ws.score = 0;
      ws.volt = MAX_VOLT;
      ws.roomCode = code;

      rooms.set(code, {
        code,
        players: [ws],
        deck: shuffleDeck(),
        finished: false
      });

      send(ws, { type: "room_created", code, roomCode: code });
      return;
    }

    if (msg.type === "join_room" || msg.type === "join") {
      const code = sanitizeCode(msg.code || msg.roomCode);
      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: "join_error", message: `ไม่พบห้อง ${code}` });
        return;
      }
      if (room.players.length >= 2) {
        send(ws, { type: "join_error", message: `ห้อง ${code} เต็มแล้ว` });
        return;
      }

      removeFromRoom(ws);
      ws.score = 0;
      ws.volt = MAX_VOLT;
      ws.roomCode = code;
      room.players.push(ws);
      room.finished = false;

      const [p1, p2] = room.players;
      const publicDeck = room.deck.map(({ id, q, a, why }) => ({ id, q, a, why }));

      send(p1, { type: "matched", code, role: "HOST", opponent: { name: p2.name }, deck: publicDeck });
      send(p2, { type: "matched", code, role: "GUEST", opponent: { name: p1.name }, deck: publicDeck });
      return;
    }

    if (msg.type === "answer") {
      const room = rooms.get(ws.roomCode);
      if (!room || room.finished) return;

      const qIndex = Number(msg.qIndex);
      const choice = Number(msg.choice);
      const question = room.deck[qIndex];
      if (!question) return;

      const correct = choice === question.c;
      if (correct) {
        ws.score += 1;
      } else {
        ws.volt = Math.max(0, ws.volt - 1);
      }

      const peer = room.players.find((p) => p !== ws);

      send(ws, {
        type: "answer_result",
        qIndex,
        correct,
        correctIndex: question.c,
        why: question.why,
        score: ws.score,
        volt: ws.volt
      });

      if (peer) {
        send(peer, {
          type: "opponent_state",
          score: ws.score,
          volt: ws.volt,
          correct
        });
      }

      if (ws.score >= TARGET_SCORE) {
        room.finished = true;
        send(ws, { type: "match_end", winner: ws.name, yourScore: ws.score, rivalScore: peer ? peer.score : 0 });
        if (peer) {
          send(peer, { type: "match_end", winner: ws.name, yourScore: peer.score, rivalScore: ws.score });
        }
      }
      return;
    }

    if (msg.type === "leave_room") {
      removeFromRoom(ws);
    }
  });

  ws.on("close", () => {
    removeFromRoom(ws);
  });
});

server.listen(PORT, () => {
  console.log(`Quiz Duel Backend listening on port ${PORT}`);
});