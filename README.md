# Trading BTC và vàng

App biểu đồ BTCUSDT.P, 1000LUNCUSDT.P, XAUUSDT.P (ba hợp đồng trên Binance Futures) và vàng giao ngay XAUUSD (để theo dõi giá thị trường), cài được trên điện thoại: https://vtthinh28.github.io/trading/

Nến ngày, tuần, tháng; MACD (cột histogram, bật thêm được đường MACD), Force Index, A/D, RSI, EMA 13, Impulse (màu nến, và dải của khung lớn hơn ở đáy ô giá), khối lượng, kênh ATR, chấm SL; vẽ đường, mũi tên, đường ngang, ô hình chữ nhật (cầm bút lên luôn là nét mảnh nhất, màu cam, chọn được màu và nét to hơn cho từng hình; kéo mũi tên thì có đường dóng nét đứt qua mọi ô để so nến; ô chữ nhật kéo được từng góc; vẽ xong vẫn cầm công cụ đó để vẽ tiếp, người dùng tự đổi); phát lại từng nến. Thùng rác có hai mục, cái nào cũng hỏi lại và hoàn tác được: xóa hình mới vẽ (lượt vẽ gần nhất: các hình vẽ cách nhau không quá một giờ, tính theo lúc vẽ nằm trong `id`), xóa tất cả hình của mã đang xem. Biểu đồ đường mặc định màu đen, bấm vào đường thì hiện năm màu để đổi (`chonDuong`). Nút lịch ở thanh dưới: chọn ngày nào thì biểu đồ chạy tới nến của ngày đó, có vạch đứt đánh dấu. Nút » trong khung nến đưa về nến mới nhất, nút auto nhỏ ở góc trục giá lấy lại hình dạng sau khi phóng to, thu nhỏ mà vẫn ở đoạn đang xem, nút Ẩn toàn bộ chỉ chừa biểu đồ; bảng Chỉ báo (bật tắt chỉ báo và chỉnh số ở cùng một chỗ, thứ đang tắt cất vào nhóm Đang tắt), bảng Cài đặt (mã giao dịch, đường lưới đậm nhạt, đồng bộ điện thoại với laptop), Hướng dẫn ba mục thu gọn được. Chỉ báo, số, màu đường, kiểu biểu đồ, khung, hình vẽ: mỗi mã một bộ riêng (`OWN` trong `app.js`); đường lưới, nam châm, số vốn, số tiền nạp dùng chung. App chỉ tính toán và hiển thị, không gửi lệnh lên sàn, không phải lời khuyên mua bán.

Từ bản 3.2 các công cụ vẽ nằm ở thanh dưới, không còn cột bên trái. Màn rộng từ 641 điểm: chung một hàng với các khoảng thời gian (3T, 6T, ĐN là từ đầu năm, 1N, 2N, TC là tất cả; tên đầy đủ ở `title`). Điện thoại đứng: nút cây bút `#bVe` mở, cất một hàng riêng ngay trên thanh dưới (`moVe`, lớp `vb`), cất đi thì về con trỏ. Bấm lại đúng nút đang cầm, hay phím Esc, cũng về con trỏ. Màn cảm ứng đang cầm bút thì các nút nhỏ ở chú thích tạm ẩn (lớp `cam`) để chạm đâu cũng là vẽ, không lỡ tay tắt mất một ô.

**Force Index, A/D** (từ bản 3.2; hàm `forceIndex`, `accDist`, mỗi thứ một ô dưới MACD): Force Index là EMA (mặc định 2) của (đóng cửa hôm nay − hôm trước) × khối lượng; A/D cộng dồn (đóng − mở) ÷ (cao − thấp) × khối lượng. Cả hai cần khối lượng nên XAUUSD không có (`CAN_KL`). Mặc định bật ở mã có luật phân kỳ (BTCUSDT.P, 1000LUNCUSDT.P), tắt ở XAUUSDT.P (`hienSan`). Lệnh phân kỳ nào có hai dấu hiệu này thì trong ô đó có nét đứt màu cam (Force Index: chỉ khi để số 2, là số của luật).

