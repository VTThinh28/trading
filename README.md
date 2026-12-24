# Trading BTC và vàng

App biểu đồ BTCUSDT.P và XAUUSDT.P (Binance Futures) cài được trên điện thoại: https://vtthinh28.github.io/trading/

Nến ngày, tuần, tháng; MACD, RSI, SMA, khối lượng, kênh ATR, chấm SL, Entry theo Elder; vẽ đường, mũi tên, lệnh Entry/SL/TP; phát lại từng nến. App chỉ tính toán và hiển thị, không gửi lệnh lên sàn, không phải lời khuyên mua bán.

## Giá mới lấy ở đâu

Mỗi lần mở (hoặc quay lại app sau hơn một phút), điện thoại hỏi thẳng `fapi.binance.com`, lấy từ nến đã đóng gần nhất trở đi, rồi giữ trong bộ nhớ trình duyệt. Không cần máy chủ, không cần lịch chạy. Binance không trả lời thì lấy nến đã đóng từ `data.binance.vision` (trễ một đến hai ngày). Lỗi mạng thì tự thử lại sau 5, 20, 60, 180 giây.

## Thư mục

| Chỗ | Là gì |
|---|---|
| `docs/index.html`, `app.css`, `app.js` | Giao diện và biểu đồ |
| `docs/nen.js` | Lấy, kiểm, giữ nến |
| `docs/cai-dat.js`, `sw.js`, `manifest.webmanifest` | Cài lên màn hình chính, mở khi mất mạng, lên bản mới |
| `docs/data/` | Nến gốc tới lúc đóng gói. Vàng trước 1/1/2026 là PAXGUSDT giao ngay |
| `docs/lib/` | Lightweight Charts 5.2.1 của TradingView, giấy phép Apache 2.0 |
| `tools/thu.cjs` | Bộ thử trên Chrome, cỡ Samsung S24 |
| `tools/bieu-tuong.cjs` | Vẽ biểu tượng app |

## Sửa và đưa lên

1. Sửa trong `docs/`, tăng `BAN` ở đầu `docs/sw.js` (không tăng thì điện thoại vẫn dùng bản cũ).
2. Thử: `NODE_PATH=$(npm root -g) node tools/thu.cjs /tmp/anh`
3. `git push origin main`, rồi `git push origin $(git subtree split --prefix docs main):refs/heads/gh-pages`. GitHub Pages phát từ nhánh `gh-pages`.

Giữ nguyên các khóa `btcusdt-binance-chart:*` và `trading-app:*` trong localStorage: hình vẽ, thông số của người dùng nằm ở đó.
