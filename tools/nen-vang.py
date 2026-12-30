#!/usr/bin/env python3
"""Dựng tệp nến gốc của vàng: docs/data/xauusd-1d.json (giá giao ngay XAUUSD, đô la một ounce).

Chạy: python3 -I tools/nen-vang.py <thư mục chứa tệp tải về> [ngày cuối, ví dụ 2026-12-28; không ghi thì hôm qua]

Nguồn: kho nến công khai của Dukascopy (ngân hàng Thụy Sĩ), giá BID, có vàng từ tháng 5/2003. Gộp từ nến giờ (tháng này thì nến phút) theo giờ đóng cửa
của New York, 17 giờ, như XAUUSD trên TradingView.
Kho này chậm và hay ngắt: tệp nào tải được rồi thì giữ trong thư mục, chạy lại chỉ tải phần còn thiếu.
Những ngày sau tệp gốc do nen.js lấy từ OKX, cũng chia ngày như vậy."""
import concurrent.futures, datetime as D, lzma, os, struct, subprocess, sys, time, zoneinfo

UTC, DAY = D.timezone.utc, 86400
KHO = 'https://datafeed.dukascopy.com/datafeed/XAUUSD/'
TU = (2003, 5)   # tháng đầu tiên kho có vàng
NY = zoneinfo.ZoneInfo('America/New_York')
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


def ngay(t):   # nến mở lúc t thuộc ngày nào: 17 giờ New York là qua ngày mới
    d = (t + int(D.datetime.fromtimestamp(t, NY).utcoffset().total_seconds()) + 7 * 3600) // DAY * DAY
    w = D.datetime.fromtimestamp(d, UTC).weekday()
    return d - DAY if w == 5 else d + DAY if w == 6 else d   # vài giờ lẻ sau lúc đóng cửa thứ Sáu tính vào thứ Sáu, trước lúc mở cửa Chủ nhật tính vào thứ Hai


def gop(nen):
    r, n = {}, {}
    for t, o, h, l, c in nen:
        d = ngay(t)
        x = r.setdefault(d, [d, o, h, l, c, 0])
        x[2], x[3], x[4], n[d] = max(x[2], h), min(x[3], l), c, n.get(d, 0) + 1
    return [r[d] for d in sorted(r) if n[d] > 2]   # ngày lễ mà kho còn sót một, hai giờ (1/1/2013, thứ Sáu Tuần Thánh 2014, 2015) thì coi là nghỉ


CHO = sys.argv[1]
cuoi = D.date.fromisoformat(sys.argv[2]) if len(sys.argv) > 2 else D.datetime.now(UTC).date() - D.timedelta(1)
os.makedirs(CHO, exist_ok=True)
thang = [(f'{y}-{m:02d}.bi5', f'{y}/{m - 1:02d}/BID_candles_hour_1.bi5', giay(y, m, 1)) for y in range(TU[0], cuoi.year + 1) for m in range(1, 13) if TU <= (y, m) < (cuoi.year, cuoi.month)]
phut = [(f'{cuoi.year}-{cuoi.month:02d}-{d:02d}.bi5', f'{cuoi.year}/{cuoi.month - 1:02d}/{d:02d}/BID_candles_min_1.bi5', giay(cuoi.year, cuoi.month, d)) for d in range(1, cuoi.day + 1)]
with concurrent.futures.ThreadPoolExecutor(4) as ex:
    list(ex.map(tai, [x[:2] for x in thang + phut]))

het = giay(cuoi.year, cuoi.month, cuoi.day)
rows = [r for r in gop(n for ten, _, t0 in thang + phut for n in doc(ten, t0)) if r[0] <= het]
assert all(a[0] < b[0] for a, b in zip(rows, rows[1:])) and all(D.datetime.fromtimestamp(r[0], UTC).weekday() < 5 for r in rows)
ra = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'data', 'xauusd-1d.json')
with open(ra, 'w') as f:
    f.write('{"symbol": "XAUUSD", "interval": "1d", "last_closed": %d,"rows":[\n' % rows[-1][0] + ',\n'.join('[%d,%s,0]' % (r[0], ','.join(('%.2f' % x).rstrip('0').rstrip('.') for x in r[1:5])) for r in rows) + '\n]}\n')
print(len(rows), 'nến,', D.datetime.fromtimestamp(rows[0][0], UTC).date(), 'tới', D.datetime.fromtimestamp(rows[-1][0], UTC).date())