Phân kỳ chỉ có ở BTCUSDT.P, 1000LUNCUSDT.P (cờ `luat` trong `SYMS`), khung 1D. Khung 1W, 1M có dòng "Phân kỳ MACD: xem ở khung 1D", bấm là qua khung 1D tới lệnh gần nhất; khung 1D lúc không có lệnh thì dòng Lệnh ghi "gần nhất: S 28/9/2026, lời 9,2%", bấm là biểu đồ chạy tới đó (`pkGan`). Đưa chuột lên dòng Lệnh thì dòng đó thôi chạy theo nến nằm dưới chuột (`oLenh`), không thì chỗ bấm biến mất lúc chuột tới nơi.

**Bảng nhập vốn** (từ bản 3.4, làm lại ở 3.5; khối "bảng nhập vốn" trong `app.js`): nằm ngay dưới bảng ATR, luôn hiện (tắt được trong Chỉ báo, khóa `show.von`). Mã đang xem không có lệnh thì chỉ có đúng một dòng "Hiện tại không có lệnh giao dịch". Có lệnh vào được mới bày đủ: ô Vốn (`S.von`), rủi ro, ô Nạp Binance (`S.nap`), đòn bẩy, nút Mở lệnh, lưới Entry, SL, ba TP.

- Lệnh vào được (`lenhMa`): nến tín hiệu đóng chưa quá 48 giờ (`HAN` = 2 nến ngày), giá chưa chạm TP1 hay SL, người dùng chưa bấm Mở lệnh. Entry là giá đang chạy, SL và TP giữ nguyên như lúc có nhãn. Mã nào đang có lệnh thì tên mã ở thanh trên có chấm nhỏ, xanh là B, đỏ là S (`veCham`), nên app hỏi giá của mã không xem mười phút một lần (`xemMaKhac`). Quá 7 giờ sáng mà chưa lấy được nến mới thì ghi "Đang chờ giá mới…".
- Cỡ lệnh (`coLenh`) theo quy tắc rủi ro của Dr. Elder: chạm SL thì cả lệnh không lỗ quá 2% vốn, kể cả phí 0,05% mỗi lần khớp (`RUI`, `PHI`); giá đang chạy gần SL hơn giá tín hiệu thì vẫn lấy số lượng ở giá tín hiệu. Số lượng làm tròn xuống theo bước của sàn (`san` trong `SYMS`, đọc ở `exchangeInfo` ngày 30/12/2026, sàn đổi thì sửa ở đó) rồi chia 20%, 50%, 30% cho ba TP. Tính trên đúng các giá đã làm tròn ghi ở bảng, bấm máy tính lại cũng ra như vậy.
- Đòn bẩy: mức thấp nhất đủ mở lệnh với số tiền nạp, ký quỹ Cô lập; nhiều nhất `BAY` (10) lần và giá thanh lý phải cách giá vào ít nhất `XA` (1,5) lần quãng tới SL, `mm` trong `SYMS` là tỷ lệ ký quỹ duy trì. Sách chỉ dặn tránh đòn bẩy cao, hai số này app tự đặt. Nạp ít quá thì ghi cần nạp từ bao nhiêu.
- Mở lệnh, Đóng lệnh: app chỉ ghi lại, không gửi lệnh lên sàn. Bấm Mở lệnh thì hỏi lại giá vào, số lượng thật; từ đó bảng theo dõi lệnh đó (`theoLenh`, cùng cách tính với `phanKy`): lời lỗ lúc này đã trừ phí, TP nào đã chạm, chạm TP2 thì nhắc dời SL về giá vào. Đóng, bỏ, cất đều hoàn tác được trong 15 giây (`VIEC`, `VON.vua`); hai cú bấm cách nhau dưới nửa giây tính là một, kẻo bấm đúp trúng luôn nút vừa hiện ra. Lệnh cất ở khóa `trading-app:lenh:v1` (`KLENH`), tên lệnh gồm mã, b hay s, giờ mở của nến tín hiệu.
- Đồng bộ thêm khóa `nap` và `<mã>.l.<phần sau của tên lệnh>` (`KHOA` trong `dong-bo.js`); máy kia còn ở bản cũ thì bỏ qua các khóa này mà không làm mất.
- Bảng là một phần tử giữ nguyên suốt (`VON.el` nằm trong `lgGia`), mỗi lệnh một khối, `va` chỉ thay chữ tại chỗ, để đang gõ, đang bấm thì không mất chữ, mất cú bấm. Điện thoại đứng: bảng nằm dưới cả chú thích; nằm ngang: bên trái bảng ATR; phát lại trên điện thoại thì các con số chờ bấm mới mở. Trục giá tự nới để nến và nhãn B, S không khuất sau bảng (`lgDo`, `PkLayer`). Lớp của nút trong bảng là `nv`: đừng đặt `vb`, trùng với lớp của hàng công cụ vẽ trên điện thoại.

