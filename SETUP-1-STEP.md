# LoadGuard — bước duy nhất cần Pham (~3 phút)

Khả năng nhận thưởng: 10–20% có ít nhất một giải (quỹ €11.000/10 giải,
tối đa 3 giải/€5.000 mỗi project). Không có bước này, OAuth không chạy
đầu-cuối và bài nộp không hợp lệ.

1. Mở https://vercel.com/new → Import repo `bearbaba/hevy-loadguard`
   (đăng nhập bằng GitHub bearbaba). Framework: Other. Deploy.
2. Vào Project → Settings → Environment Variables, thêm 2 biến:
   - `HEVY_CLIENT_ID` = Client ID của OAuth app LoadGuard
   - `HEVY_CLIENT_SECRET` = Client Secret (chỉ dán tại đây, không gửi chat)
   Rồi Redeploy.
3. Vào https://developers.hevy.com/apps → app LoadGuard → thêm Redirect URI:
   `https://<domain-vercel-cua-project>/api/oauth/callback`
4. Mở domain Vercel → bấm Connect Hevy → duyệt quyền. Thấy dữ liệu tập
   thật của mình là OAuth đầu-cuối xong. Báo Muse để nộp Typeform.
