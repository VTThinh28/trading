# Trading BTC và vàng

App biểu đồ BTCUSDT.P (Binance Futures) và vàng giao ngay XAUUSD, cài được trên điện thoại: https://vtthinh28.github.io/trading/

Nến ngày, tuần, tháng; MACD (cột histogram, bật thêm được đường MACD), RSI, EMA 13, Impulse (màu nến, và dải của khung lớn hơn ở đáy ô giá), khối lượng, kênh ATR, chấm SL; vẽ đường, mũi tên (cầm bút lên luôn là nét mảnh nhất, màu cam, chọn được nét to hơn cho từng hình; lúc kéo có đường dóng nét đứt qua mọi ô để so nến); phát lại từng nến. Nút lịch ở thanh dưới: chọn ngày nào thì biểu đồ chạy tới nến của ngày đó, có vạch đứt đánh dấu. Nút » trong khung nến đưa về nến mới nhất, nút auto nhỏ ở góc trục giá lấy lại hình dạng sau khi phóng to, thu nhỏ mà vẫn ở đoạn đang xem, nút Ẩn toàn bộ chỉ chừa biểu đồ; bảng Thông số, menu Chỉ báo, Hướng dẫn thu gọn được từng mục. App chỉ tính toán và hiển thị, không gửi lệnh lên sàn, không phải lời khuyên mua bán.

Bản 2.3 bỏ những thứ không dùng: khung 5 phút, 25 phút, 1 giờ, SMA, MACD nhanh, MACD chậm, Entry theo Elder, công cụ vẽ lệnh Entry/SL/TP. Cần lấy lại thì xem ở commit `cb0897f` (bản 2.2). Hình cũ vẽ bằng công cụ đó, hoặc nằm ở ô MACD nhanh, chậm, không hiện nữa nhưng vẫn được giữ nguyên trong máy (`cat` trong `app.js`).

Từ bản 2.4 vàng là giá giao ngay **XAUUSD**, thay cho hợp đồng XAUUSDT.P của Binance. Nến ngày chia như XAUUSD trên TradingView: đóng cửa lúc 17 giờ New York (5 giờ sáng Việt Nam, mùa hè 4 giờ), mỗi tuần năm nến, ngày lễ nghỉ; không có khối lượng. Hình đã vẽ trên vàng giữ nguyên.

Mọi khung hiện từ 1/1/2024 (`START` trong `app.js`); nến cũ hơn vẫn nằm trong dữ liệu để chỉ báo khởi động, hình vẽ nằm trọn trước mốc đó vẫn được giữ, chỉ không vẽ ra.

**Lệnh phân kỳ MACD** (chỉ BTC khung ngày): hàm `phanKy` tìm chỗ đủ luật, app gắn nhãn B (mua), S (bán) ở nến vào lệnh, chấm SL ở nến chạm SL, nét đứt màu cam nối hai đỉnh (hai đáy) ở ô giá và ô MACD; dòng Lệnh ở chú thích ghi đang chờ và vì sao (nến tuần còn cấm, nến ngày còn cấm, giá còn xa vùng giữa EMA 13 và EMA 26), đang giữ, bỏ vì cột MACD tuần ngược phía (bước 6) hay kênh hẹp (bước 8), SL, và nhắc dời SL về giá vào khi chạm TP2. Phần trăm chốt ở mỗi mốc nằm ở `PK.tp`. Bấm vào nhãn thì kể lại lệnh đó. Nhãn nhạt có dấu hỏi là nến hôm nay chưa đóng. Mười bước của luật ghi ở mục 2 bảng Hướng dẫn và ở chú thích đầu hàm `phanKy`; thông số nằm ở hằng `PK`, không theo bảng Thông số.

**Bảng ATR** (`bangNoi`, cờ `show.tp`): bảng nhỏ ở góc trên bên phải ô giá, mã nào, khung nào cũng có, ghi giá ở ±1, ±2, ±3 ATR của nến đang chỉ (không chỉ thì nến mới nhất) để đặt TP. Đang giữ lệnh phân kỳ thì ghi ba giá TP đã lấy ở nến vào lệnh, kèm phần trăm chốt, mốc chạm rồi có dấu ✓. Bảng nằm nổi bên phải, các dòng chú thích chảy quanh nó; trục giá tự chừa chỗ để nến mới không nằm khuất dưới bảng (`autoscaleInfo`).

## Giá mới lấy ở đâu

Đang mở app thì cứ khoảng 3 giây điện thoại hỏi thẳng nơi có giá một lần, từ nến đã đóng gần nhất trở đi, rồi vẽ lại từ nến cuối (`lastBar`), không dựng lại biểu đồ. App bị che thì thôi hỏi, hiện lại thì hỏi ngay. Nút tròn góc trên lấy lại 90 nến gần nhất (vàng: hai tuần) và dựng lại cả biểu đồ. Không cần máy chủ, không cần lịch chạy.