Bản 2.3 bỏ những thứ không dùng: khung 5 phút, 25 phút, 1 giờ, SMA, MACD nhanh, MACD chậm, Entry theo Elder, công cụ vẽ lệnh Entry/SL/TP. Cần lấy lại thì xem ở commit `cb0897f` (bản 2.2). Hình cũ vẽ bằng công cụ đó, hoặc nằm ở ô MACD nhanh, chậm, không hiện nữa nhưng vẫn được giữ nguyên trong máy (`cat` trong `app.js`).

Từ bản 2.9 mỗi mã hiện hết nến từ ngày đầu (`tu` trong `SYMS` ở `app.js`), không còn mốc 1/1/2024; riêng LUNC thì người dùng dặn chỉ hiện từ tháng 12/2026:

| Mã | Nến từ | Ghi chú |
|---|---|---|
| BTCUSDT.P | 8/9/2019, ngày mở hợp đồng | tệp gốc có thêm nến giao ngay từ 17/8/2017 chỉ để chỉ báo khởi động, không hiện |
| 1000LUNCUSDT.P (từ bản 3.3) | 1/12/2026 | tệp gốc có đủ nến từ 9/9/2022, app không hiện phần trước 1/12/2026 nhưng chỉ báo, nến tuần, lệnh phân kỳ vẫn tính từ đó; một hợp đồng là 1.000 LUNC; giá có năm chữ số lẻ (`le`), khối lượng ghi theo đồng LUNC (`kl`); màn hẹp thì nút chỉ ghi LUNC |
| XAUUSDT.P | 11/12/2025, ngày mở hợp đồng | chạy cả thứ Bảy, Chủ nhật; khung tháng mới có hơn mười nến nên MACD, RSI, EMA 26 còn trống |
| XAUUSD | 5/5/2003 | giá giao ngay, nến ngày chia như trên TradingView: đóng cửa lúc 17 giờ New York (5 giờ sáng Việt Nam, mùa hè 4 giờ), mỗi tuần năm nến, ngày lễ nghỉ; không có khối lượng |

Hình vẽ nằm trọn trước ngày đầu của mã vẫn được giữ, chỉ không vẽ ra. Hình đã vẽ trên vàng từ các bản trước nằm ở XAUUSD. LUNC lúc mới có thì lấy chỉ báo, số theo bộ đang để ở BTC (`loadState`), từ đó về sau giữ riêng.

Nút Cài đặt nằm ngay bên phải nút Chỉ báo ở thanh trên. Từ bản 3.0, Cài đặt có mục Mã giao dịch (từ 3.1 thu gọn được, lúc mở bảng thì đang thu gọn, dòng đó ghi các mã đang hiện): bỏ tích mã nào thì mã đó không còn nút ở thanh trên, app cũng không hỏi giá mã đó. Các mã đang tắt nằm ở `S.an` (chung cho cả app, đọc bằng `docAn`, lúc nào cũng còn ít nhất một mã); hình vẽ, chỉ báo của mã đã tắt vẫn giữ nguyên. Đang xem đúng mã vừa tắt thì qua mã đầu tiên còn hiện (`theoMa`).

