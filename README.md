# Color Pancake - Mat Side Simulation

這是一個 3x3 踏墊顏色模擬網頁，屬於 Color Pancake 專案的一部分。此專案主要負責顯示地墊上的顏色與狀態回饋，並與主控端及硬體模擬器連動。

## 🚀 專案運行架構

為了完整模擬整個系統，需要同時開啟三個 VS Code Workspace 並使用 Live Server 運行。

在 `Final` 資料夾內已有捷徑可以直接開啟這三個 Workspace。

### 1. ColorPancakeMatSide (本專案)
- **功能**: 3x3 踏墊顏色模擬與顯示網頁。
- **路徑**: `D:\ClassWorks\S31_SmartSpace\Final\ColorPancakeMatSide`
- **Git**: [GitHub Repo](https://github.com/misosir00177/ColorPancakeMatSide) (公開，無敏感資訊)

### 2. color-pancack (出題端)
- **功能**: 遊戲出題網頁，負責控制遊戲流程與題目。
- **路徑**: `D:\ClassWorks\S31_SmartSpace\Final\color-pancack`
- **Git**: `@stanforrr` (權限受限，無法更新)

### 3. Teacher's Floor Mat Simulator (老師的地墊模擬器)
- **功能**: 模擬實體地墊訊號輸入。
- **路徑**: `D:\ClassResources\S31_SmartSpaces\smart_floor_mat-main`
- **Git**: 老師的部分 (未更動)

---

## ⚙️ 設定與操作說明

### 啟動步驟
1. 開啟上述三個專案的 VS Code Workspace。
2. 在每個專案中啟動 **Live Server**。

### 老師的地墊模擬器設定
開啟模擬器後，請依照以下配置設定地墊：

**排列方式 (3x3 Grid):**
```
1 | 2 | 3    (Top Row)
---------
4 | 5 | 6    (Middle Row)
---------
7 | 8 | 9    (Bottom Row)
```

**群組設定:**
- 必須設定在 **G1** 群組內。
- 不能有其他群組干擾。

### Firebase 監控
為了確保資料傳輸正常，可以開啟 Firebase Console 進行監控：
[Firebase Realtime Database Console](https://console.firebase.google.com/u/0/project/smartspace-a8164/database/smartspace-a8164-default-rtdb/data/~2F?hl=)

---

## 📝 專案狀態與 Handover

詳細的程式邏輯與交接事項請參閱 [HANDOVER.md](./HANDOVER.md)。

- **目前狀態**: 
  - 接收 Firebase 的 `game_session` 資訊來改變顏色。
  - 點擊網頁上的格子僅做本地視覺模擬，不會寫入 `mat_presses` (避免污染硬體訊號)。
  - 實際遊戲邏輯依賴硬體模擬器寫入 `mat_presses`。
