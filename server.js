const path = require("node:path"); // 載入 Node.js 路徑工具以定位靜態網頁資料夾。
const http = require("node:http"); // 載入 Node.js HTTP 伺服器以承載 Express 與 Socket.IO。
const crypto = require("node:crypto"); // 載入常數時間字串比較工具以檢查教師密碼。
const express = require("express"); // 載入 Express 建立網站伺服器。
const { Server } = require("socket.io"); // 載入 Socket.IO 建立即時多人遊戲通訊。
const PUBLIC_DIR = path.join(__dirname, "public"); // 設定 Express 提供網頁的 public 資料夾路徑。
const POSITION_LIMIT = 100; // 限制玩家座標在遊戲地圖的合理世界範圍。
const MAX_NICKNAME_LENGTH = 12; // 設定暱稱最多可使用的 Unicode 字元數。
const MIN_ROLE_ID = 0; // 設定角色編號的最小允許值。
const MAX_ROLE_ID = 99; // 設定角色編號的最大允許值。
const MAX_QUESTIONS = 6; // 設定每局遊戲的題目總數。
const MAX_FACING = Math.PI; // 設定面向角度的最大弧度範圍。
const DEFAULT_ALLOWED_ORIGINS = "https://088775-cfchen.github.io"; // 設定 GitHub Pages 預設可連線的網站來源。
function parseAllowedOrigins(value) { // 解析逗號分隔的跨網域來源清單。
  if (!value || value.trim() === "") return []; // 未設定 ALLOW_ORIGIN 時只允許同源網頁連線。
  return value.split(",").map((entry) => { // 逐一解析環境變數中的來源網址。
    const url = new URL(entry.trim()); // 驗證網址格式並擷取來源部分。
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("ALLOW_ORIGIN 僅接受 HTTP 或 HTTPS 網址"); // 拒絕非網頁通訊協定。
    return url.origin; // 僅保留網址來源並忽略路徑。
  }).filter((origin, index, origins) => origins.indexOf(origin) === index); // 移除重複來源。
} // 結束跨網域來源解析函式。
function isRecord(value) { // 確認 Socket.IO 傳入的資料是一般物件。
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false; // 拒絕空值、陣列與非物件資料。
  const prototype = Object.getPrototypeOf(value); // 取得物件原型以排除特殊物件。
  return prototype === Object.prototype || prototype === null; // 僅接受一般 JSON 物件。
} // 結束物件型別檢查函式。
function hasExactKeys(value, expectedKeys) { // 確認資料只包含指定欄位且每個欄位都存在。
  if (!isRecord(value)) return false; // 拒絕不是一般物件的資料。
  const keys = Object.keys(value); // 取得玩家送來的所有欄位名稱。
  return keys.length === expectedKeys.length && expectedKeys.every((key) => Object.prototype.hasOwnProperty.call(value, key)); // 拒絕缺少欄位或多餘欄位。
} // 結束欄位驗證函式。
function normalizeNickname(value) { // 驗證並整理玩家暱稱。
  if (typeof value !== "string") return null; // 暱稱必須是文字。
  const nickname = value.trim(); // 移除暱稱前後的空白。
  const length = Array.from(nickname).length; // 以 Unicode 字元而不是 UTF-16 編碼單位計算長度。
  if (length < 1 || length > MAX_NICKNAME_LENGTH || /[\u0000-\u001f\u007f]/u.test(nickname)) return null; // 拒絕空暱稱、過長暱稱與控制字元。
  return nickname; // 回傳驗證後的暱稱。
} // 結束暱稱驗證函式。
function isBoundedInteger(value, minimum, maximum) { // 驗證整數是否落在指定範圍內。
  return Number.isInteger(value) && value >= minimum && value <= maximum; // 拒絕非整數與超出範圍的數值。
} // 結束整數範圍檢查函式。
function isBoundedNumber(value, minimum, maximum) { // 驗證有限數值是否落在指定範圍內。
  return typeof value === "number" && Number.isFinite(value) && value >= minimum && value <= maximum; // 拒絕字串、無限值與超出範圍的數值。
} // 結束數值範圍檢查函式。
function safeEqual(left, right) { // 以常數時間比較教師密碼以減少時間差異資訊。
  const leftBuffer = Buffer.from(left, "utf8"); // 將收到的密碼轉成位元組。
  const rightBuffer = Buffer.from(right, "utf8"); // 將伺服器設定的密碼轉成位元組。
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer); // 等長時使用常數時間演算法比較。
} // 結束教師密碼安全比較函式。
function createGameServer() { // 建立 Express 網站與 Socket.IO 多人遊戲伺服器。
  const app = express(); // 建立 Express 應用程式。
  app.disable("x-powered-by"); // 隱藏 Express 版本標頭。
  app.use(express.static(PUBLIC_DIR, { fallthrough: true, index: "index.html" })); // 以 public 資料夾提供遊戲網頁與靜態檔案。
  const server = http.createServer(app); // 建立共用的 HTTP 伺服器。
  const allowedOrigins = parseAllowedOrigins(process.env.ALLOW_ORIGIN || DEFAULT_ALLOWED_ORIGINS); // 優先採用環境變數，否則允許指定的 GitHub Pages 網域。
  const socketOptions = { allowRequest: (request, callback) => { // 驗證 Socket.IO 握手來源以限制跨網域連線。
    const requestOrigin = request.headers.origin; // 取得瀏覽器傳送的來源標頭。
    if (typeof requestOrigin !== "string") { callback(null, true); return; } // 允許沒有瀏覽器來源標頭的原生用戶端。
    let origin; // 保存正規化後的來源網址。
    try { origin = new URL(requestOrigin).origin; } catch { callback(null, false); return; } // 拒絕格式錯誤的來源網址。
    const forwardedProtocol = String(request.headers["x-forwarded-proto"] || "").split(",")[0].trim(); // 讀取反向代理提供的原始通訊協定。
    const protocol = request.socket.encrypted || forwardedProtocol === "https" ? "https:" : "http:"; // 判斷目前連線使用的網頁通訊協定。
    const sameOrigin = origin === new URL(protocol + "//" + request.headers.host).origin; // 確認來源是否與伺服器相同以保留本機同源連線。
    callback(null, sameOrigin || allowedOrigins.includes(origin)); // 允許同源網頁及明確列出的 GitHub Pages 來源。
  } }; // 結束 Socket.IO 握手來源設定。
  if (allowedOrigins.length > 0) socketOptions.cors = { origin: allowedOrigins, methods: ["GET", "POST"] }; // 僅在設定 ALLOW_ORIGIN 時啟用指定的 CORS 來源。
  const io = new Server(server, socketOptions); // 建立 Socket.IO 伺服器並套用跨網域規則。
  const players = new Map(); // 在記憶體中保存目前連線玩家與遊戲進度。
  const teacherKey = process.env.TEACHER_KEY || ""; // 讀取教師重置新一局所需的密碼。
  let roundStartedAt = Date.now(); // 使用伺服器時間記錄本局開始時間。
  let completionSequence = 0; // 保存玩家完成六題的伺服器排序序號。
  let joinSequence = 0; // 保存玩家加入順序作為排行榜同分排序依據。
  function reportError(socket, code, message) { // 將輸入驗證錯誤明確回傳給送件用戶端。
    socket.emit("server:error", { code, message }); // 傳送伺服器端錯誤事件。
  } // 結束錯誤回報函式。
  function makeRank() { // 依答題成績與伺服器完成時間產生排行榜。
    return Array.from(players.values()).sort((left, right) => { // 複製玩家並依排行榜規則排序。
      if (left.correct === MAX_QUESTIONS && right.correct === MAX_QUESTIONS) return left.completionOrder - right.completionOrder; // 六題全對者依伺服器完成順序排名。
      if (left.correct !== right.correct) return right.correct - left.correct; // 其他玩家依答對題數由多至少排名。
      if (left.firstTryCorrect !== right.firstTryCorrect) return right.firstTryCorrect - left.firstTryCorrect; // 答對題數相同時依首次答對題數排名。
      return left.joinOrder - right.joinOrder; // 成績相同時依加入順序維持穩定排名。
    }).map((player, index) => ({ rank: index + 1, id: player.id, nickname: player.nickname, roleId: player.roleId, correct: player.correct, firstTryCorrect: player.firstTryCorrect, completionOrder: player.completionOrder, elapsedMs: player.elapsedMs })); // 回傳公開排行榜欄位並附上名次。
  } // 結束排行榜產生函式。
  function broadcastRank() { // 將最新排行榜廣播給全部連線玩家。
    io.emit("rank", makeRank()); // 傳送排行榜更新事件。
  } // 結束排行榜廣播函式。
  function getPublicPlayers() { // 建立可供其他玩家觀看的位置清單。
    return Array.from(players.values(), (player) => ({ id: player.id, nickname: player.nickname, roleId: player.roleId, x: player.x, z: player.z, facing: player.facing })); // 僅公開玩家識別、角色與位置資料。
  } // 結束玩家位置清單函式。
  io.on("connection", (socket) => { // 註冊每位玩家連線後的遊戲事件。
    socket.on("join", (payload) => { // 處理玩家加入事件。
      if (players.has(socket.id)) { reportError(socket, "ALREADY_JOINED", "此連線已加入遊戲。"); return; } // 拒絕同一連線重複加入。
      if (!hasExactKeys(payload, ["nickname", "roleId"])) { reportError(socket, "INVALID_JOIN", "加入資料必須包含暱稱與角色編號。"); return; } // 驗證加入事件欄位。
      const nickname = normalizeNickname(payload.nickname); // 驗證暱稱內容與字數。
      if (!nickname) { reportError(socket, "INVALID_NICKNAME", "暱稱不得空白、包含控制字元或超過 12 個字。"); return; } // 拒絕不符合規則的暱稱。
      if (!isBoundedInteger(payload.roleId, MIN_ROLE_ID, MAX_ROLE_ID)) { reportError(socket, "INVALID_ROLE_ID", "角色編號必須是 0 到 99 的整數。"); return; } // 驗證角色編號範圍。
      const player = { id: socket.id, nickname, roleId: payload.roleId, x: 0, z: 0, facing: 0, correct: 0, firstTryCorrect: 0, completionOrder: null, elapsedMs: null, joinOrder: ++joinSequence }; // 建立伺服器維護的玩家資料。
      players.set(socket.id, player); // 將玩家加入記憶體狀態。
      socket.emit("join:accepted", { id: player.id, roundStartedAt }); // 回傳玩家識別碼與伺服器本局起始時間。
      broadcastRank(); // 新玩家加入後廣播更新排行榜。
    }); // 結束玩家加入事件處理。
    socket.on("profile", (payload) => { // 處理已加入玩家更新暱稱的事件。
      const player = players.get(socket.id); // 取得目前連線對應的已加入玩家。
      if (!player) { reportError(socket, "NOT_JOINED", "請先送出 join 加入遊戲。"); return; } // 拒絕未加入玩家更新暱稱。
      if (!hasExactKeys(payload, ["nickname"])) { reportError(socket, "INVALID_PROFILE", "暱稱更新資料必須只包含 nickname 欄位。"); return; } // 驗證暱稱更新事件欄位。
      const nickname = normalizeNickname(payload.nickname); // 套用加入時相同的暱稱字數與內容檢查。
      if (!nickname) { reportError(socket, "INVALID_NICKNAME", "暱稱不得空白、包含控制字元或超過 12 個字。"); return; } // 拒絕不符合規則的暱稱。
      if (player.nickname === nickname) return; // 暱稱未改變時略過重複廣播。
      player.nickname = nickname; // 更新伺服器保存的玩家暱稱。
      socket.emit("profile:accepted", { nickname: player.nickname }); // 回覆伺服器接受的新暱稱。
      broadcastRank(); // 更新排行榜中的玩家暱稱。
      io.emit("players", getPublicPlayers()); // 立即廣播更新後的在線玩家名單。
    }); // 結束玩家暱稱更新事件處理。
    socket.on("move", (payload) => { // 處理玩家座標與面向更新事件。
      const player = players.get(socket.id); // 取得目前連線對應的已加入玩家。
      if (!player) { reportError(socket, "NOT_JOINED", "請先送出 join 加入遊戲。"); return; } // 拒絕未加入玩家傳送位置。
      if (!hasExactKeys(payload, ["x", "z", "facing"])) { reportError(socket, "INVALID_MOVE", "移動資料必須包含 x、z 與 facing。"); return; } // 驗證移動事件欄位。
      if (!isBoundedNumber(payload.x, -POSITION_LIMIT, POSITION_LIMIT) || !isBoundedNumber(payload.z, -POSITION_LIMIT, POSITION_LIMIT)) { reportError(socket, "INVALID_POSITION", "x 與 z 必須是 -100 到 100 之間的有限數值。"); return; } // 驗證玩家世界座標範圍。
      if (!isBoundedNumber(payload.facing, -MAX_FACING, MAX_FACING)) { reportError(socket, "INVALID_FACING", "facing 必須是 -π 到 π 之間的弧度。"); return; } // 驗證面向角度範圍。
      player.x = payload.x; // 更新玩家的水平世界座標。
      player.z = payload.z; // 更新玩家的深度世界座標。
      player.facing = payload.facing; // 更新玩家的面向弧度。
    }); // 結束玩家移動事件處理。
    socket.on("progress", (payload) => { // 處理玩家答題進度與首次答對題數。
      const player = players.get(socket.id); // 取得目前連線對應的已加入玩家。
      if (!player) { reportError(socket, "NOT_JOINED", "請先送出 join 加入遊戲。"); return; } // 拒絕未加入玩家更新答題進度。
      if (!hasExactKeys(payload, ["correct", "firstTryCorrect"])) { reportError(socket, "INVALID_PROGRESS", "進度資料必須包含 correct 與 firstTryCorrect。"); return; } // 驗證答題進度事件欄位。
      if (!isBoundedInteger(payload.correct, 0, MAX_QUESTIONS) || !isBoundedInteger(payload.firstTryCorrect, 0, MAX_QUESTIONS) || payload.firstTryCorrect > payload.correct) { reportError(socket, "INVALID_PROGRESS_RANGE", "題數必須是 0 到 6 的整數，首次答對數不得高於答對數。"); return; } // 驗證答對與首次答對題數的範圍。
      if (player.completionOrder !== null && (payload.correct !== player.correct || payload.firstTryCorrect !== player.firstTryCorrect)) { reportError(socket, "PROGRESS_LOCKED", "完成六題後本局成績不可修改。"); return; } // 鎖定已完成玩家的最終成績。
      if (payload.correct < player.correct || payload.firstTryCorrect < player.firstTryCorrect) { reportError(socket, "PROGRESS_CANNOT_DECREASE", "答題進度不可倒退。"); return; } // 防止排行榜成績被降低後重複提交。
      const changed = payload.correct !== player.correct || payload.firstTryCorrect !== player.firstTryCorrect; // 判斷進度是否有實際變化。
      if (!changed) return; // 無進度變化時不重複廣播排行榜。
      player.correct = payload.correct; // 更新答對題數。
      player.firstTryCorrect = payload.firstTryCorrect; // 更新第一次就答對的題數。
      if (player.correct === MAX_QUESTIONS) { const completedAt = Date.now(); player.completionOrder = ++completionSequence; player.elapsedMs = Math.max(0, completedAt - roundStartedAt); } // 六題全對時以伺服器時間記錄完成順序與用時。
      socket.emit("progress:accepted", { correct: player.correct, firstTryCorrect: player.firstTryCorrect, completionOrder: player.completionOrder, elapsedMs: player.elapsedMs }); // 回覆伺服器接受的答題成績與完成資料。
      broadcastRank(); // 玩家答題進度改變時即時廣播排行榜。
    }); // 結束玩家答題進度事件處理。
    socket.on("reset", (payload) => { // 處理老師以密碼重置新一局的要求。
      if (teacherKey.length === 0) { reportError(socket, "RESET_DISABLED", "伺服器尚未設定 TEACHER_KEY，重置功能已停用。"); return; } // 未設定教師密碼時安全停用重置功能。
      if (!hasExactKeys(payload, ["password"]) || typeof payload.password !== "string" || Array.from(payload.password).length > 1024) { reportError(socket, "INVALID_RESET", "重置資料必須包含有效的 password 字串。"); return; } // 驗證重置事件欄位與密碼長度。
      if (!safeEqual(payload.password, teacherKey)) { reportError(socket, "RESET_UNAUTHORIZED", "教師密碼錯誤，無法重置本局。"); return; } // 以常數時間比較結果拒絕錯誤密碼。
      roundStartedAt = Date.now(); // 以伺服器時間開始新一局。
      completionSequence = 0; // 清除新一局的完成順序計數。
      players.forEach((player) => { player.correct = 0; player.firstTryCorrect = 0; player.completionOrder = null; player.elapsedMs = null; }); // 清除所有在線玩家的答題成績但保留連線與位置。
      io.emit("round:reset", { roundStartedAt }); // 通知所有玩家新一局已開始。
      broadcastRank(); // 廣播清空後的新一局排行榜。
    }); // 結束教師重置事件處理。
    socket.on("disconnect", () => { // 清理離線玩家並更新排行榜。
      if (players.delete(socket.id)) broadcastRank(); // 只在玩家已加入時刪除資料並廣播新排名。
    }); // 結束玩家離線事件處理。
  }); // 結束 Socket.IO 連線事件註冊。
  const positionTimer = setInterval(() => { io.emit("players", getPublicPlayers()); }, 100); // 每 0.1 秒廣播所有在線玩家的位置。
  positionTimer.unref(); // 避免單獨的廣播計時器阻止 Node.js 正常結束。
  return { app, server, io, close: () => new Promise((resolve) => { clearInterval(positionTimer); io.close(() => resolve()); }) }; // 回傳伺服器控制介面並提供清理方法。
} // 結束遊戲伺服器建立函式。
function startServer() { // 依環境變數 PORT 啟動多人遊戲伺服器。
  const port = process.env.PORT === undefined || process.env.PORT === "" ? 3000 : Number(process.env.PORT); // 使用 PORT 環境變數或預設埠號 3000。
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError("PORT 必須是 1 到 65535 的整數"); // 拒絕無效的伺服器埠號。
  const game = createGameServer(); // 建立 Express 與 Socket.IO 伺服器。
  game.server.on("error", (error) => { console.error("伺服器啟動錯誤：", error); process.exitCode = 1; }); // 明確記錄埠號占用或其他啟動錯誤。
  game.server.listen(port, () => { console.log("多人遊戲伺服器已啟動，埠號：" + port); if (!process.env.TEACHER_KEY) console.warn("未設定 TEACHER_KEY，教師重置功能將停用。"); }); // 開始監聽並提示必要的教師密碼設定。
  return game; // 回傳伺服器控制介面。
} // 結束伺服器啟動函式。
if (require.main === module) { // 只有直接執行此檔案時才啟動網路伺服器。
  const game = startServer(); // 啟動多人遊戲服務。
  const shutdown = () => { game.close().then(() => process.exit(0), (error) => { console.error("伺服器關閉錯誤：", error); process.exitCode = 1; }); }; // 定義可清理 Socket.IO 與廣播計時器的關閉程序。
  process.once("SIGINT", shutdown); // 處理終端機中斷訊號並安全關閉服務。
  process.once("SIGTERM", shutdown); // 處理作業系統終止訊號並安全關閉服務。
} // 結束直接執行入口判斷。
module.exports = { createGameServer, startServer }; // 匯出建立與啟動函式供測試或其他程式使用。
