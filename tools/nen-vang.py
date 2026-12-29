#!/usr/bin/env python3
"""Dựng tệp nến gốc của vàng: docs/data/xauusd-1d.json (giá giao ngay XAUUSD, đô la một ounce).

Chạy: python3 -I tools/nen-vang.py <thư mục chứa tệp tải về> [ngày cuối, ví dụ 2026-12-28; không ghi thì hôm qua]

Nguồn: kho nến công khai của Dukascopy (ngân hàng Thụy Sĩ), giá BID. Từ 2023 gộp từ nến giờ (tháng này thì nến phút) theo giờ đóng cửa của New York,
17 giờ, như XAUUSD trên TradingView; trước 2023 chỉ để chỉ báo khởi động, app không hiện, nên lấy thẳng nến ngày theo giờ UTC, dồn Chủ nhật vào thứ Hai.
Kho này chậm và hay ngắt: tệp nào tải được rồi thì giữ trong thư mục, chạy lại chỉ tải phần còn thiếu.
Những ngày sau tệp gốc do nen.js lấy từ OKX, cũng chia ngày như vậy."""
import concurrent.futures, datetime as D, lzma, os, struct, subprocess, sys, time

UTC, DAY = D.timezone.utc, 86400
KHO = 'https://datafeed.dukascopy.com/datafeed/XAUUSD/'
NGAY_TU, GIO_TU = 2015, 2023   # nến ngày từ năm nào, nến giờ từ năm nào
giay = lambda y, m, d, h=0: int(D.datetime(y, m, d, h, tzinfo=UTC).timestamp())


def tai(viec):   # viec: (tên tệp trong thư mục, đường dẫn trong kho); trong kho tháng đếm từ 00
    ten, u = viec
    p = os.path.join(CHO, ten)
    for lan in range(40):
        if os.path.exists(p):
            return
        t = p + '.tmp'
        r = subprocess.run(['curl', '-sS', '-m', '45', '-A', 'Mozilla/5.0', '-o', t, '-w', '%{http_code}', KHO + u], capture_output=True, text=True)
        if r.stdout == '200' and os.path.getsize(t) and open(t, 'rb').read(1) != b'<':
            os.replace(t, p)
            return
        time.sleep(2 + lan % 8)
    sys.exit(f'không tải được {u}: {r.stdout} {r.stderr}')


def doc(ten, t0):   # một tệp: mỗi nến 24 byte, chỉ lấy nến có giao dịch
    b = lzma.decompress(open(os.path.join(CHO, ten), 'rb').read())
    for i in range(0, len(b), 24):
        t, o, c, l, h, v = struct.unpack('>5if', b[i:i + 24])
        if v > 0:
            yield t0 + t, o / 1000, h / 1000, l / 1000, c / 1000


def chu_nhat(y, m, n):   # Chủ nhật thứ n của tháng
    d = D.date(y, m, 1)
    return d + D.timedelta((6 - d.weekday()) % 7 + 7 * (n - 1))


def new_york(t):   # New York chậm hơn UTC mấy giây
    y = D.datetime.fromtimestamp(t, UTC).year
    a, b = chu_nhat(y, 3, 2), chu_nhat(y, 11, 1)
    return (4 if giay(y, 3, a.day, 7) <= t < giay(y, 11, b.day, 6) else 5) * 3600


def gop(nen, ngay):   # ngay(t): nến mở lúc t thuộc ngày nào
    r = {}
    for t, o, h, l, c in nen:
        d = ngay(t)
        x = r.setdefault(d, [d, o, h, l, c, 0])
        x[2], x[3], x[4] = max(x[2], h), min(x[3], l), c
    return [r[d] for d in sorted(r)]


CHO = sys.argv[1]
cuoi = D.date.fromisoformat(sys.argv[2]) if len(sys.argv) > 2 else D.datetime.now(UTC).date() - D.timedelta(1)
os.makedirs(CHO, exist_ok=True)
nam = [(f'ngay-{y}.bi5', f'{y}/BID_candles_day_1.bi5', giay(y, 1, 1)) for y in range(NGAY_TU, GIO_TU)]
thang = [(f'{y}-{m:02d}.bi5', f'{y}/{m - 1:02d}/BID_candles_hour_1.bi5', giay(y, m, 1)) for y in range(GIO_TU, cuoi.year + 1) for m in range(1, 13) if (y, m) < (cuoi.year, cuoi.month)]
phut = [(f'{cuoi.year}-{cuoi.month:02d}-{d:02d}.bi5', f'{cuoi.year}/{cuoi.month - 1:02d}/{d:02d}/BID_candles_min_1.bi5', giay(cuoi.year, cuoi.month, d)) for d in range(1, cuoi.day + 1)]
with concurrent.futures.ThreadPoolExecutor(4) as ex:
    list(ex.map(tai, [x[:2] for x in nam + thang + phut]))

cu = gop((n for ten, _, t0 in nam for n in doc(ten, t0)), lambda t: t + DAY if D.datetime.fromtimestamp(t, UTC).weekday() == 6 else t)
moi = gop((n for ten, _, t0 in thang + phut for n in doc(ten, t0)), lambda t: (t - new_york(t) + 7 * 3600) // DAY * DAY)
het = giay(cuoi.year, cuoi.month, cuoi.day)
rows = [r for r in cu if r[0] < giay(GIO_TU, 1, 1)] + [r for r in moi if giay(GIO_TU, 1, 1) <= r[0] <= het]
assert all(a[0] < b[0] for a, b in zip(rows, rows[1:])) and all(D.datetime.fromtimestamp(r[0], UTC).weekday() < 5 for r in rows)
ra = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'data', 'xauusd-1d.json')
with open(ra, 'w') as f:
    f.write('{"symbol": "XAUUSD", "interval": "1d", "last_closed": %d,"rows":[\n' % rows[-1][0] + ',\n'.join('[%d,%s,0]' % (r[0], ','.join(('%.2f' % x).rstrip('0').rstrip('.') for x in r[1:5])) for r in rows) + '\n]}\n')
print(len(rows), 'nến,', D.datetime.fromtimestamp(rows[0][0], UTC).date(), 'tới', D.datetime.fromtimestamp(rows[-1][0], UTC).date())
