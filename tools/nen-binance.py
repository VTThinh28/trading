#!/usr/bin/env python3
"""Dựng tệp nến gốc của ba hợp đồng trên Binance Futures, trong docs/data: btcusdt-1d.json (BTCUSDT.P), 1000luncusdt-1d.json (1000LUNCUSDT.P), xauusdt-1d.json (XAUUSDT.P).

Chạy: python3 -I tools/nen-binance.py [ngày cuối, ví dụ 2026-12-29; không ghi thì hôm qua]

Nến lấy thẳng từ Binance Futures, từ nến đầu tiên của từng hợp đồng (BTCUSDT 8/9/2019, 1000LUNCUSDT 9/9/2022, XAUUSDT 11/12/2025). Trước 8/9/2019 chưa có hợp đồng BTC: ghép thêm nến giao ngay
từ 17/8/2017 chỉ để chỉ báo khởi động, app không hiện (`tu` trong SYMS ở app.js)."""
import datetime as D, json, os, subprocess, sys

UTC, DAY = D.timezone.utc, 86400
FUT, SPOT = 'https://www.binance.com/fapi/v1/klines', 'https://data-api.binance.vision/api/v3/klines'
giay = lambda s: int(D.datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp())
het = giay(sys.argv[1]) if len(sys.argv) > 1 else int(D.datetime.now(UTC).timestamp()) // DAY * DAY - DAY


def lay(cua, ma, tu, toi):   # nến ngày từ tu tới hết ngày toi
    r = []
    while tu <= toi:
        u = f'{cua}?symbol={ma}&interval=1d&startTime={tu * 1000}&endTime={toi * 1000}&limit=1000'
        js = json.loads(subprocess.run(['curl', '-sSf', '-m', '30', '--retry', '3', u], capture_output=True, text=True, check=True).stdout)
        if not js:
            break
        r += [[k[0] // 1000] + [so(x) for x in k[1:6]] for k in js]
        tu = r[-1][0] + DAY
    return r


def so(x):   # bỏ số 0 thừa, giữ nguyên mọi chữ số khác
    return x.rstrip('0').rstrip('.') if '.' in x else x


def ghi(ten, ma, r):
    assert all(b[0] - a[0] == DAY for a, b in zip(r, r[1:])) and r[-1][0] == het, 'thiếu ngày'
    assert all(0 < float(l) <= min(float(o), float(c)) and max(float(o), float(c)) <= float(h) and float(v) >= 0 for _, o, h, l, c, v in r), 'số lạ'
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'data', ten)
    with open(p, 'w') as f:
        f.write('{"symbol": "%s", "interval": "1d", "last_closed": %d,"rows":[\n' % (ma, het) + ',\n'.join('[%d,%s]' % (k[0], ','.join(k[1:])) for k in r) + '\n]}\n')
    print(ma, len(r), 'nến,', D.datetime.fromtimestamp(r[0][0], UTC).date(), 'tới', D.datetime.fromtimestamp(r[-1][0], UTC).date())


mo = giay('2019-09-08')
ghi('btcusdt-1d.json', 'BTCUSDT.P', lay(SPOT, 'BTCUSDT', giay('2017-08-17'), mo - DAY) + lay(FUT, 'BTCUSDT', mo, het))
ghi('1000luncusdt-1d.json', '1000LUNCUSDT.P', lay(FUT, '1000LUNCUSDT', giay('2022-09-09'), het))   # app chỉ hiện từ 1/12/2026, phần trước để tính chỉ báo
ghi('xauusdt-1d.json', 'XAUUSDT.P', lay(FUT, 'XAUUSDT', giay('2025-12-11'), het))
