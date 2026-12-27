import re, json, html, sys
src = open('index.html', encoding='utf-8').read()

# 只取 tab 区
start = src.index('<div class="layui-tab layui-tab-card">')
end = src.index('<h2 style="float: left;">常用组合</h2>')
block = src[start:end]

titles = re.findall(r'<li[^>]*>([^<]+)</li>', block)
titles = [html.unescape(t.strip()) for t in titles]
starts = [m.start() for m in re.finditer(r'<div class="layui-tab-item', block)]
starts.append(block.rindex('</div>\n\n\n            </div>'))

print("tabs:", len(titles), titles, "blocks:", len(starts)-1, file=sys.stderr)

TAG_RE = re.compile(
    r'<span\s+class="english"[^>]*>(.*?)</span>\s*<span\s+class="chinese"[^>]*>(.*?)</span>',
    re.S)
SUB = re.compile(r'(?:<p>[^<]*</p>|<form[^>]*>)', re.S)

def norm(s):
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    s = re.sub(r'[\s\u3000]+', ' ', s).strip()
    return s

data = []
for i, title in enumerate(titles):
    seg = block[starts[i]:starts[i+1]]
    # 分段：段落名 + r18 表单
    parts = [(0, seg)]  # 默认组
    marks = [(m.start(), m.end(), m.group(0)) for m in SUB.finditer(seg)]
    groups = []
    cur = {'name': '未分组', 'r18': False, 'tags': []}
    spans = []
    bounds = [0] + [m[1] for m in marks] + [len(seg)]
    names = ['未分组'] + [re.sub(r'<[^>]+>', '', m[2]) for m in marks]
    r18flags = [False] + [('r18' in m[2]) for m in marks]
    for j in range(len(bounds)-1):
        piece = seg[bounds[j]:bounds[j+1]]
        g = {'name': names[j], 'r18': r18flags[j], 'tags': []}
        # r18 状态延续到后续表单内
        for m in TAG_RE.finditer(piece):
            en, zh = norm(m.group(1)), norm(m.group(2))
            if not en:
                continue
            g['tags'].append({'en': en, 'zh': zh})
        if g['tags']:
            groups.append(g)
    # 组内“未分组”若在 r18 form 之后，标记继承
    data.append({'title': title, 'groups': groups})

total = sum(len(g['tags']) for t in data for g in t['groups'])
print("total tags:", total, file=sys.stderr)
for t in data:
    print(t['title'], [(g['name'], len(g['tags']), g['r18']) for g in t['groups']], file=sys.stderr)

json.dump(data, open('build/raw_tags.json','w'), ensure_ascii=False, indent=1)