**Lệnh phân kỳ MACD** (BTC và LUNC, khung ngày): hàm `phanKy` tìm chỗ đủ luật, app gắn nhãn B (mua), S (bán) ở nến vào lệnh, chấm SL ở nến chạm SL, nét đứt màu cam nối hai đỉnh (hai đáy) ở ô giá và ô MACD; dòng Lệnh ở chú thích ghi đang chờ và vì sao (nến tuần còn cấm, nến ngày còn cấm, giá còn xa vùng giữa EMA 13 và EMA 26), đang giữ, bỏ vì cột MACD tuần ngược phía (bước 6) hay kênh hẹp (bước 8), SL, và nhắc dời SL về giá vào khi chạm TP2. Phần trăm chốt ở mỗi mốc nằm ở `PK.tp`. Bấm vào nhãn thì kể lại lệnh đó. Nhãn nhạt có dấu hỏi là nến hôm nay chưa đóng. Mỗi phía mỗi nến chỉ một lệnh. Mười bước của luật ghi ở bảng Hướng dẫn, mục Phương pháp giao dịch cho BTC (xem LUNC thì ghi LUNC; mỗi bước: tên phương pháp, chỉ báo dùng tới; không ghi tên sách; ghi đủ họ tên Dr. Alexander Elder, in đậm) và ở chú thích đầu hàm `phanKy`; thông số nằm ở hằng `PK`, không theo bảng Chỉ báo. Luật đo trên BTC; LUNC dùng cùng mười bước đó, đo trên giá cũ của nó từ 9/9/2022 tới 29/12/2026 được ba lệnh, lời cả ba, và lệnh mua 29/12/2026 đang giữ. Hai mã vàng chưa có luật nên không có nhãn, và lúc xem vàng thì mục hướng dẫn đó cùng các câu nhắc tới nó được cất đi (lớp `cbtc` trong `index.html`, `syncTop`). Cờ `lai` (chỉ LUNC) là cách đọc lúc đo các coin: đang chờ mà có đỉnh (đáy) mới cũng đủ bước 1 tới 4 thì bỏ chỗ cũ, chờ lại từ chỗ mới; BTC giữ y cách cũ, trên BTC hai cách ra cùng các lệnh.

**Bảng ATR** (`bangNoi`, cờ `show.tp`): bảng nhỏ ở góc trên bên phải ô giá, mã nào, khung nào cũng có, ghi giá ở ±1, ±2, ±3 ATR của nến đang chỉ (không chỉ thì nến mới nhất) để đặt TP. Đang giữ lệnh phân kỳ thì ghi ba giá TP đã lấy ở nến vào lệnh, kèm phần trăm chốt, mốc chạm rồi có dấu ✓. Tên cột TP B màu xanh, TP S màu đỏ, cột ATR màu tím, chữ và số đều in đậm. Bảng nằm nổi bên phải, các dòng chú thích chảy quanh nó; trục giá tự chừa chỗ để nến mới không nằm khuất dưới bảng (`autoscaleInfo`).

## Đồng bộ điện thoại, laptop (từ bản 2.8)

Phần này nằm trong bảng Cài đặt (nút bánh răng), chưa ghép thì app không nối đi đâu cả. Một máy bấm Tạo mã ghép, máy kia quét mã QR (hay gõ mã 12 ký tự). `docs/dong-bo.js` lo việc gởi, nhận, gộp; `dbLay`, `dbNhan`, `dbAp` trong `app.js` lo việc đổi khóa thành chỉ báo, cài đặt, hình vẽ.

- Dữ liệu chia nhỏ thành từng khóa: `mag`; `luoi` (đường lưới); `btc|lunc|xau|xaup` rồi `.type`, `.log`, `.hien` (từ bản 3.0: mã đó đang hiện hay đã tắt), `.show.X`, `.p.X`, `.o.X`; mỗi hình vẽ một khóa `.d.<id>`. Khóa nào cũng kèm lúc sửa, hai bên khác nhau thì lấy bên sửa sau; hình đã xóa để lại `null` để máy kia xóa theo. Lúc ghép: hình vẽ hai máy gộp lại, chỉ báo và cài đặt lấy theo máy tạo mã.
- Không đồng bộ: đang xem mã nào, khung nào, mức phóng to, chú thích thu gọn, ẩn toàn bộ.
- Chỗ trung chuyển là sáu máy chủ nostr công cộng, miễn phí, không cần tài khoản (`MAY_CHU`), loại 30078, mỗi máy một ngăn, bản sau đè bản trước. Gói được nén rồi khóa mã AES-GCM; khóa mã và khóa ký đều sinh ra từ mã ghép (PBKDF2, 300.000 vòng). Ai có mã ghép thì đọc và sửa được, nên đừng để lộ mã.
- Máy nào cũng giữ đủ dữ liệu của mình trong localStorage (`trading-app:dong-bo`). Máy chủ hỏng hay mất sạch thì hai máy tự gởi lại, lúc nào cũng cố giữ gói mới nhất trên ít nhất ba máy chủ.
- Chỉ gởi khi người dùng sửa gì đó, chỉ nối lúc app đang hiện trên màn hình. Tắt đồng bộ thì ngăn của máy đó bị ghi đè bằng gói rỗng.

