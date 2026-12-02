const SERVER_URL = 'https://cfchen58.synology.me:3443'; // 指定 Synology 上的多人遊戲伺服器網址。
new p5((p) => { // 以 p5.js 實例模式建立場景的主程式。
  let sceneWorld; // 保存 Three.js 場景控制器。
  let viewSize = 1; // 保存目前的攝影機縮放倍率。
  p.setup = () => { // 初始化 p5 畫布與遊戲場景。
    p.pixelDensity(1); // 固定繪圖像素密度以保持標籤座標一致。
    const overlayCanvas = p.createCanvas(p.windowWidth, p.windowHeight); // 建立繪製集章標籤的透明畫布。
    overlayCanvas.addClass("p5-overlay"); // 將 p5 畫布設為覆蓋場景的介面圖層。
    overlayCanvas.elt.setAttribute("aria-hidden", "true"); // 將純視覺繪圖層標示為輔助工具隱藏內容。
    sceneWorld = new SceneWorld(document.body); // 建立 Three.js 世界並掛載場景畫布。
    sceneWorld.resize(p.windowWidth, p.windowHeight); // 依照視窗尺寸設定攝影機與畫布。
    sceneWorld.setZoomHandler((delta) => { viewSize = p.constrain(viewSize + delta * 0.001, 0.62, 1.8); }); // 讓滑鼠滾輪持續控制攝影機縮放。
    const onlineCount = document.getElementById("online-count"); // 取得顯示在線人數的網頁元素。
    const onlineList = document.getElementById("online-list"); // 取得顯示玩家暱稱的清單元素。
    const renderOnlinePlayers = (players) => { // 將伺服器廣播的在線玩家更新至名單。
      if (!Array.isArray(players)) { console.error("多人模組傳回的玩家名單格式錯誤。"); return; } // 拒絕非陣列的玩家名單資料。
      onlineCount.textContent = players.length + " 位"; // 顯示目前連線玩家總數。
      onlineList.replaceChildren(); // 清除上一份玩家名單。
      if (players.length === 0) { const emptyItem = document.createElement("li"); emptyItem.className = "online-empty"; emptyItem.textContent = "目前沒有玩家在線"; onlineList.appendChild(emptyItem); return; } // 沒有在線玩家時顯示提示文字。
      players.forEach((player) => { const item = document.createElement("li"); item.textContent = player.name + (player.me ? "（你）" : ""); onlineList.appendChild(item); }); // 以純文字安全顯示玩家暱稱並標示自己。
    }; // 結束在線玩家名單更新函式。
    if (typeof MP === "undefined") { onlineCount.textContent = "多人模組載入失敗"; console.error("找不到 MP 多人連線模組，請確認伺服器的 mp.js 可正常載入。"); return; } // 模組缺失時保留單機場景並明確顯示錯誤。
    MP.on("status", (state, text) => { // 接收多人連線狀態並更新在線面板。
      const stateText = text || ({ connecting: "連線中…", online: "載入玩家名單…", offline: "已離線", error: "連線失敗" }[state] || "連線狀態未知"); // 將連線狀態轉成使用者可讀文字。
      if (state !== "online") { renderOnlinePlayers([]); sceneWorld.updateRemotePlayers([]); } // 離線或連線失敗時清除過期名單與遠端角色。
      onlineCount.textContent = stateText; // 顯示多人模組提供的連線狀態文字。
      if (state === "error") console.error("多人遊戲伺服器連線錯誤：", text); // 明確記錄多人模組回報的連線錯誤。
    }); // 結束連線狀態事件處理。
    MP.on("players", (players) => { renderOnlinePlayers(players); sceneWorld.updateRemotePlayers(players); }); // 同步更新在線名單與其他玩家的場景位置。
    MP.on("welcome", (info) => { const nickname = document.getElementById("player-name").value.trim() || "小旅人"; if (info.name !== nickname) MP.rename(nickname); }); // 加入成功後同步連線期間變更的暱稱。
    MP.connect(SERVER_URL, { name: document.getElementById("player-name").value.trim() || "小旅人", look: 0 }); // 使用老師提供的多人模組連線並加入預設角色。
    document.getElementById("player-name").addEventListener("change", () => { if (MP.joined) MP.rename(document.getElementById("player-name").value.trim() || "小旅人"); }); // 暱稱編輯完成時使用多人模組更新名稱。
  }; // 結束 p5 初始化函式。
  p.draw = () => { // 以 p5.js 作為每個影格的主更新迴圈。
    p.clear(); // 清空透明標籤圖層而不覆蓋 Three.js 場景。
    if (!sceneWorld) return; // 等待 Three.js 場景初始化完成。
    const deltaSeconds = Math.min(p.deltaTime / 1000, 0.05); // 限制單影格時間避免切回視窗時角色瞬移。
    const editingText = document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName); // 判斷玩家是否正在文字欄位輸入。
    const movement = { forward: 0, right: 0 }; // 建立本影格的方向鍵輸入資料。
    if (!editingText) { // 文字欄位聚焦時保留方向鍵的文字編輯功能。
      movement.forward = Number(p.keyIsDown(p.UP_ARROW)) - Number(p.keyIsDown(p.DOWN_ARROW)); // 取得上、下方向鍵的移動輸入。
      movement.right = Number(p.keyIsDown(p.RIGHT_ARROW)) - Number(p.keyIsDown(p.LEFT_ARROW)); // 取得右、左方向鍵的移動輸入。
    } // 結束文字輸入狀態判斷。
    sceneWorld.update(deltaSeconds, movement); // 更新路人、玩家移動、碰撞與集章狀態。
    if (typeof MP !== "undefined" && MP.joined) { const playerState = sceneWorld.getNetworkState(); MP.move(playerState.x, playerState.z, playerState.r); } // 每個主迴圈影格回報自己的位置與面向。
    sceneWorld.render(viewSize); // 繪製目前的 Three.js 場景與平滑跟隨攝影機。
    sceneWorld.drawStampLabels(p); // 使用此 p5 實例繪製五個集章地點標籤。
  }; // 結束 p5 主繪圖迴圈。
  p.keyPressed = () => { // 阻止方向鍵捲動頁面並保持方向鍵操作遊戲。
    const editingText = document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName); // 檢查方向鍵是否應交由文字欄位處理。
    if (!editingText && [p.UP_ARROW, p.DOWN_ARROW, p.LEFT_ARROW, p.RIGHT_ARROW].includes(p.keyCode)) return false; // 避免方向鍵造成頁面捲動。
  }; // 結束 p5 鍵盤事件。
  p.windowResized = () => { // 視窗尺寸改變時同步調整 p5 與 Three.js 畫布。
    p.resizeCanvas(p.windowWidth, p.windowHeight); // 調整透明 p5 標籤畫布尺寸。
    if (sceneWorld) sceneWorld.resize(p.windowWidth, p.windowHeight); // 更新 Three.js 攝影機比例與渲染尺寸。
  }; // 結束 p5 視窗尺寸事件。
}); // 結束 p5.js 實例建立。
