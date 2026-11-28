# Converts the plain-text lesson files into JSON for the app.
import json, re, glob, sys

def parse(text):
    lessons = []
    for block in re.split(r'^=== ', text, flags=re.M)[1:]:
        head, *rest = block.split('\n', 1)
        lid, title, mins = [x.strip() for x in head.split('|')]
        lesson = {'id': lid, 'title': title, 'minutes': int(mins), 'cards': [], 'flash': []}
        for cb in re.split(r'^--- ', rest[0] if rest else '', flags=re.M)[1:]:
            chead, _, body = cb.partition('\n')
            body = body.strip()
            kind, _, ctitle = chead.partition(':')
            kind, ctitle = kind.strip(), ctitle.strip()
            beyond = '[beyond]' in ctitle
            ctitle = ctitle.replace('[beyond]', '').strip()
            if kind == 'quiz':
                lines = body.split('\n')
                q = [l for l in lines if not l.startswith('*')]
                opts = [l for l in lines if l.startswith('*')]
                card = {'t': 'quiz', 'q': '\n'.join(q).strip(), 'o': [], 'f': [], 'a': None}
                for i, o in enumerate(opts):
                    correct = o.startswith('*+')
                    txt, _, fb = o[2:].partition('||') if correct else o[1:].partition('||')
                    card['o'].append(txt.strip()); card['f'].append(fb.strip())
                    if correct: card['a'] = i
                assert card['a'] is not None, (lid, card['q'])
                lesson['cards'].append(card)
            elif kind == 'real':
                q, _, ans = body.partition('\n')
                lesson['cards'].append({'t': 'real', 'h': ctitle, 'q': q.removeprefix('Q:').strip(), 'b': ans.strip()})
            elif kind == 'flash':
                for m in re.finditer(r'^Q:(.*?)\nA:(.*?)(?=\nQ:|\Z)', body, flags=re.M | re.S):
                    lesson['flash'].append({'q': m.group(1).strip(), 'a': m.group(2).strip()})
            else:
                c = {'t': kind, 'h': ctitle, 'b': body}
                if beyond: c['x'] = 1
                lesson['cards'].append(c)
        # last 2 flashcards also appear as Recall cards at the end of the lesson
        for fc in lesson['flash'][:2]:
            lesson['cards'].append({'t': 'recall', 'q': fc['q'], 'a': fc['a']})
        lessons.append(lesson)
    return lessons

topic = {'id': 'pandas', 'name': 'Pandas Essentials', 'icon': 'table',
         'blurb': 'Load, inspect, select, clean and summarise tables of data with Python.',
         'source': 'LSE DA_201 · Module 2', 'lessons': []}
for f in sorted(glob.glob('content/pandas_part*.txt')):
    topic['lessons'] += parse(open(f).read())

json.dump(topic, open('docs/data/pandas.json', 'w'), indent=1, ensure_ascii=False)
n = lambda t: sum(1 for l in topic['lessons'] for c in l['cards'] if c['t'] == t)
print(len(topic['lessons']), 'lessons |', sum(len(l['cards']) for l in topic['lessons']), 'cards |',
      sum(len(l['flash']) for l in topic['lessons']), 'flashcards |', n('quiz'), 'quizzes')
