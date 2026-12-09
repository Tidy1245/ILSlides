ILSlides v1.1.4

- 修正新增／編輯集合勾選圖片後，已選序列的縮圖顯示過慢。序列會直接重用近期載入的預覽，畫面內需要讀取的已選縮圖也會先於等待中的網格縮圖處理。
- 若近期縮圖無法顯示，會清除該筆快取並重新讀取一次。

Android 9（API 28）以上，versionName 1.1.4、versionCode 21。

82 項 TypeScript、15 項 Android 單元測試、12 組手機尺寸 UI 流程、正式建置與 lint 通過。已核對 APK 版本、封裝資源及與 v1.1.3 相同的簽章。手機尺寸測試使用模擬原生橋接，未接 Android 實機。

附 ILSlides1-1-4.apk 與 SHA256SUMS.txt。
