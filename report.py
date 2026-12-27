"""Ranking and static, script-free local reports."""
import csv
import html
import json


def ranking(names, matches):
    rows = {name: dict(rank=0, robot=name, played=0, wins=0, draws=0, losses=0,
                       win_pct=0, crystals=0, average=0, difference=0, points=0)
            for name in names}
    for match in matches:
        for i, name in enumerate([match["blue"], match["red"]]):
            row = rows[name]
            scores = [match["blue_score"], match["red_score"]]
            diff = scores[i] - scores[1-i]
            row["played"] += 1
            row["crystals"] += scores[i]
            row["difference"] += diff
            row["wins" if diff > 0 else "losses" if diff < 0 else "draws"] += 1
            row["points"] += 3 if diff > 0 else 0 if diff < 0 else 1

    def key(row):
        return row["points"], row["difference"]

    ordered = sorted(rows.values(), key=key, reverse=True)
    for i, row in enumerate(ordered):
        row["rank"] = ordered[i-1]["rank"] if i and key(row) == key(ordered[i-1]) else i+1
        row["win_pct"] = round(100 * row["wins"] / row["played"], 2)
        row["average"] = round(row["crystals"] / row["played"], 2)
    return ordered


def save_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


def export(output, rows, matches):
    save_json(output / "leaderboard.json", rows)
    for filename, records in [("leaderboard", rows), ("matches", matches)]:
        with (output / (filename + ".csv")).open("w", newline="", encoding="utf-8-sig") as file:
            writer = csv.writer(file)
            writer.writerow(records[0].keys())
            for record in records:
                writer.writerow("'" + x if isinstance(x, str) and x.lstrip().startswith(("=", "+", "-", "@"))
                                else x for x in record.values())
    headers = ["Plats", "Robot", "Matcher", "V", "O", "F", "Vinst %", "Kristaller", "Snitt", "+/−", "Poäng"]
    table = [headers] + [[str(v) for v in row.values()] for row in rows]
    widths = [max(map(len, col)) for col in zip(*table)]
    for line in table:
        print("  ".join(value.rjust(width) for value, width in zip(line, widths)))
    page = """<!doctype html><html lang="sv"><meta charset="utf-8">
<title>Crystal Hunt · Resultat</title><style>
body{background:#09111f;color:#eaf3ff;font:18px system-ui;margin:6vw auto;padding:0 4vw;max-width:1200px}
h1,td:last-child{color:#54edc6} table{width:100%;border-collapse:collapse;background:#121e32}
td,th{padding:14px 10px;text-align:right;border-bottom:1px solid #293650}
th,p{color:#a7bbd5;font-size:15px}tr:nth-child(2){background:#173a40}
td:nth-child(2),th:nth-child(2){text-align:left}td:last-child{font-weight:bold}</style>
<h1>Crystal Hunt · Slutresultat</h1><p>Vinst ger 3 poäng och oavgjort ger 1.
Vid lika poäng avgör kristallskillnaden. Därefter delas placeringen.</p><table>"""
    for i, line in enumerate(table):
        tag = "td" if i else "th"
        page += "<tr>" + "".join(f"<{tag}>{html.escape(v)}</{tag}>" for v in line) + "</tr>"
    (output / "report.html").write_text(page + "</table></html>", encoding="utf-8")