**BTC**

1. `fapi.binance.com`; hỏng hoặc quá 2,5 giây chưa trả lời thì hỏi thêm `www.binance.com/fapi` (cùng số liệu).
2. Không vào được Futures: nến đã đóng lấy từ kho `data.binance.vision` (số thật, trễ một đến hai ngày); các ngày kho chưa có và nến đang chạy tính từ giá giao ngay `data-api.binance.vision` nhân tỉ lệ ở nến thật gần nhất, màn hình ghi "giá tạm tính". Cứ 30 giây thử lại Futures ở phía sau, vào được thì số thật thay số tạm.

**Vàng**

1. Chỉ số giá vàng giao ngay `XAU-USD` của OKX, nến giờ, không cần khóa (`www.okx.com/api/v5/market/index-candles`, cũ hơn 100 giờ thì `history-index-candles`). `gop` ghép nến giờ thành nến ngày theo giờ New York; giờ thị trường nghỉ thì bỏ. Lịch nghỉ lễ, đóng cửa sớm tính ở `leNam`. Lúc nghỉ, app ghi "đang nghỉ" và 30 giây mới hỏi một lần.
2. Không vào được OKX: chỉ số giá vàng của Binance (`indexPriceKlines`, XAUUSDT) nhân tỉ lệ ở nến thật gần nhất, ghi "giá tạm tính".
3. Những ngày đã có trong tệp gốc thì luôn giữ số của tệp gốc (`tinGoc`), vì giá mở cửa của chỉ số OKX hay lệch, nhất là sáng thứ Hai.

So với kho giá Dukascopy, 151 ngày từ tháng 5 tới tháng 11/2026: giá đóng cửa của OKX lệch trung bình 0,03% (nhiều nhất 0,15%), giá cao nhất, thấp nhất 0,02% tới 0,04%, giá mở cửa 0,11% (nhiều nhất 0,9%).

Mất mạng: dùng nến giữ trong máy, tự thử lại sau 6, 12, 24, 30 giây, hoặc ngay khi có mạng.

## Thư mục

| Chỗ | Là gì |
|---|---|
| `docs/index.html`, `app.css`, `app.js` | Giao diện và biểu đồ |
| `docs/nen.js` | Lấy, kiểm, giữ nến; ghép nến ngày, lịch nghỉ của vàng; số tạm khi không vào được nơi có giá |
| `docs/cai-dat.js`, `sw.js`, `manifest.webmanifest` | Cài lên màn hình chính, mở khi mất mạng, lên bản mới |
| `docs/data/` | Nến gốc tới lúc đóng gói. `xauusd-1d.json` dựng từ kho giá Dukascopy bằng `tools/nen-vang.py` |
| `docs/lib/` | Lightweight Charts 5.2.1 của TradingView, giấy phép Apache 2.0 |
| `tools/thu.cjs` | Bộ thử trên Chrome, cỡ Samsung S24, 17 nhóm chạy song song; máy yếu thì chia vài lượt, mỗi lượt vài nhóm. Chạy riêng từng phần được, thêm `PHAN=` rồi tên các phần: nhóm 11 `ngayThang,tuan,vang,dienThoai`; 12 `bang,man,hienTai,but,laptop`; 13 `chinh,khung,toi,laptop,hinh`; 14 (chọn ngày, đường MACD) `bang,chay,khung,dem,laptop,duong`; 15 (lệnh phân kỳ) `laptop,dienThoai,phatLai,chay,nguoc,vung,luc,hep`; 16 (bảng ATR) `dung,nam,lap,batTat`; 17 (vàng giao ngay) `lich,gio,nguon,hinh,man` |
| `tools/nen-vang.py` | Dựng lại tệp nến gốc của vàng: tải kho giá Dukascopy (chậm, hay ngắt, chạy lại thì tải tiếp) rồi ghép thành nến ngày |
| `tools/bieu-tuong.cjs` | Vẽ biểu tượng app (biểu tượng Bitcoin); đổi hình thì đặt tên tệp mới, điện thoại mới thay biểu tượng |

## Sửa và đưa lên

1. Sửa trong `docs/`, tăng `BAN` ở đầu `docs/sw.js` (không tăng thì điện thoại vẫn dùng bản cũ) và số phiên bản cuối bảng Hướng dẫn trong `index.html`.
2. Thử: `NODE_PATH=$(npm root -g) node tools/thu.cjs /tmp/anh` (chỉ chạy lại vài nhóm: thêm số nhóm ở cuối, ví dụ `1,8`)
3. `git push origin main`, rồi `git push origin $(git subtree split --prefix docs main):refs/heads/gh-pages`. GitHub Pages phát từ nhánh `gh-pages`.

Giữ nguyên các khóa `btcusdt-binance-chart:*` và `trading-app:*` trong localStorage: hình vẽ, thông số của người dùng nằm ở đó.