## Giá mới lấy ở đâu

Đang mở app thì cứ khoảng 3 giây điện thoại hỏi thẳng nơi có giá một lần, từ nến đã đóng gần nhất trở đi, rồi vẽ lại từ nến cuối (`lastBar`), không dựng lại biểu đồ. App bị che thì thôi hỏi, hiện lại thì hỏi ngay. Góc trên ghi "Update 30/12/26", là ngày của nến mới nhất; bấm vào chữ đó thì lấy lại 90 nến gần nhất (vàng: hai tuần) và dựng lại cả biểu đồ, đang lấy thì chữ nhấp nháy. Giờ lấy giá ghi ở Hướng dẫn, mục Chú ý. Không cần máy chủ, không cần lịch chạy.

**BTCUSDT.P, 1000LUNCUSDT.P, XAUUSDT.P**

1. `fapi.binance.com`; hỏng hoặc quá 2,5 giây chưa trả lời thì hỏi thêm `www.binance.com/fapi` (cùng số liệu).
2. Không vào được Futures: nến đã đóng lấy từ kho `data.binance.vision` (số thật, trễ một đến hai ngày); các ngày kho chưa có và nến đang chạy tính từ giá giao ngay `data-api.binance.vision` nhân tỉ lệ ở nến thật gần nhất (LUNC: giá giao ngay LUNCUSDT, tính một đồng, nên tỉ lệ chừng 1.000; XAUUSDT.P: chỉ số giá vàng của OKX nhân tỉ lệ), màn hình ghi "giá tạm tính". Cứ 30 giây thử lại Futures ở phía sau, vào được thì số thật thay số tạm.

