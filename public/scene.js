class SceneWorld { // 建立低多邊形水上公園的 Three.js 場景控制器。
  constructor(container) { // 建立渲染器、攝影機、燈光與所有場景物件。
    this.scene = new THREE.Scene(); // 建立 Three.js 場景。
    this.scene.background = new THREE.Color(0xd9f2fb); // 設定清爽的淡藍色背景。
    this.scene.fog = new THREE.Fog(0xd9f2fb, 48, 105); // 以柔和霧氣淡化遠方場景。
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); // 建立平滑的 WebGL 渲染器。
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制像素倍率以平衡畫質與效能。
    this.renderer.shadowMap.enabled = true; // 啟用即時陰影。
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和的陰影過濾方式。
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; // 使用正確的螢幕色彩空間。
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; // 套用柔和的電影色調映射。
    this.renderer.toneMappingExposure = 1.12; // 微調曝光讓色彩明亮自然。
    this.renderer.domElement.className = "three-canvas"; // 指定場景畫布的樣式類別。
    container.appendChild(this.renderer.domElement); // 將 Three.js 畫布加入網頁。
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180); // 建立透視攝影機。
    this.target = new THREE.Vector3(0, 0.4, 0); // 設定攝影機注視的場景中心。
    this.azimuth = Math.atan2(28, 35); // 設定攝影機初始水平方位角。
    this.elevation = 36; // 設定攝影機初始俯視角度。
    this.dragging = false; // 記錄目前是否正以左鍵拖曳旋轉。
    this.lastPointer = new THREE.Vector2(); // 保存前一個滑鼠位置以計算旋轉量。
    this.pointerDownPosition = new THREE.Vector2(); // 保存滑鼠按下位置以區分點擊與拖曳。
    this.bindCameraControls(); // 綁定滑鼠俯視角與左鍵拖曳控制。
    this.camera.lookAt(this.target); // 讓攝影機朝向場景中央。
    this.scene.add(new THREE.HemisphereLight(0xeafaff, 0x8298a1, 2.15)); // 加入柔和的天空與地面環境光。
    const sun = new THREE.DirectionalLight(0xfff3d9, 3.2); // 建立溫暖的主方向光。
    sun.position.set(-16, 28, 18); // 設定陽光由場景左上方照入。
    sun.castShadow = true; // 開啟主光源投射陰影。
    sun.shadow.mapSize.set(2048, 2048); // 提高陰影貼圖解析度。
    sun.shadow.camera.left = -32; // 設定陰影攝影機左界。
    sun.shadow.camera.right = 32; // 設定陰影攝影機右界。
    sun.shadow.camera.top = 32; // 設定陰影攝影機上界。
    sun.shadow.camera.bottom = -32; // 設定陰影攝影機下界。
    sun.shadow.normalBias = 0.035; // 降低陰影表面產生的瑕疵。
    sun.shadow.radius = 5; // 增加陰影邊緣的柔和感。
    this.scene.add(sun); // 將主光源加入場景。
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.28)); // 補上低強度環境光以柔化暗部。
    this.materials = this.createMaterials(); // 建立共用的材質與斜紋材質。
    this.platforms = [new THREE.Vector3(-10, 0, -6), new THREE.Vector3(0, 0, 7), new THREE.Vector3(10, 0, -6)]; // 設定三座平台的位置。
    this.walkableSurfaces = []; // 保存玩家可點擊並行走的平台與橋面。
    this.obstacles = []; // 保存樹木、長椅與路燈的地面碰撞範圍。
    this.groundRaycaster = new THREE.Raycaster(); // 建立檢查可行走地面的垂直射線。
    this.groundRaycaster.far = 6; // 限制地面射線只偵測腳下平台與橋面。
    this.playerRadius = 0.3; // 設定玩家角色的水平碰撞半徑。
    this.zoomHandler = null; // 保存由 p5.js 提供的縮放回呼函式。
    this.movers = []; // 建立移動行人的更新清單。
    this.remotePlayers = new Map(); // 以多人模組提供的識別碼保存其他玩家角色。
    this.remoteShirtColors = [0xe76f51, 0x3977a8, 0xf2a541, 0x7564a7, 0x42936c, 0xe993b5]; // 設定多人角色編號對應的上衣色彩。
    this.remoteHairColors = [0x49352f, 0x382820, 0x352c28, 0x65432e, 0x302722, 0x805137]; // 設定多人角色編號對應的髮色色彩。
    this.activeQuizStamp = null; // 保存目前正在作答的集章地點。
    this.addWater(); // 建立淡藍色水面。
    this.platforms.forEach((point, index) => this.addPlatform(point, index)); // 建立三座方形浮台與平台上的物件。
    this.addBridge(this.platforms[0], this.platforms[1]); // 連接左側與中央平台。
    this.addBridge(this.platforms[1], this.platforms[2]); // 連接中央與右側平台。
    this.addBridge(this.platforms[2], this.platforms[0]); // 連接左右兩側平台。
    this.addStamps(); // 建立五個可收集的地圖集章點。
    this.addPeople(); // 建立沿著平台步行或騎乘腳踏車的路人。
    this.addPlayer(); // 建立可由玩家自訂並控制移動的角色。
    this.bindPlayerSettings(); // 綁定角色設定面板的即時更新事件。
  } // 結束場景控制器建構函式。
  bindCameraControls() { // 綁定滑鼠移動與按鍵操作的攝影機控制。
    const canvas = this.renderer.domElement; // 取得接收滑鼠事件的 Three.js 畫布。
    canvas.style.touchAction = "none"; // 避免觸控操作被瀏覽器捲動手勢攔截。
    canvas.addEventListener("pointerdown", (event) => { // 開始追蹤按下滑鼠或觸控的動作。
      if (event.button !== 0) return; // 僅使用滑鼠左鍵啟動環繞旋轉。
      this.dragging = true; // 切換至拖曳旋轉模式。
      this.lastPointer.set(event.clientX, event.clientY); // 記錄拖曳起始位置。
      this.pointerDownPosition.set(event.clientX, event.clientY); // 記錄點擊起點以辨識是否真的拖曳。
      canvas.setPointerCapture(event.pointerId); // 即使游標移出畫布仍持續接收拖曳事件。
      event.preventDefault(); // 避免左鍵拖曳選取頁面文字。
    }); // 結束指標按下事件處理。
    canvas.addEventListener("pointermove", (event) => { // 依滑鼠移動調整攝影機角度。
      if (this.dragging) { // 按住左鍵時以拖曳量旋轉攝影機。
        const deltaX = event.clientX - this.lastPointer.x; // 計算水平拖曳距離。
        const deltaY = event.clientY - this.lastPointer.y; // 計算垂直拖曳距離。
        this.azimuth -= deltaX * 0.006; // 依水平拖曳方向旋轉攝影機方位。
        this.elevation = THREE.MathUtils.clamp(this.elevation - deltaY * 0.18, 15, 50); // 依垂直拖曳調整俯視角並限制在十五至五十度。
      } else { // 未按左鍵時以游標所在高度控制俯視角。
        const bounds = canvas.getBoundingClientRect(); // 取得畫布在視窗中的實際位置。
        const verticalPosition = THREE.MathUtils.clamp((event.clientY - bounds.top) / bounds.height, 0, 1); // 計算游標由畫布頂端至底端的比例。
        this.elevation = THREE.MathUtils.lerp(50, 15, verticalPosition); // 將游標上下位置映射至五十至十五度。
      } // 結束拖曳與游標高度判斷。
      this.lastPointer.set(event.clientX, event.clientY); // 更新位置以供下一次拖曳計算。
    }); // 結束指標移動事件處理。
    canvas.addEventListener("pointerup", (event) => { if (!this.dragging) return; const distance = this.pointerDownPosition.distanceTo(new THREE.Vector2(event.clientX, event.clientY)); this.dragging = false; if (distance < 8) this.movePlayerToScreen(event.clientX, event.clientY); }); // 區分短點擊移動角色與拖曳旋轉攝影機。
    canvas.addEventListener("pointercancel", () => { this.dragging = false; }); // 指標被系統取消時結束旋轉狀態。
    canvas.addEventListener("wheel", (event) => { if (this.zoomHandler) this.zoomHandler(event.deltaY); event.preventDefault(); }, { passive: false }); // 將 Three.js 畫布上的滾輪事件交由 p5.js 縮放狀態處理。
    canvas.addEventListener("contextmenu", (event) => event.preventDefault()); // 避免畫布上的右鍵選單干擾場景操作。
  } // 結束攝影機控制綁定函式。
  setZoomHandler(handler) { // 設定由 p5.js 主程式提供的攝影機縮放處理函式。
    this.zoomHandler = handler; // 保存 p5.js 的滾輪縮放回呼函式。
  } // 結束縮放回呼設定函式。
  createMaterials() { // 建立整個場景共用的表面材質。
    const stripeCanvas = document.createElement("canvas"); // 建立斜紋材質使用的繪圖畫布。
    stripeCanvas.width = 128; // 設定斜紋貼圖的寬度。
    stripeCanvas.height = 128; // 設定斜紋貼圖的高度。
    const context = stripeCanvas.getContext("2d"); // 取得貼圖畫布的 2D 繪圖環境。
    context.fillStyle = "#202c34"; // 設定斜紋底色為深灰黑色。
    context.fillRect(0, 0, 128, 128); // 填滿斜紋貼圖底色。
    context.strokeStyle = "#ffd343"; // 設定斜線為明亮黃色。
    context.lineWidth = 22; // 設定黃黑斜線的寬度。
    for (let offset = -128; offset < 256; offset += 42) { context.beginPath(); context.moveTo(offset, 128); context.lineTo(offset + 128, 0); context.stroke(); } // 繪出重複排列的黃色斜線。
    const stripeTexture = new THREE.CanvasTexture(stripeCanvas); // 將斜紋畫布轉成 Three.js 貼圖。
    stripeTexture.colorSpace = THREE.SRGBColorSpace; // 指定斜紋貼圖的色彩空間。
    stripeTexture.wrapS = THREE.RepeatWrapping; // 允許貼圖在水平方向重複。
    stripeTexture.wrapT = THREE.RepeatWrapping; // 允許貼圖在垂直方向重複。
    stripeTexture.repeat.set(2, 1); // 調整斜紋重複次數。
    return { // 回傳場景中使用的共用材質。
      water: new THREE.MeshStandardMaterial({ color: 0x8edbea, roughness: 0.34, metalness: 0.08 }), // 建立淡藍色水面材質。
      deck: new THREE.MeshStandardMaterial({ color: 0xf3eee0, roughness: 0.88 }), // 建立平台表面的暖白材質。
      stripe: new THREE.MeshStandardMaterial({ map: stripeTexture, roughness: 0.78 }), // 建立黃黑相間的斜紋材質。
      bridge: new THREE.MeshStandardMaterial({ color: 0xd8c9a7, roughness: 0.84 }), // 建立橋面木質材質。
      rail: new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.42 }), // 建立黃色欄杆材質。
      trunk: new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.92 }), // 建立樹幹與長椅木質材質。
      green: [0x58a968, 0x4c9c65, 0x70b56a, 0x398b5c].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })), // 建立多種自然綠色樹冠材質。
      purple: new THREE.MeshStandardMaterial({ color: 0x9a78c8, roughness: 0.9 }), // 建立紫色低多邊形樹冠材質。
      pink: new THREE.MeshStandardMaterial({ color: 0xe993b5, roughness: 0.9 }), // 建立粉紅色低多邊形樹冠材質。
      metal: new THREE.MeshStandardMaterial({ color: 0x526674, roughness: 0.55, metalness: 0.35 }), // 建立路燈與自行車金屬材質。
      lamp: new THREE.MeshStandardMaterial({ color: 0xfff1b3, emissive: 0xffd45c, emissiveIntensity: 0.55, roughness: 0.35 }), // 建立柔和發光的燈罩材質。
      skin: new THREE.MeshStandardMaterial({ color: 0xe8b48d, roughness: 0.9 }), // 建立路人的膚色材質。
      clothes: [0xe76f51, 0x3977a8, 0xf2a541, 0x7564a7].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.88 })) // 建立路人衣物的繽紛材質。
    }; // 結束共用材質物件。
  } // 結束材質建立函式。
  addWater() { // 建立延伸至畫面外的水面。
    const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), this.materials.water); // 建立大型淡藍色平面。
    water.rotation.x = -Math.PI / 2; // 將平面轉為水平水面。
    water.position.y = -0.76; // 將水面放置於平台下方。
    water.receiveShadow = true; // 讓水面承接柔和的物件陰影。
    this.scene.add(water); // 將水面加入場景。
  } // 結束水面建立函式。
  mesh(geometry, material, parent = this.scene) { // 建立可投射並承接陰影的網格物件。
    const object = new THREE.Mesh(geometry, material); // 建立 Three.js 網格。
    object.castShadow = true; // 讓物件投射陰影。
    object.receiveShadow = true; // 讓物件承接陰影。
    parent.add(object); // 將物件加入指定的父物件。
    return object; // 回傳建立完成的網格。
  } // 結束網格建立函式。
  addBeam(parent, start, end, radius, material) { // 以圓柱連接兩個點。
    const direction = new THREE.Vector3().subVectors(end, start); // 計算圓柱的方向與長度。
    const beam = this.mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 7), material, parent); // 建立低多邊形圓柱。
    beam.position.copy(start).add(end).multiplyScalar(0.5); // 將圓柱放在兩端點的中間。
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); // 將圓柱旋轉至連接方向。
    return beam; // 回傳建立完成的連接圓柱。
  } // 結束圓柱連接函式。
  addPlatform(center, index) { // 建立單座方形浮台及其公園設施。
    const size = 9; // 設定平台的方形邊長。
    const sideMaterials = [this.materials.stripe, this.materials.stripe, this.materials.deck, this.materials.stripe, this.materials.stripe, this.materials.stripe]; // 指定箱體各面的斜紋與頂面材質。
    const base = this.mesh(new THREE.BoxGeometry(size, 0.82, size), sideMaterials); // 建立厚實的黃黑斜紋平台側面。
    base.position.set(center.x, -0.25, center.z); // 將平台底座放在水面上方。
    const deck = this.mesh(new THREE.BoxGeometry(size - 0.16, 0.12, size - 0.16), this.materials.deck); // 建立略小於底座的暖白色平台地板。
    deck.position.set(center.x, 0.22, center.z); // 將平台地板放置在底座頂面。
    this.walkableSurfaces.push(deck); // 將平台地板加入玩家可點擊的行走區域。
    this.addTree(new THREE.Vector3(center.x - 2.3, 0.29, center.z - 2.1), index === 1 ? "purple" : "green"); // 在平台一角種植低多邊形樹。
    this.addTree(new THREE.Vector3(center.x + 2.3, 0.29, center.z + 2.1), index === 2 ? "pink" : "green"); // 在平台另一角種植彩色樹冠。
    this.addBench(new THREE.Vector3(center.x - 2.6, 0.3, center.z + 1.1), index % 2 === 0); // 在平台上放置一張長椅。
    this.addLamp(new THREE.Vector3(center.x + 2.8, 0.29, center.z - 1.5)); // 在平台上放置一盞低多邊形路燈。
    this.addLamp(new THREE.Vector3(center.x - 3.3, 0.29, center.z - 3.1)); // 在平台邊緣放置另一盞路燈。
  } // 結束平台建立函式。
  addTree(position, crownStyle) { // 以圓柱樹幹與五顆多面球組成低多邊形樹。
    this.obstacles.push({ x: position.x, z: position.z, radius: 1.02 }); // 登記樹幹與樹冠外圍的玩家碰撞範圍。
    const trunk = this.mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.55, 7), this.materials.trunk); // 建立略微收尖的圓柱樹幹。
    trunk.position.set(position.x, position.y + 0.78, position.z); // 將樹幹立在平台地面上。
    const clusters = [[-0.42, 1.72, 0.02, 0.72], [0.35, 1.82, 0.04, 0.78], [0, 2.35, -0.08, 0.86], [-0.38, 2.9, 0.02, 0.69], [0.37, 2.92, 0.06, 0.64]]; // 設定五顆大小各異的樹冠位置與半徑。
    clusters.forEach((cluster, index) => { // 逐一建立五顆多面樹冠。
      const crown = this.mesh(new THREE.IcosahedronGeometry(cluster[3], 1), this.treeMaterial(crownStyle, index)); // 建立低多邊形球狀樹冠。
      crown.position.set(position.x + cluster[0], position.y + cluster[1], position.z + cluster[2]); // 將樹冠放在樹幹周圍。
      crown.rotation.set(index * 0.24, index * 0.52, index * 0.17); // 稍微旋轉樹冠讓多面切角更自然。
    }); // 結束五顆樹冠的建立。
  } // 結束樹木建立函式。
  treeMaterial(style, index) { // 根據樹冠樣式選擇綠色或花色材質。
    if (style === "purple" && index % 2 === 0) return this.materials.purple; // 讓紫色樹穿插紫色多面球。
    if (style === "pink" && index % 2 === 1) return this.materials.pink; // 讓粉紅色樹穿插粉紅色多面球。
    return this.materials.green[(index + Math.floor(Math.random() * this.materials.green.length)) % this.materials.green.length]; // 讓綠色樹冠呈現自然色彩變化。
  } // 結束樹冠材質選擇函式。
  addBench(position, turnSideways) { // 使用方塊木板與短圓柱製作公園長椅。
    this.obstacles.push({ x: position.x, z: position.z, radius: 0.9 }); // 登記長椅的玩家碰撞範圍。
    const bench = new THREE.Group(); // 建立長椅的組合物件。
    bench.position.copy(position); // 將長椅放在指定平台位置。
    if (turnSideways) bench.rotation.y = Math.PI / 2; // 交替旋轉長椅方向。
    const seat = new THREE.MeshStandardMaterial({ color: 0xc98b55, roughness: 0.9 }); // 建立暖棕色木板材質。
    for (let plank = 0; plank < 3; plank += 1) { const board = this.mesh(new THREE.BoxGeometry(1.7, 0.12, 0.22), seat, bench); board.position.set(0, 0.42, (plank - 1) * 0.24); } // 並排放置三片座面木板。
    const back = this.mesh(new THREE.BoxGeometry(1.7, 0.62, 0.12), seat, bench); // 建立長椅靠背木板。
    back.position.set(0, 0.76, -0.34); // 將靠背立在座面後方。
    for (const x of [-0.62, 0.62]) { const leg = this.mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.42, 6), this.materials.metal, bench); leg.position.set(x, 0.21, 0); const backLeg = this.mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.92, 6), this.materials.metal, bench); backLeg.position.set(x, 0.47, -0.3); backLeg.rotation.x = -0.18; } // 以圓柱支架支撐座面與靠背。
    this.scene.add(bench); // 將組合完成的長椅加入場景。
  } // 結束長椅建立函式。
  addLamp(position) { // 以圓柱、方塊與球體製作低多邊形路燈。
    this.obstacles.push({ x: position.x, z: position.z, radius: 0.34 }); // 登記燈柱的玩家碰撞範圍。
    const lamp = new THREE.Group(); // 建立路燈的組合物件。
    lamp.position.copy(position); // 將路燈放在指定平台位置。
    const pole = this.mesh(new THREE.CylinderGeometry(0.075, 0.12, 2.25, 7), this.materials.metal, lamp); // 建立細長的金屬燈柱。
    pole.position.y = 1.12; // 將燈柱立在平台地面上。
    const arm = this.mesh(new THREE.BoxGeometry(0.48, 0.1, 0.12), this.materials.metal, lamp); // 建立橫向燈臂。
    arm.position.set(0.19, 2.2, 0); // 將燈臂固定於燈柱頂端。
    const shade = this.mesh(new THREE.IcosahedronGeometry(0.28, 1), this.materials.lamp, lamp); // 建立圓潤的多面球狀燈罩。
    shade.position.set(0.39, 2.03, 0); // 將燈罩安裝於燈臂末端。
    const base = this.mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 8), this.materials.metal, lamp); // 建立穩固的圓形燈柱底座。
    base.position.y = 0.08; // 將燈柱底座放在地面上。
    this.scene.add(lamp); // 將組合完成的路燈加入場景。
  } // 結束路燈建立函式。
  addBridge(start, end) { // 建立平台間的橋面與黃色安全欄杆。
    const direction = new THREE.Vector3(end.x - start.x, 0, end.z - start.z); // 計算兩座平台中心之間的方向。
    const length = direction.length() - 8.6; // 扣除平台內部範圍取得橋梁可見長度。
    const angle = Math.atan2(direction.x, direction.z); // 計算橋面的水平旋轉角度。
    const midpoint = new THREE.Vector3((start.x + end.x) / 2, 0, (start.z + end.z) / 2); // 計算兩座平台之間的中點。
    const bridge = this.mesh(new THREE.BoxGeometry(2.1, 0.2, length), this.materials.bridge); // 建立窄長的木質橋面。
    bridge.position.set(midpoint.x, 0.17, midpoint.z); // 將橋面放置於水面上方。
    bridge.rotation.y = angle; // 讓橋面對準兩座平台。
    this.walkableSurfaces.push(bridge); // 將橋面加入玩家可點擊的行走區域。
    const railingGroup = new THREE.Group(); // 建立橋梁欄杆的組合物件。
    railingGroup.position.set(midpoint.x, 0.27, midpoint.z); // 將欄杆組合放在橋面中央。
    railingGroup.rotation.y = angle; // 讓欄杆方向與橋面一致。
    for (const side of [-1, 1]) { // 在橋面兩側分別建立黃色欄杆。
      const railX = side * 0.91; // 設定欄杆距離橋面中心的位置。
      const lower = this.mesh(new THREE.BoxGeometry(0.1, 0.11, length), this.materials.rail, railingGroup); // 建立欄杆下方橫桿。
      lower.position.set(railX, 0.42, 0); // 將下方橫桿安裝於橋側。
      const upper = this.mesh(new THREE.BoxGeometry(0.12, 0.13, length), this.materials.rail, railingGroup); // 建立欄杆上方扶手。
      upper.position.set(railX, 1.24, 0); // 將上方扶手安裝於安全高度。
      for (let post = -2; post <= 2; post += 1) { const upright = this.mesh(new THREE.BoxGeometry(0.1, 0.91, 0.12), this.materials.rail, railingGroup); upright.position.set(railX, 0.82, post * length / 5); } // 沿橋梁均勻排列垂直欄杆柱。
    } // 結束橋梁兩側欄杆的建立。
    this.scene.add(railingGroup); // 將欄杆加入場景。
  } // 結束橋梁建立函式。
  addStamps() { // 建立五個橘色地面集章圈與地點資料。
    const locations = [{ number: 1, name: "海風入口", description: "從迎賓平台出發，聽聽水面吹來的微風。", question: "12 + 8 = ？", options: ["18", "20", "22", "24"], answerIndex: 1, x: -11, z: -6.5 }, { number: 2, name: "燈塔小徑", description: "沿著平台邊緣散步，欣賞暖色路燈。", question: "42 ÷ 7 = ？", options: ["5", "6", "7", "8"], answerIndex: 1, x: -8.8, z: -9 }, { number: 3, name: "樹蔭休憩", description: "在中央平台的綠蔭旁稍作休息。", question: "8 × 4 = ？", options: ["24", "28", "32", "36"], answerIndex: 2, x: -0.3, z: 9.6 }, { number: 4, name: "金橋眺望", description: "走到中央平台，看看黃色欄杆與水上風景。", question: "54 − 27 = ？", options: ["24", "26", "27", "30"], answerIndex: 2, x: 1.2, z: 5.1 }, { number: 5, name: "湖畔終點", description: "抵達東側平台，完成這趟水上漫遊。", question: "9 × 8 = ？", options: ["63", "70", "72", "81"], answerIndex: 2, x: 11, z: -8.8 }]; // 設定五處地點與各自的數學選擇題、選項和座標。
    this.stamps = locations.map((location) => { // 逐一建立地圖集章圈。
      const circleMaterial = new THREE.MeshStandardMaterial({ color: 0xff922e, roughness: 0.72, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }); // 建立初始橘色半透明集章圈材質。
      const circle = this.mesh(new THREE.RingGeometry(0.44, 0.62, 32), circleMaterial); // 建立尚未答題時的空心橘色圓圈。
      circle.rotation.x = -Math.PI / 2; // 將圓形幾何旋轉至水平地面。
      circle.position.set(location.x, 0.289, location.z); // 將集章圈放在平台頂面上方。
      circle.castShadow = false; // 避免薄圓片投射不自然的陰影。
      circle.receiveShadow = false; // 避免薄圓片上出現干擾標記的陰影。
      return { ...location, position: new THREE.Vector3(location.x, 0.29, location.z), circle, complete: false }; // 保存每個地點的位置、圖形與完成狀態。
    }); // 結束集章點建立。
    this.updateStampProgress(); // 初始化左上角的集章進度。
    document.getElementById("quiz-options").addEventListener("click", (event) => { const button = event.target.closest("button[data-answer-index]"); if (button) this.answerStampQuestion(Number(button.dataset.answerIndex)); }); // 以事件委派處理四個數學選項的點擊。
  } // 結束集章點建立函式。
  stampScreenPosition(stamp) { // 將世界座標中的標籤位置轉換為畫布座標。
    const position = new THREE.Vector3(stamp.position.x, 2.15, stamp.position.z).project(this.camera); // 將標籤上方位置投影至攝影機平面。
    if (position.z < -1 || position.z > 1) return null; // 略過位於攝影機視錐外的標籤。
    const bounds = this.renderer.domElement.getBoundingClientRect(); // 取得場景畫布的實際顯示尺寸。
    return { x: bounds.left + (position.x + 1) * bounds.width / 2, y: bounds.top + (1 - position.y) * bounds.height / 2 }; // 回傳標籤在瀏覽器視窗中的像素位置。
  } // 結束標籤座標投影函式。
  drawStampLabels(p) { // 使用 p5.js 實例繪製漂浮在集章點上方的白色膠囊標籤。
    if (!this.stamps) return; // 集章點尚未建立時不繪製標籤。
    p.push(); // 保存 p5.js 繪圖狀態。
    p.rectMode(p.CENTER); // 將圓角標籤定位方式設為中心點。
    p.textAlign(p.CENTER, p.CENTER); // 將標籤文字水平與垂直置中。
    p.textSize(13); // 設定標籤文字大小。
    p.textStyle(p.BOLD); // 使用粗體提高標籤可讀性。
    const bounds = this.renderer.domElement.getBoundingClientRect(); // 取得場景畫布的實際顯示尺寸。
    this.stamps.forEach((stamp) => { // 逐一繪製可見的地點標籤。
      const screen = this.stampScreenPosition(stamp); // 將地點標籤投影到 p5.js 畫布座標。
      if (!screen || screen.x < -90 || screen.x > bounds.left + p.width + 90 || screen.y < -30 || screen.y > bounds.top + p.height + 30) return; // 略過畫布範圍外的標籤。
      const labelX = screen.x - bounds.left; // 換算成 p5.js 畫布內的水平座標。
      const labelY = screen.y - bounds.top; // 換算成 p5.js 畫布內的垂直座標。
      p.stroke(213, 227, 232, 220); // 設定膠囊標籤的柔和邊框。
      p.strokeWeight(1); // 設定標籤邊框寬度。
      p.fill(255, 249); // 繪製白色半透明標籤底色。
      p.rect(labelX, labelY, 142, 30, 15); // 繪製圓角膠囊標籤。
      p.noStroke(); // 移除文字描邊。
      p.fill(54, 80, 91); // 設定標籤文字顏色。
      p.text(String(stamp.number).padStart(2, "0") + "　" + stamp.name, labelX, labelY - 1); // 顯示集章編號與地點名稱。
    }); // 結束五個地點標籤繪製。
    p.pop(); // 還原 p5.js 繪圖狀態。
  } // 結束集章標籤繪圖函式。
  updateStampProgress() { // 更新左上角收集進度與全部完成提示。
    if (!this.stamps) return; // 集章資料尚未建立時不更新進度。
    const completed = this.stamps.filter((stamp) => stamp.complete).length; // 計算已完成的集章數量。
    document.getElementById("stamp-count").textContent = completed + " / " + this.stamps.length; // 更新目前的集章數量。
    const checklist = document.getElementById("stamp-checklist"); // 取得顯示五題答題狀態的進度列。
    checklist.replaceChildren(); // 清除前一次產生的進度符號。
    this.stamps.forEach((stamp) => { const marker = document.createElement("span"); marker.className = stamp.complete ? "stamp-marker complete" : "stamp-marker"; marker.textContent = stamp.complete ? "✓" : "○"; marker.setAttribute("aria-label", stamp.name + (stamp.complete ? "已答對" : "尚未答對")); checklist.appendChild(marker); }); // 以空心圓和勾號標示各地點的答題狀態。
    const status = document.getElementById("stamp-status"); // 取得左上角的完成狀態訊息。
    status.hidden = completed !== this.stamps.length; // 僅在五個地點全部完成後顯示訊息。
    status.textContent = completed === this.stamps.length ? "全部答對！挑戰完成！" : ""; // 顯示五題全部答對的完成訊息。
  } // 結束集章進度更新函式。
  openStampQuestion(stamp) { // 玩家走進未完成的集章圈時顯示該地點的數學題。
    if (stamp.complete || this.activeQuizStamp) return; // 避免重複開啟已完成或正在作答的題目。
    this.activeQuizStamp = stamp; // 設定目前需要回答的地點。
    document.getElementById("quiz-location").textContent = stamp.number + " · " + stamp.name; // 顯示題目所屬地點。
    document.getElementById("quiz-title").textContent = stamp.question; // 顯示目前的數學題目。
    const options = document.getElementById("quiz-options"); // 取得題目選項容器。
    options.replaceChildren(); // 移除上一題的四個選項。
    stamp.options.forEach((option, index) => { const button = document.createElement("button"); button.type = "button"; button.dataset.answerIndex = String(index); button.textContent = option; options.appendChild(button); }); // 建立四個可點選的答案按鈕。
    const feedback = document.getElementById("quiz-feedback"); // 取得顯示答題正誤的狀態文字。
    feedback.className = "quiz-feedback"; // 清除前一題的正誤顏色樣式。
    feedback.textContent = ""; // 清空前一題的回答結果。
    document.getElementById("quiz-panel").hidden = false; // 顯示數學題目面板。
  } // 結束數學題目顯示函式。
  answerStampQuestion(answerIndex) { // 檢查玩家選擇的答案並更新集章狀態。
    const stamp = this.activeQuizStamp; // 取得目前正在回答的集章題目。
    if (!stamp || stamp.complete || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= stamp.options.length) return; // 沒有待答題目或答案索引無效時不處理。
    const feedback = document.getElementById("quiz-feedback"); // 取得題目面板的答題回饋區。
    if (answerIndex !== stamp.answerIndex) { feedback.className = "quiz-feedback incorrect"; feedback.textContent = "✕ 答錯了，請再試一次！"; return; } // 答錯時顯示叉號並保留題目供玩家重答。
    stamp.complete = true; // 只有答對時才將集章地點標記為完成。
    stamp.circle.geometry.dispose(); // 釋放原本空心圓環的幾何資源。
    stamp.circle.geometry = new THREE.CircleGeometry(0.62, 32); // 將答對地點的圓環改為實心橘色圓片。
    stamp.circle.material.color.setHex(0xff922e); // 保持答對地點使用橘色標記。
    stamp.circle.material.transparent = false; // 讓答對後的實心圓不再半透明。
    stamp.circle.material.opacity = 1; // 設定答對後的實心圓完全不透明。
    stamp.circle.material.depthWrite = true; // 讓實心圓正確寫入深度緩衝。
    stamp.circle.material.needsUpdate = true; // 套用圓圈材質透明度設定變更。
    feedback.className = "quiz-feedback correct"; // 將正確答案回饋切換成綠色。
    feedback.textContent = "✓ 答對了！"; // 顯示答對勾號。
    this.activeQuizStamp = null; // 清除目前作答中的題目狀態。
    document.getElementById("place-title").textContent = stamp.number + " · " + stamp.name; // 更新下方地點名稱以保留原本的集章介紹功能。
    document.getElementById("place-copy").textContent = stamp.description; // 顯示答對地點的介紹說明。
    this.updateStampProgress(); // 更新左上角答題勾選進度及完成訊息。
    window.setTimeout(() => { if (!this.activeQuizStamp) document.getElementById("quiz-panel").hidden = true; }, 900); // 短暫顯示答對回饋後收起題目面板。
  } // 結束集章完成函式。
  addPlayer() { // 建立獨立的玩家角色並放置於第一座平台。
    const root = new THREE.Group(); // 建立承載玩家角色與暱稱的移動群組。
    root.position.set(this.platforms[0].x, 0.29, this.platforms[0].z); // 將玩家放在第一座平台中央。
    this.scene.add(root); // 將玩家移動群組加入場景。
    const labelCanvas = document.createElement("canvas"); // 建立繪製玩家暱稱的畫布。
    labelCanvas.width = 512; // 設定暱稱貼圖寬度。
    labelCanvas.height = 128; // 設定暱稱貼圖高度。
    const labelContext = labelCanvas.getContext("2d"); // 取得暱稱貼圖的 2D 繪圖環境。
    const labelTexture = new THREE.CanvasTexture(labelCanvas); // 將暱稱畫布轉為 Three.js 貼圖。
    labelTexture.colorSpace = THREE.SRGBColorSpace; // 設定暱稱貼圖使用螢幕色彩空間。
    const labelMaterial = new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthTest: false }); // 建立不受場景遮擋的暱稱標籤材質。
    const label = new THREE.Sprite(labelMaterial); // 建立玩家暱稱精靈。
    label.position.set(0, 2.45, 0); // 將暱稱標籤放在玩家頭頂上方。
    label.scale.set(2.2, 0.55, 1); // 設定暱稱標籤的顯示大小。
    root.add(label); // 將暱稱標籤固定在玩家移動群組。
    this.player = { root, labelCanvas, labelContext, labelTexture, label, character: null, rig: null, target: null, phase: 0, speed: 3.2, outfit: null, hair: null }; // 保存玩家模型、動畫與移動資料。
    this.applyPlayerAppearance(); // 讀取面板預設值並建立玩家造型。
  } // 結束玩家角色建立函式。
  getPlayerAppearance() { // 讀取角色設定面板內的玩家外觀。
    return { name: document.getElementById("player-name").value.trim() || "小旅人", shirtColor: document.getElementById("shirt-color").value, hairColor: document.getElementById("hair-color").value, hat: document.getElementById("wear-hat").checked, backpack: document.getElementById("wear-backpack").checked, pet: document.getElementById("bring-pet").checked }; // 回傳暱稱、顏色與配件設定。
  } // 結束玩家外觀讀取函式。
  bindPlayerSettings() { // 綁定暱稱與外觀控制項的變更事件。
    document.getElementById("player-name").addEventListener("input", () => this.updatePlayerName()); // 即時更新玩家暱稱。
    ["shirt-color", "hair-color", "wear-hat", "wear-backpack", "bring-pet"].forEach((id) => { document.getElementById(id).addEventListener("change", () => this.applyPlayerAppearance()); }); // 在外觀設定變更時即時重建玩家造型。
  } // 結束玩家設定事件綁定函式。
  applyPlayerAppearance() { // 依控制面板內容更新玩家的服裝、髮色與配件。
    if (!this.player) return; // 玩家群組尚未建立時不執行外觀更新。
    const appearance = this.getPlayerAppearance(); // 讀取玩家目前的外觀設定。
    if (this.player.character) { this.player.root.remove(this.player.character); this.player.character.traverse((object) => { if (object.geometry) object.geometry.dispose(); if (object.material === this.player.outfit || object.material === this.player.hair) object.material.dispose(); }); } // 移除舊角色並釋放專屬幾何與材質。
    this.player.outfit = new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.88 }); // 建立玩家專屬上衣材質。
    this.player.hair = new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.92 }); // 建立玩家專屬頭髮材質。
    this.player.character = new THREE.Group(); // 建立新的玩家關節角色群組。
    this.player.rig = this.buildCharacter(this.player.character, this.player.outfit, this.player.hair, appearance, false); // 依照玩家外觀建立步行角色與關節。
    this.player.root.add(this.player.character); // 將新角色加入玩家移動群組。
    this.updatePlayerName(appearance.name); // 更新頭頂的玩家暱稱。
  } // 結束玩家外觀更新函式。
  updatePlayerName(name) { // 將暱稱繪製至玩家頭頂的標籤。
    if (!this.player) return; // 玩家暱稱標籤尚未建立時不執行更新。
    const context = this.player.labelContext; // 取得暱稱貼圖的繪圖環境。
    context.clearRect(0, 0, this.player.labelCanvas.width, this.player.labelCanvas.height); // 清除前一次暱稱繪製內容。
    context.fillStyle = "rgba(255, 255, 255, 0.9)"; // 設定暱稱標籤的白色半透明底色。
    context.fillRect(12, 12, 488, 104); // 繪製暱稱標籤底板。
    context.strokeStyle = "rgba(72, 111, 126, 0.35)"; // 設定標籤邊框顏色。
    context.lineWidth = 5; // 設定標籤邊框寬度。
    context.strokeRect(12, 12, 488, 104); // 繪製標籤邊框。
    context.fillStyle = "#355565"; // 設定暱稱文字顏色。
    context.font = "600 48px system-ui, sans-serif"; // 設定暱稱文字字型與大小。
    context.textAlign = "center"; // 將暱稱文字水平置中。
    context.textBaseline = "middle"; // 將暱稱文字垂直置中。
    context.fillText((name || "小旅人").slice(0, 12), 256, 64, 450); // 繪製並限制玩家暱稱長度。
    this.player.labelTexture.needsUpdate = true; // 更新 Three.js 暱稱貼圖。
  } // 結束玩家暱稱更新函式。
  createRemotePlayer(state) { // 依多人模組的玩家資料建立遠端低多邊形角色。
    const look = Number.isInteger(state.look) && state.look >= 0 && state.look < this.remoteShirtColors.length ? state.look : 0; // 將遠端角色編號限制在六種外觀範圍內。
    const root = new THREE.Group(); // 建立遠端角色的位置與面向群組。
    root.position.set(state.x, 0.29, state.z); // 將遠端角色放在伺服器回報的地圖座標。
    root.rotation.y = Number.isFinite(state.r) ? state.r : 0; // 套用伺服器回報的角色面向。
    const outfit = new THREE.MeshStandardMaterial({ color: this.remoteShirtColors[look], roughness: 0.88 }); // 依角色編號建立遠端玩家上衣材質。
    const hair = new THREE.MeshStandardMaterial({ color: this.remoteHairColors[look], roughness: 0.92 }); // 依角色編號建立遠端玩家髮色材質。
    const character = new THREE.Group(); // 建立遠端角色的關節模型群組。
    root.add(character); // 將關節模型加入遠端根物件。
    const appearance = { shirtColor: this.remoteShirtColors[look], hairColor: this.remoteHairColors[look], hat: false, backpack: false, pet: false }; // 設定遠端角色的預設配件與色彩。
    const rig = this.buildCharacter(character, outfit, hair, appearance, false); // 使用既有低多邊形骨架建立遠端角色。
    const labelCanvas = document.createElement("canvas"); // 建立遠端玩家暱稱的貼圖畫布。
    labelCanvas.width = 512; // 設定暱稱貼圖畫布寬度。
    labelCanvas.height = 128; // 設定暱稱貼圖畫布高度。
    const labelContext = labelCanvas.getContext("2d"); // 取得遠端暱稱貼圖的繪圖環境。
    const labelTexture = new THREE.CanvasTexture(labelCanvas); // 將暱稱畫布轉為 Three.js 貼圖。
    labelTexture.colorSpace = THREE.SRGBColorSpace; // 設定暱稱貼圖使用螢幕色彩空間。
    const labelMaterial = new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthTest: false }); // 建立不受場景遮擋的遠端暱稱材質。
    const label = new THREE.Sprite(labelMaterial); // 建立遠端玩家頭頂的暱稱精靈。
    label.position.set(0, 2.45, 0); // 將遠端暱稱放在角色頭頂上方。
    label.scale.set(2.2, 0.55, 1); // 設定遠端暱稱顯示大小。
    root.add(label); // 將遠端暱稱固定在角色根物件。
    const remote = { id: state.id, name: "", look, root, rig, outfit, hair, labelCanvas, labelContext, labelTexture, labelMaterial, targetPosition: new THREE.Vector3(state.x, 0.29, state.z), targetFacing: Number.isFinite(state.r) ? state.r : 0, phase: 0 }; // 保存遠端角色模型、動畫與插值目標。
    this.updateRemotePlayerName(remote, state.name); // 繪製遠端玩家目前的暱稱。
    this.scene.add(root); // 將遠端角色加入 Three.js 場景。
    return remote; // 回傳遠端角色狀態供後續更新。
  } // 結束遠端角色建立函式。
  updateRemotePlayerName(remote, name) { // 更新遠端角色頭頂的暱稱貼圖。
    const context = remote.labelContext; // 取得暱稱貼圖的繪圖環境。
    context.clearRect(0, 0, remote.labelCanvas.width, remote.labelCanvas.height); // 清除前一次暱稱內容。
    context.fillStyle = "rgba(255, 255, 255, 0.9)"; // 設定暱稱底板的白色半透明背景。
    context.fillRect(12, 12, 488, 104); // 繪製暱稱標籤底板。
    context.strokeStyle = "rgba(72, 111, 126, 0.35)"; // 設定暱稱標籤的邊框顏色。
    context.lineWidth = 5; // 設定暱稱標籤的邊框寬度。
    context.strokeRect(12, 12, 488, 104); // 繪製暱稱標籤邊框。
    context.fillStyle = "#355565"; // 設定暱稱文字顏色。
    context.font = "600 48px system-ui, sans-serif"; // 設定暱稱文字字型與大小。
    context.textAlign = "center"; // 將暱稱文字水平置中。
    context.textBaseline = "middle"; // 將暱稱文字垂直置中。
    context.fillText(name.slice(0, 12), 256, 64, 450); // 繪製最多十二字的遠端玩家暱稱。
    remote.labelTexture.needsUpdate = true; // 更新 Three.js 遠端暱稱貼圖。
    remote.name = name; // 保存目前繪製的暱稱以便比對是否變更。
  } // 結束遠端玩家暱稱更新函式。
  updateRemotePlayers(players) { // 依多人模組玩家清單更新或移除遠端角色。
    if (!Array.isArray(players)) { console.error("多人模組傳回的遠端玩家資料格式錯誤。"); return; } // 拒絕格式錯誤的玩家清單。
    const activeIds = new Set(); // 保存本次名單中仍在線的遠端玩家識別碼。
    players.forEach((state) => { // 逐一處理多人模組廣播的玩家資料。
      if (!state || state.me) return; // 略過無效項目與目前本機玩家。
      if ((typeof state.id !== "string" && typeof state.id !== "number") || typeof state.name !== "string" || !Number.isFinite(state.x) || !Number.isFinite(state.z)) { console.error("多人模組傳回無效的玩家位置或識別資料。"); return; } // 拒絕無效的遠端玩家識別碼、暱稱或座標。
      activeIds.add(state.id); // 標記此遠端玩家目前仍在線。
      let remote = this.remotePlayers.get(state.id); // 尋找已建立的遠端角色。
      if (!remote) { remote = this.createRemotePlayer(state); this.remotePlayers.set(state.id, remote); } // 首次出現時建立遠端角色模型。
      if (remote.name !== state.name) this.updateRemotePlayerName(remote, state.name); // 名稱變更時同步更新頭頂標籤。
      const look = Number.isInteger(state.look) && state.look >= 0 && state.look < this.remoteShirtColors.length ? state.look : 0; // 驗證遠端外觀編號。
      if (remote.look !== look) { remote.look = look; remote.outfit.color.setHex(this.remoteShirtColors[look]); remote.hair.color.setHex(this.remoteHairColors[look]); } // 角色外觀編號變更時更新衣服與頭髮顏色。
      remote.targetPosition.set(state.x, 0.29, state.z); // 保存遠端玩家最新的伺服器座標。
      remote.targetFacing = Number.isFinite(state.r) ? state.r : remote.targetFacing; // 保存有效的遠端面向角度。
    }); // 結束目前的玩家清單處理。
    this.remotePlayers.forEach((remote, id) => { if (!activeIds.has(id)) { this.scene.remove(remote.root); remote.root.traverse((object) => { if (object.geometry) object.geometry.dispose(); }); remote.outfit.dispose(); remote.hair.dispose(); remote.labelTexture.dispose(); remote.labelMaterial.dispose(); this.remotePlayers.delete(id); } }); // 移除已離線玩家並釋放其專屬顯示資源。
  } // 結束遠端玩家名單更新函式。
  updateRemotePlayerModels(deltaSeconds) { // 平滑插值遠端玩家位置並播放步行動畫。
    const interpolation = 1 - Math.exp(-deltaSeconds * 12); // 計算與影格時間無關的位置平滑係數。
    this.remotePlayers.forEach((remote) => { // 逐一更新每位在線的遠端玩家。
      const moving = remote.root.position.distanceToSquared(remote.targetPosition) > 0.0004; // 判斷遠端角色是否正在追上新位置。
      remote.root.position.lerp(remote.targetPosition, interpolation); // 平滑移動遠端角色至最新伺服器座標。
      const angleDelta = Math.atan2(Math.sin(remote.targetFacing - remote.root.rotation.y), Math.cos(remote.targetFacing - remote.root.rotation.y)); // 計算最短方向的面向角差。
      remote.root.rotation.y += angleDelta * interpolation; // 平滑轉向伺服器回報的角色面向。
      if (moving) remote.phase += deltaSeconds * 12; // 遠端角色移動時累加步行動畫相位。
      this.animateCharacter(remote.rig, "walker", remote.phase, moving); // 更新遠端角色的手腳擺動動畫。
    }); // 結束所有遠端角色更新。
  } // 結束遠端角色插值更新函式。
  getNetworkState() { // 取得目前玩家要回報給多人模組的位置與面向。
    return { x: this.player.root.position.x, z: this.player.root.position.z, r: this.player.root.rotation.y }; // 回傳伺服器所需的 x、z 與弧度面向。
  } // 結束本機玩家網路狀態取得函式。
  movePlayerToScreen(clientX, clientY) { // 將螢幕點擊位置轉換為玩家的地面移動目標。
    if (!this.player || this.walkableSurfaces.length === 0) return; // 場景或玩家尚未就緒時不執行移動。
    for (const stamp of this.stamps) { const screen = this.stampScreenPosition(stamp); if (screen && Math.abs(clientX - screen.x) <= 76 && Math.abs(clientY - screen.y) <= 19) { this.player.target = stamp.position.clone(); return; } } // 點擊 p5.js 標籤時直接前往對應的集章點。
    const bounds = this.renderer.domElement.getBoundingClientRect(); // 取得 Three.js 畫布在視窗中的位置與尺寸。
    const pointer = new THREE.Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1); // 將滑鼠座標換算成攝影機的標準化裝置座標。
    const raycaster = new THREE.Raycaster(); // 建立由攝影機穿過點擊位置的射線。
    raycaster.setFromCamera(pointer, this.camera); // 依目前攝影機方向設定射線。
    const hits = raycaster.intersectObjects(this.walkableSurfaces, false); // 僅檢查平台與橋面的可行走表面。
    if (hits.length === 0) return; // 點擊水面或場景外時不移動玩家。
    this.player.target = new THREE.Vector3(hits[0].point.x, 0.29, hits[0].point.z); // 將玩家目的地設在點擊位置上方的地面高度。
  } // 結束玩家點擊移動函式。
  isWalkableAt(x, z) { // 以垂直 Raycaster 檢查玩家與平台、橋面的接觸範圍。
    const sampleRadius = this.playerRadius * 0.78; // 讓角色四周取樣以避免身體跨出平台邊界。
    const samples = [[0, 0], [sampleRadius, 0], [-sampleRadius, 0], [0, sampleRadius], [0, -sampleRadius]]; // 設定中心與四個方向的地面取樣點。
    return samples.every(([offsetX, offsetZ]) => { this.groundRaycaster.set(new THREE.Vector3(x + offsetX, 4, z + offsetZ), new THREE.Vector3(0, -1, 0)); return this.groundRaycaster.intersectObjects(this.walkableSurfaces, false).length > 0; }); // 僅允許所有取樣點都落在平台或橋面上。
  } // 結束可行走地面檢查函式。
  resolveObstacleCollisions(start, candidate) { // 將移動位置從樹木、長椅與路燈碰撞範圍推出。
    for (let pass = 0; pass < 3; pass += 1) { // 重複處理相鄰障礙物以消除重疊。
      this.obstacles.forEach((obstacle) => { // 逐一檢查場景中的固定障礙物。
        let dx = candidate.x - obstacle.x; // 計算候選位置與障礙物的水平距離。
        let dz = candidate.z - obstacle.z; // 計算候選位置與障礙物的深度距離。
        let distance = Math.hypot(dx, dz); // 計算候選位置與障礙物的中心距離。
        const minimumDistance = obstacle.radius + this.playerRadius + 0.015; // 計算包含玩家半徑與安全間距的碰撞半徑。
        if (distance >= minimumDistance) return; // 候選位置未碰撞時略過此障礙物。
        if (distance < 0.0001) { dx = start.x - obstacle.x; dz = start.z - obstacle.z; distance = Math.hypot(dx, dz) || 1; } // 位於障礙物中心時改用起點方向作為推出方向。
        candidate.x = obstacle.x + dx / distance * minimumDistance; // 沿障礙物邊界推出候選位置的水平座標。
        candidate.z = obstacle.z + dz / distance * minimumDistance; // 沿障礙物邊界推出候選位置的深度座標。
      }); // 結束目前一輪障礙物檢查。
    } // 結束障礙物重疊處理。
    return candidate; // 回傳完成碰撞修正的位置。
  } // 結束障礙物碰撞修正函式。
  movePlayerBy(delta) { // 套用碰撞修正並沿平台邊緣滑動玩家。
    const start = this.player.root.position; // 取得玩家目前的位置。
    if (delta.lengthSq() < 0.000001) return false; // 忽略極小的移動向量。
    const direction = delta.clone().normalize(); // 保存本次移動方向以比較候選路徑。
    const fullMove = this.resolveObstacleCollisions(start, start.clone().add(delta)); // 修正完整移動路徑的障礙物碰撞。
    if (this.isWalkableAt(fullMove.x, fullMove.z)) { start.x = fullMove.x; start.z = fullMove.z; return true; } // 完整移動可行時直接更新位置。
    const axisMoves = [new THREE.Vector3(delta.x, 0, 0), new THREE.Vector3(0, 0, delta.z)]; // 建立沿世界座標軸分解的滑動候選路徑。
    let bestPosition = null; // 保存能沿障礙物或平台邊緣前進的最佳位置。
    let bestProgress = 0; // 保存候選位置在目標方向上的前進距離。
    axisMoves.forEach((axisMove) => { // 分別測試水平與深度方向的滑動結果。
      if (axisMove.lengthSq() < 0.000001) return; // 略過沒有位移的分量。
      const candidate = this.resolveObstacleCollisions(start, start.clone().add(axisMove)); // 修正分量移動造成的障礙物碰撞。
      if (!this.isWalkableAt(candidate.x, candidate.z)) return; // 略過平台外或橋面外的候選位置。
      const progress = (candidate.x - start.x) * direction.x + (candidate.z - start.z) * direction.z; // 計算候選滑動方向對原移動方向的有效進展。
      if (progress > bestProgress) { bestPosition = candidate; bestProgress = progress; } // 保留最接近玩家預定方向的可行候選位置。
    }); // 結束兩個軸向的滑動測試。
    if (!bestPosition) return false; // 所有候選方向都受阻時保持原位。
    start.x = bestPosition.x; // 套用滑動後的位置水平座標。
    start.z = bestPosition.z; // 套用滑動後的位置深度座標。
    return true; // 回報角色已沿可行路徑移動。
  } // 結束玩家碰撞滑動函式。
  addPeople() { // 建立行人與騎腳踏車者的環形往返路線。
    this.platforms.forEach((center, index) => { // 在每座平台安排不同的路人。
      const walkRoute = [[-3.1, -0.5], [-0.8, -3.2], [2.8, -2.3], [3.1, 1.4], [0.7, 3.1], [-2.7, 2.2]].map(([x, z]) => new THREE.Vector3(center.x + x, 0.29, center.z + z)); // 建立沿平台行走的封閉路徑。
      const bikeRoute = [[-3.2, 0.7], [-2.2, -2.8], [1.5, -3.1], [3.2, 0.2], [2.2, 2.8], [-1.5, 3.1]].map(([x, z]) => new THREE.Vector3(center.x + x, 0.29, center.z + z)); // 建立平台上的腳踏車環形路徑。
      const walkerLooks = [{ shirtColor: 0xe76f51, hairColor: 0x49352f, hat: false, backpack: false, pet: true }, { shirtColor: 0xf2a541, hairColor: 0x352c28, hat: true, backpack: true, pet: false }, { shirtColor: 0x7564a7, hairColor: 0x65432e, hat: false, backpack: true, pet: false }]; // 設定三位行人的上衣、髮色、帽子、背包與寵物外觀。
      const cyclistLooks = [{ shirtColor: 0x3977a8, hairColor: 0x382820, hat: true, backpack: false, pet: false }, { shirtColor: 0xe76f51, hairColor: 0x4c3028, hat: false, backpack: true, pet: false }, { shirtColor: 0x42936c, hairColor: 0x332a27, hat: true, backpack: false, pet: true }]; // 設定三位騎士的上衣、髮色、帽子、背包與寵物外觀。
      this.movers.push(this.createMover("walker", walkRoute, index * 1.8, 0.8, walkerLooks[index])); // 安排一位有個人化外觀的行人。
      this.movers.push(this.createMover("cyclist", bikeRoute, index * 2.2 + 1, 1.05, cyclistLooks[index])); // 安排一位有個人化外觀的騎士。
      if (index === 1) this.movers.push(this.createMover("walker", bikeRoute.slice().reverse(), 2.4, 0.68, { shirtColor: 0x55a6a0, hairColor: 0x302722, hat: false, backpack: false, pet: false })); // 在中央平台加入反方向步行者。
    }); // 結束各平台路人配置。
  } // 結束路人配置函式。
  createMover(type, route, offset, speed, appearance) { // 建立沿指定點位移動且外觀可設定的行人或騎士。
    const root = new THREE.Group(); // 建立路人的移動根物件。
    const outfit = new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.88 }); // 依角色設定建立專屬上衣材質。
    const hair = new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.92 }); // 依角色設定建立專屬頭髮材質。
    const character = new THREE.Group(); // 建立角色本體的關節根群組。
    root.add(character); // 將角色本體加入移動根群組。
    const rig = this.buildCharacter(character, outfit, hair, appearance, type === "cyclist"); // 建立可擺動四肢與配件的角色骨架。
    if (type === "cyclist") this.buildBicycle(root); // 為騎士建立腳踏車模型。
    this.scene.add(root); // 將路人模型加入場景。
    return { root, route, offset, speed, phase: Math.random() * Math.PI * 2, rig, type }; // 回傳路徑、骨架與動畫所需狀態。
  } // 結束路人建立函式。
  addCapsuleSegment(parent, radius, length, material) { // 建立由關節向下延伸的膠囊形肢體。
    const capsule = this.mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), material, parent); // 建立低多邊形膠囊幾何。
    capsule.position.y = -(length / 2 + radius); // 將膠囊上端對齊所屬關節。
    return capsule; // 回傳膠囊肢體網格。
  } // 結束膠囊肢體建立函式。
  buildCharacter(root, outfit, hair, appearance, seated) { // 建立球形頭部、膠囊身體與可活動關節四肢。
    const hipHeight = seated ? 0.96 : 0.82; // 依站立或騎乘姿勢設定骨盆高度。
    const torsoHeight = seated ? 1.36 : 1.2; // 依姿勢設定軀幹中心高度。
    const torso = this.mesh(new THREE.CapsuleGeometry(0.23, 0.36, 5, 10), outfit, root); // 建立膠囊形上衣軀幹。
    torso.position.y = torsoHeight; // 將軀幹置於骨盆上方。
    torso.rotation.z = seated ? -0.3 : 0; // 讓騎士上身自然前傾。
    const head = this.mesh(new THREE.SphereGeometry(0.27, 12, 10), this.materials.skin, root); // 建立直徑 0.54 的球形頭部。
    head.position.set(seated ? 0.16 : 0, seated ? 1.91 : 1.82, 0); // 將頭部放在軀幹上方，頭身長度比例為一比一點五。
    const hairCap = this.mesh(new THREE.SphereGeometry(0.278, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, root); // 以半球髮帽呈現指定髮色。
    hairCap.position.copy(head.position).add(new THREE.Vector3(0, 0.055, 0)); // 將頭髮覆蓋在頭頂。
    if (appearance.hat) { const hat = this.mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.12, 10), this.materials.rail, root); hat.position.copy(head.position).add(new THREE.Vector3(0, 0.24, 0)); const crown = this.mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.23, 10), this.materials.rail, root); crown.position.copy(head.position).add(new THREE.Vector3(0, 0.39, 0)); } // 依設定選擇性加上帽簷與帽頂。
    if (appearance.backpack) { const pack = this.mesh(new THREE.BoxGeometry(0.4, 0.48, 0.22), this.materials.metal, root); pack.position.set(seated ? -0.12 : 0, torsoHeight - 0.03, -0.31); } // 依設定選擇性在角色背後加上背包。
    const arms = []; // 保存左右手臂的肩、肘與手部關節群組。
    const legs = []; // 保存左右腿部的髖、膝與腳部關節群組。
    for (const side of [-1, 1]) { // 建立左右對稱且由關節連接的四肢。
      const shoulder = new THREE.Group(); shoulder.position.set(0, torsoHeight + 0.27, side * 0.29); root.add(shoulder); // 建立可前後擺動的肩關節群組。
      if (seated) shoulder.rotation.z = -0.72; // 讓騎士手臂前伸至車把位置。
      this.addCapsuleSegment(shoulder, 0.09, 0.2, outfit); // 建立膠囊形上臂。
      this.mesh(new THREE.SphereGeometry(0.1, 8, 6), outfit, shoulder); // 以球形關節連接肩膀與上臂。
      const elbow = new THREE.Group(); elbow.position.y = -0.38; shoulder.add(elbow); // 建立連接上臂與前臂的肘關節群組。
      if (seated) elbow.rotation.z = -0.35; // 彎曲騎士手肘以自然握住車把。
      this.mesh(new THREE.SphereGeometry(0.09, 8, 6), this.materials.skin, elbow); // 以小球呈現肘部關節。
      this.addCapsuleSegment(elbow, 0.075, 0.19, outfit); // 建立膠囊形前臂。
      const hand = new THREE.Group(); hand.position.y = -0.34; elbow.add(hand); // 建立可隨前臂擺動的手腕群組。
      this.mesh(new THREE.SphereGeometry(0.085, 8, 6), this.materials.skin, hand); // 以小球呈現手掌。
      arms.push({ shoulder, elbow }); // 保存肩肘群組以供動畫更新。
      const hip = new THREE.Group(); hip.position.set(0, hipHeight, side * 0.13); root.add(hip); // 建立可前後擺動的髖關節群組。
      this.mesh(new THREE.SphereGeometry(0.12, 8, 6), this.materials.metal, hip); // 以球形關節連接髖部與大腿。
      this.addCapsuleSegment(hip, 0.11, 0.25, this.materials.metal); // 建立膠囊形大腿。
      const knee = new THREE.Group(); knee.position.y = seated ? -0.3 : -0.45; hip.add(knee); // 建立連接大腿與小腿的膝關節群組。
      if (seated) { hip.rotation.z = side * 0.48; knee.rotation.z = -side * 0.95; } // 讓騎士雙腿彎曲並靠近腳踏板。
      this.mesh(new THREE.SphereGeometry(0.105, 8, 6), this.materials.metal, knee); // 以小球呈現膝部關節。
      this.addCapsuleSegment(knee, 0.085, 0.22, this.materials.metal); // 建立膠囊形小腿。
      const foot = new THREE.Group(); foot.position.set(seated ? 0.13 : 0, seated ? -0.18 : -0.39, 0); knee.add(foot); // 建立能隨小腿活動的腳踝關節群組。
      this.mesh(new THREE.SphereGeometry(0.085, 8, 6), this.materials.metal, foot); // 以球形關節連接腳踝與鞋子。
      const shoe = this.mesh(new THREE.CapsuleGeometry(0.09, 0.18, 3, 7), this.materials.trunk, foot); shoe.rotation.z = Math.PI / 2; shoe.position.x = 0.1; // 建立膠囊形鞋子並朝行進方向伸出。
      legs.push({ hip, knee, foot }); // 保存髖、膝與腳踝群組以供動畫更新。
    } // 結束左右四肢的建立。
    const pet = appearance.pet ? this.buildPet(root) : null; // 依設定選擇性建立跟隨角色的寵物。
    return { arms, legs, pet, hipHeight }; // 回傳角色骨架供步行或騎乘動畫使用。
  } // 結束角色骨架建立函式。
  buildPet(parent) { // 建立跟隨角色移動的低多邊形寵物狗。
    const pet = new THREE.Group(); // 建立寵物的獨立活動群組。
    pet.position.set(-0.72, 0, 0.38); // 將寵物安排在角色側後方。
    const fur = new THREE.MeshStandardMaterial({ color: 0xc98b55, roughness: 0.92 }); // 建立暖棕色寵物毛色。
    const torso = this.mesh(new THREE.CapsuleGeometry(0.16, 0.25, 4, 8), fur, pet); torso.rotation.z = Math.PI / 2; torso.position.y = 0.48; // 建立膠囊形狗身。
    const head = this.mesh(new THREE.SphereGeometry(0.19, 10, 8), fur, pet); head.position.set(0.24, 0.65, 0); // 建立球形狗頭。
    const earMaterial = new THREE.MeshStandardMaterial({ color: 0x805137, roughness: 0.95 }); // 建立深棕色耳朵材質。
    for (const side of [-1, 1]) { const ear = this.mesh(new THREE.SphereGeometry(0.08, 7, 6), earMaterial, pet); ear.scale.set(0.72, 1.3, 0.7); ear.position.set(0.18, 0.78, side * 0.15); } // 在狗頭兩側加上垂耳。
    const legs = []; // 保存寵物四條腿的擺動群組。
    for (const x of [-0.16, 0.2]) { for (const side of [-1, 1]) { const leg = new THREE.Group(); leg.position.set(x, 0.35, side * 0.1); pet.add(leg); this.addCapsuleSegment(leg, 0.055, 0.1, fur); legs.push(leg); } } // 建立由膠囊四肢與關節群組構成的狗腿。
    parent.add(pet); // 將寵物加入角色根群組使其共同移動。
    return { root: pet, legs }; // 回傳寵物群組與腿部動畫節點。
  } // 結束寵物建立函式。
  buildBicycle(root) { // 使用多面球、圓柱與圓環建立腳踏車。
    const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x36434a, roughness: 0.82 }); // 建立深灰色輪胎材質。
    for (const x of [-0.67, 0.67]) { const wheel = this.mesh(new THREE.TorusGeometry(0.37, 0.065, 6, 12), wheelMaterial, root); wheel.position.set(x, 0.4, 0); } // 建立前後兩個直立腳踏車輪。
    const rear = new THREE.Vector3(-0.67, 0.4, 0); // 設定後輪軸心位置。
    const front = new THREE.Vector3(0.67, 0.4, 0); // 設定前輪軸心位置。
    const crank = new THREE.Vector3(0, 0.47, 0); // 設定腳踏車曲柄位置。
    this.addBeam(root, rear, new THREE.Vector3(-0.18, 0.78, 0), 0.045, this.materials.metal); // 連接後輪與座墊下方。
    this.addBeam(root, new THREE.Vector3(-0.18, 0.78, 0), crank, 0.045, this.materials.metal); // 連接座墊下方與曲柄。
    this.addBeam(root, crank, rear, 0.045, this.materials.metal); // 建立腳踏車後側車架。
    this.addBeam(root, crank, front, 0.045, this.materials.metal); // 建立腳踏車前側車架。
    this.addBeam(root, new THREE.Vector3(-0.18, 0.78, 0), front, 0.045, this.materials.metal); // 建立腳踏車上管。
    this.addBeam(root, front, new THREE.Vector3(0.56, 0.91, 0), 0.045, this.materials.metal); // 建立前叉與把手支柱。
    const seat = this.mesh(new THREE.BoxGeometry(0.36, 0.1, 0.18), this.materials.metal, root); // 建立簡潔的腳踏車座墊。
    seat.position.set(-0.2, 0.83, 0); // 將座墊放在車架後上方。
    const handle = this.mesh(new THREE.BoxGeometry(0.38, 0.08, 0.12), this.materials.metal, root); // 建立橫向車把。
    handle.position.set(0.59, 0.94, 0); // 將車把放在前叉上端。
  } // 結束腳踏車模型函式。
  update(deltaSeconds, movement) { // 更新所有路人、方向鍵移動與玩家動畫。
    this.movers.forEach((mover) => { // 逐一更新每位路人。
      const route = mover.route; // 取得路人的封閉移動路線。
      const segmentFloat = (mover.offset + performance.now() / 1000 * mover.speed) % route.length; // 計算路人目前所在路段與進度。
      const segment = Math.floor(segmentFloat); // 取得目前路段的起始索引。
      const progress = segmentFloat - segment; // 取得目前路段的行進比例。
      const from = route[segment]; // 取得目前路段的起點。
      const to = route[(segment + 1) % route.length]; // 取得目前路段的下一個點。
      mover.root.position.lerpVectors(from, to, progress); // 在相鄰點之間平順移動路人。
      mover.root.rotation.y = Math.atan2(-(to.z - from.z), to.x - from.x); // 讓路人朝著移動方向前進。
      mover.phase += deltaSeconds * mover.speed * 5; // 累加角色四肢與寵物行走的動畫相位。
      this.animateCharacter(mover.rig, mover.type, mover.phase, true); // 擺動行人或騎士的手腳與寵物四肢。
    }); // 結束所有路人的動畫更新。
    this.updateRemotePlayerModels(deltaSeconds); // 以插值位置更新其他在線玩家的角色。
    this.updatePlayer(deltaSeconds, movement); // 更新玩家的移動與角色動畫。
  } // 結束場景更新函式。
  animateCharacter(rig, type, phase, moving) { // 依行走或騎乘狀態更新角色各關節。
    const activity = moving ? 1 : 0; // 角色停止時將擺動幅度歸零。
    rig.legs.forEach((leg, index) => { leg.hip.rotation.z = (type === "cyclist" ? (index === 0 ? 1 : -1) * 0.48 : 0) + Math.sin(phase + index * Math.PI) * (type === "cyclist" ? 0.16 : 0.48) * activity; leg.knee.rotation.z = type === "cyclist" ? -0.95 + Math.sin(phase + index * Math.PI) * 0.3 * activity : Math.max(0, Math.sin(phase + index * Math.PI)) * 0.68 * activity; leg.foot.rotation.z = Math.sin(phase + index * Math.PI + 0.5) * 0.12 * activity; }); // 前後擺動髖、膝與腳踝關節呈現步伐或踩踏。
    rig.arms.forEach((arm, index) => { arm.shoulder.rotation.z = (type === "cyclist" ? -0.72 : 0) + Math.sin(phase + (index + 1) * Math.PI) * (type === "cyclist" ? 0.08 : 0.42) * activity; arm.elbow.rotation.z = type === "cyclist" ? -0.35 : Math.max(0, Math.sin(phase + index * Math.PI)) * -0.25 * activity; }); // 擺動肩肘關節並保持騎士雙手接近車把。
    if (rig.pet) rig.pet.legs.forEach((leg, index) => { leg.rotation.z = Math.sin(phase * 1.25 + index * Math.PI / 2) * 0.42 * activity; }); // 讓寵物的四條腿隨主人行走。
  } // 結束角色關節動畫函式。
  updatePlayer(deltaSeconds, movement) { // 依方向鍵或滑鼠目標移動玩家並平滑追蹤攝影機。
    if (!this.player) return; // 玩家尚未建立時不執行更新。
    const keyboardActive = !this.activeQuizStamp && movement && (movement.forward !== 0 || movement.right !== 0); // 題目開啟時暫停移動，否則確認目前是否按下方向鍵。
    const start = this.player.root.position.clone(); // 保存本影格移動前的位置。
    if (keyboardActive) { // 方向鍵輸入會中斷先前的滑鼠目的地。
      this.player.target = null; // 清除先前的點擊移動目標。
      const forward = new THREE.Vector3(-Math.sin(this.azimuth), 0, -Math.cos(this.azimuth)); // 計算攝影機畫面上方在地面上的前進方向。
      const right = new THREE.Vector3(Math.cos(this.azimuth), 0, -Math.sin(this.azimuth)); // 計算攝影機畫面右方在地面上的移動方向。
      const direction = forward.multiplyScalar(movement.forward).addScaledVector(right, movement.right); // 將方向鍵輸入換算成斜視攝影機相對方向。
      if (direction.lengthSq() > 0) this.movePlayerBy(direction.normalize().multiplyScalar(this.player.speed * deltaSeconds)); // 以固定速度移動並套用平台邊界與障礙碰撞。
    } else if (!this.activeQuizStamp && this.player.target) { // 未作答且未按方向鍵時持續前往滑鼠指定的目的地。
      const direction = this.player.target.clone().sub(this.player.root.position); // 計算玩家到滑鼠目的地的方向向量。
      direction.y = 0; // 保持角色在平台或橋面的高度。
      const distance = direction.length(); // 計算玩家到目的地的剩餘距離。
      if (distance > 0.001) this.movePlayerBy(direction.normalize().multiplyScalar(Math.min(distance, this.player.speed * deltaSeconds))); // 以 Raycaster 目的地方向移動並套用碰撞滑動。
      if (Math.hypot(this.player.target.x - this.player.root.position.x, this.player.target.z - this.player.root.position.z) < 0.08) this.player.target = null; // 靠近目的地時結束點擊移動。
    } // 結束方向鍵與滑鼠目的地的優先順序處理。
    const moved = start.distanceToSquared(this.player.root.position) > 0.000001; // 判斷玩家是否實際移動。
    if (moved) { // 角色移動時更新面向與步行動畫。
      const direction = this.player.root.position.clone().sub(start); // 計算本影格實際移動方向。
      this.player.root.rotation.y = Math.atan2(-direction.z, direction.x); // 讓角色面向移動方向。
      this.player.phase += deltaSeconds * this.player.speed * 5; // 累加玩家步行動畫相位。
    } // 結束玩家移動狀態處理。
    this.stamps.forEach((stamp) => { if (!stamp.complete && !this.activeQuizStamp && Math.hypot(this.player.root.position.x - stamp.position.x, this.player.root.position.z - stamp.position.z) <= 0.62) this.openStampQuestion(stamp); }); // 玩家走進空心橘圈時開啟該地點的數學選擇題。
    const followPoint = this.player.root.position.clone(); // 取得攝影機需要追蹤的玩家位置。
    followPoint.y += 0.9; // 將攝影機注視點提高至角色身體附近。
    this.target.lerp(followPoint, 1 - Math.exp(-deltaSeconds * 4)); // 以指數平滑插值讓攝影機自然跟隨玩家。
    this.animateCharacter(this.player.rig, "walker", this.player.phase, moved); // 僅在玩家實際移動時擺動手腳與寵物四肢。
  } // 結束玩家移動更新函式。
  resize(width, height) { // 依照視窗尺寸更新渲染器與透視攝影機。
    this.renderer.setSize(width, height); // 更新 Three.js 畫布尺寸。
    this.camera.aspect = width / Math.max(height, 1); // 更新攝影機的畫面寬高比例。
    this.camera.updateProjectionMatrix(); // 套用攝影機的投影變更。
  } // 結束尺寸更新函式。
  render(viewSize) { // 依縮放倍率定位攝影機並繪製場景。
    const elevationRadians = THREE.MathUtils.degToRad(this.elevation); // 將俯視角度轉為弧度。
    const distance = 55 * viewSize; // 依縮放倍率計算攝影機距離。
    const horizontalDistance = Math.cos(elevationRadians) * distance; // 計算攝影機在水平面的距離。
    this.camera.position.set(this.target.x + Math.sin(this.azimuth) * horizontalDistance, this.target.y + Math.sin(elevationRadians) * distance, this.target.z + Math.cos(this.azimuth) * horizontalDistance); // 依水平方位與俯視角定位攝影機。
    this.camera.lookAt(this.target); // 保持攝影機持續注視場景中央。
    this.renderer.render(this.scene, this.camera); // 繪製目前的 Three.js 場景。
  } // 結束場景繪製函式。
} // 結束 Three.js 場景控制器類別。