**XAUUSD**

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
| `docs/dong-bo.js` | Đồng bộ hai máy |
| `docs/cai-dat.js`, `sw.js`, `manifest.webmanifest` | Cài lên màn hình chính, mở khi mất mạng, lên bản mới |
| `docs/data/` | Nến gốc tới lúc đóng gói. `btcusdt-1d.json`, `1000luncusdt-1d.json`, `xauusdt-1d.json` lấy từ Binance bằng `tools/nen-binance.py`; `xauusd-1d.json` dựng từ kho giá Dukascopy bằng `tools/nen-vang.py` |
| `docs/lib/` | Lightweight Charts 5.2.1 của TradingView, giấy phép Apache 2.0 (đã tắt biểu tượng ở góc biểu đồ theo ý người dùng, nên tên và đường dẫn phải ghi ở mục Chú ý của Hướng dẫn, đừng bỏ). Chỉ tải khi dùng tới đồng bộ: noble-secp256k1 3.3.0 (chữ ký, giấy phép MIT), qr 0.7.3 (vẽ mã QR, giấy phép MIT hoặc Apache 2.0), cả hai của Paul Miller, chép nguyên từ npm |
| `tools/thu.cjs` | Bộ thử trên Chrome, cỡ Samsung S24, 27 nhóm (1.241 phép thử) chạy song song; máy bốn nhân thì đừng chạy hết một lượt (quá tải, nhiều mục hỏng oan), chia mỗi tiến trình một nhóm, nhiều nhất hai phần, bốn tiến trình một lúc là vừa, chừng sáu phút. Chạy riêng từng phần được, thêm `PHAN=` rồi tên các phần: nhóm 11 `ngayThang,tuan,vang,dienThoai`; 12 `bang,man,hienTai,but,laptop`; 13 `chinh,khung,toi,laptop,hinh`; 14 (chọn ngày, đường MACD) `bang,chay,khung,dem,laptop,duong`; 15 (lệnh phân kỳ) `laptop,dienThoai,phatLai,chay,nguoc,vung,luc,ngang,hep`; 16 (bảng ATR) `dung,nam,lap,batTat`; 17 (vàng giao ngay) `lich,gio,nguon,hinh,man`; 18 (ô chữ nhật, màu TP) `dienThoai,laptop,mauTP`; 19 (đồng bộ, máy chủ nostr giả) `ghep,chinh,mang,duong,le,kho,ma,lunc,von,lenhMo`; 20 (nến từ ngày đầu của BTC và hai mã vàng, đủ 23 nhãn, lên bản từ 2.8) `nenLap,nenDt,nhanLap,nhanToi,nhanDt,lich,hopDong,matMang,lenBan`; 21 (thùng rác, màu đường, Cài đặt, mỗi mã một bộ, bảng ATR in đậm, thanh trên mọi bề rộng) `racLap,racDt,duongLap,duongDt,caiLap,caiDt,luoiSai,rieng,atrLap,atrDt,thanhTren`; 22 (chữ Update, Mã giao dịch, nút trừ cộng của đường lưới, Hướng dẫn theo mã, lên bản từ 2.9) `maLap,maDt,luoiLap,luoiDt,maSai,haiCua,hdLap,hdDt,updLap,updDt,lenBan29`; 23 (nút Cài đặt kế bên Chỉ báo, ô tích và ô trừ cộng nhỏ, Mã giao dịch thu gọn, lên bản từ 3.0) `gonLap,gonDt,manNho,lenBan30`; 24 (Force Index, A/D, công cụ vẽ ở thanh dưới, chữ viết tắt, lời dẫn qua khung 1D, lên bản từ 3.1) `chiSo,bat,camO,veO,thanhLap,thanhDt,loiDan,lenBan31`; 25 (1000LUNCUSDT.P: nến từ 1/12/2026, chỉ báo, nhãn lệnh, giá tạm tính, mất mạng, lên bản từ 3.2) `nenLap,nenDt,chiSo,lenhLap,lenhDt,lenhToi,chay,dungLap,dungDt,tam,lenBan32`; 26 (bảng nhập vốn: số tính ra so với phép tính viết riêng, qua ngày mới, gõ vốn, đòn bẩy, hạn 48 giờ, chỗ nằm trên mọi cỡ màn, nhãn S không khuất, câu kết quả ở Hướng dẫn, lên bản từ 3.3, 3.4) `soLap,soDt,luc,quaNgay,goLap,goDt,viTriDt,viTriNho,viTriNam,viTriLap,nhanSDt,nhanSNho,nhanSLap,dungThu,huongDan1,lenBan33,lenBan34`; 27 (Mở lệnh, Đóng lệnh, hoàn tác, đường đi của lệnh so với phép tính viết riêng) `moLap,moDt,moKhac,duongDi,dongLap,dongDt,nhieu,le` |
| `tools/nen-binance.py` | Dựng lại tệp nến gốc của ba hợp đồng BTCUSDT.P, 1000LUNCUSDT.P, XAUUSDT.P |
| `tools/nen-vang.py` | Dựng lại tệp nến gốc của vàng: tải kho giá Dukascopy (chậm, hay ngắt, chạy lại thì tải tiếp) rồi ghép thành nến ngày |
| `tools/bieu-tuong.cjs` | Vẽ biểu tượng app (biểu tượng Bitcoin); đổi hình thì đặt tên tệp mới, điện thoại mới thay biểu tượng |

## Sửa và đưa lên

1. Sửa trong `docs/`, tăng `BAN` ở đầu `docs/sw.js` (không tăng thì điện thoại vẫn dùng bản cũ) và số phiên bản ở mục Chú ý của bảng Hướng dẫn trong `index.html`.
2. Thử: `NODE_PATH=$(npm root -g) node tools/thu.cjs /tmp/anh` (chỉ chạy lại vài nhóm: thêm số nhóm ở cuối, ví dụ `1,8`)
3. `git push origin main`, rồi `git push origin $(git subtree split --prefix docs main):refs/heads/gh-pages`. GitHub Pages phát từ nhánh `gh-pages`.

Giữ nguyên các khóa `btcusdt-binance-chart:*` và `trading-app:*` trong localStorage: hình vẽ, chỉ báo, cài đặt của người dùng nằm ở đó.
